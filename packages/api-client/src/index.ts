import {
  activityPingResponseSchema,
  entitlementsResponseSchema,
  redeemResponseSchema,
  apiErrorSchema,
  dashboardSchema,
  mergeResponseSchema,
  audioUrlSchema,
  completeResponseSchema,
  recordingSchema,
  listenResponseSchema,
  unitDetailSchema,
  unitStepSchema,
  accentSchema,
  healthSchema,
  levelCardSchema,
  levelDetailSchema,
  placementResultSchema,
  placementStateSchema,
  userSchema,
  verifyCodeResponseSchema,
  type Accent,
  type AudioUrl,
  type Dashboard,
  type GuestProgress,
  type Health,
  type ListenBody,
  type ListenResponse,
  type RecordingPublic,
  type UnitDetail,
  type UnitStep,
  type LevelCard,
  type LevelDetail,
  type Locale,
  type PlacementAnswerBody,
  type PlacementResultPublic,
  type PlacementState,
  type UpdateMeBody,
  type User,
  type VerifyCodeBody,
  type VerifyCodeResponse,
} from '@speakloop/core';
import { z } from 'zod';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    /** Code d'erreur de l'API (ex. invalid_code), quand elle en renvoie un. */
    public readonly code?: string,
    public readonly attemptsLeft?: number,
  ) {
    super(message);
  }
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ApiClientOptions {
  fetch?: FetchLike;
  /** Web : « include » pour envoyer le cookie de session à l'API. */
  credentials?: RequestCredentials;
  /** Mobile : jeton de session envoyé en « Authorization: Bearer ». */
  getToken?: () => string | null | undefined;
}

const okSchema = z.object({ ok: z.literal(true) });

/** Client typé de l'API, partagé par le site web et, plus tard, l'application mobile. */
export function createApiClient(
  baseUrl: string,
  fetchOrOptions: FetchLike | ApiClientOptions = {},
) {
  const opts: ApiClientOptions =
    typeof fetchOrOptions === 'function' ? { fetch: fetchOrOptions } : fetchOrOptions;
  const fetchImpl = opts.fetch ?? fetch;
  const root = baseUrl.replace(/\/$/, '');

  async function request<T>(
    method: string,
    path: string,
    schema: z.ZodType<T>,
    body?: unknown,
    /** Envoi binaire (enregistrement audio) à la place d'un corps JSON. */
    raw?: { data: Blob; type: string },
  ): Promise<T> {
    const headers: Record<string, string> = { accept: 'application/json' };
    if (raw) headers['content-type'] = raw.type;
    else if (body !== undefined) headers['content-type'] = 'application/json';
    const token = opts.getToken?.();
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetchImpl(`${root}${path}`, {
      method,
      headers,
      credentials: opts.credentials,
      body: raw ? raw.data : body === undefined ? undefined : JSON.stringify(body),
    });
    const data: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const parsed = apiErrorSchema.safeParse(data);
      if (parsed.success) {
        const e = parsed.data.error;
        throw new ApiError(res.status, e.message, e.code, e.attemptsLeft);
      }
      throw new ApiError(res.status, `${method} ${path} a échoué (${res.status})`);
    }
    return schema.parse(data);
  }

  return {
    health: (): Promise<Health> => request('GET', '/health', healthSchema),
    levels: (): Promise<LevelCard[]> => request('GET', '/v1/levels', z.array(levelCardSchema)),
    level: (code: string): Promise<LevelDetail> =>
      request('GET', `/v1/levels/${encodeURIComponent(code)}`, levelDetailSchema),

    requestCode: (email: string, locale?: Locale) =>
      request('POST', '/v1/auth/request-code', okSchema, { email, locale }),
    verifyCode: (body: VerifyCodeBody): Promise<VerifyCodeResponse> =>
      request('POST', '/v1/auth/verify-code', verifyCodeResponseSchema, body),
    logout: () => request('POST', '/v1/auth/logout', okSchema, {}),
    logoutAll: () => request('POST', '/v1/auth/logout-all', okSchema, {}),

    me: (): Promise<User> => request('GET', '/v1/me', userSchema),
    updateMe: (body: UpdateMeBody): Promise<User> => request('PATCH', '/v1/me', userSchema, body),
    deleteMe: () => request('DELETE', '/v1/me', okSchema),

    placement: {
      start: (): Promise<PlacementState> =>
        request('POST', '/v1/placement/start', placementStateSchema, {}),
      current: (): Promise<PlacementState> =>
        request('GET', '/v1/placement/current', placementStateSchema),
      answer: (body: PlacementAnswerBody): Promise<PlacementState> =>
        request('POST', '/v1/placement/answer', placementStateSchema, body),
      result: (): Promise<PlacementResultPublic> =>
        request('GET', '/v1/placement/result', placementResultSchema),
    },

    dashboard: (): Promise<Dashboard> => request('GET', '/v1/dashboard', dashboardSchema),
    activityPing: () => request('POST', '/v1/activity/ping', activityPingResponseSchema, {}),
    /** Saisie d'un code d'activation (F-51). */
    redeemCode: (code: string) =>
      request('POST', '/v1/activation/redeem', redeemResponseSchema, { code }),
    entitlements: () => request('GET', '/v1/me/entitlements', entitlementsResponseSchema),

    mergeGuestProgress: (body: GuestProgress) =>
      request('POST', '/v1/progress/merge', mergeResponseSchema, body),

    setWordMarks: (vocabularyItemId: string, marks: number): Promise<{ marks: number }> =>
      request(
        'PUT',
        `/v1/vocabulary/${encodeURIComponent(vocabularyItemId)}/marks`,
        z.object({ marks: z.number().int() }),
        { marks },
      ),

    units: {
      /** `guestListens` : écoutes comptées dans le navigateur d'un visiteur (mode invité). */
      get: (slug: string, guestListens?: number): Promise<UnitDetail> =>
        request(
          'GET',
          `/v1/units/${encodeURIComponent(slug)}${guestListens ? `?listens=${guestListens}` : ''}`,
          unitDetailSchema,
        ),
      audioUrl: (slug: string, accent: Accent): Promise<AudioUrl> =>
        request(
          'GET',
          `/v1/units/${encodeURIComponent(slug)}/audio?accent=${accent}`,
          audioUrlSchema,
        ),
      listen: (slug: string, body: ListenBody): Promise<ListenResponse> =>
        request(
          'POST',
          `/v1/units/${encodeURIComponent(slug)}/listens`,
          listenResponseSchema,
          body,
        ),
      markStep: (slug: string, step: UnitStep): Promise<{ stepsDone: UnitStep[] }> =>
        request(
          'POST',
          `/v1/units/${encodeURIComponent(slug)}/steps`,
          z.object({ stepsDone: z.array(unitStepSchema) }),
          { step },
        ),
      recordings: (slug: string): Promise<RecordingPublic[]> =>
        request(
          'GET',
          `/v1/units/${encodeURIComponent(slug)}/recordings`,
          z.array(recordingSchema),
        ),
      uploadRecording: (
        slug: string,
        audio: Blob,
        meta: { promptId: string | null; durationMs: number; accent: Accent },
      ): Promise<RecordingPublic> => {
        const q = new URLSearchParams({
          durationMs: String(Math.round(meta.durationMs)),
          accent: meta.accent,
        });
        if (meta.promptId) q.set('promptId', meta.promptId);
        return request(
          'POST',
          `/v1/units/${encodeURIComponent(slug)}/recordings?${q}`,
          recordingSchema,
          undefined,
          { data: audio, type: (audio.type || 'audio/webm').split(';')[0]! },
        );
      },
      deleteRecording: (id: string) =>
        request('DELETE', `/v1/recordings/${encodeURIComponent(id)}`, okSchema),
      complete: (slug: string) =>
        request('POST', `/v1/units/${encodeURIComponent(slug)}/complete`, completeResponseSchema),
      setAccent: (slug: string, accent: Accent): Promise<{ accent: Accent }> =>
        request(
          'PATCH',
          `/v1/units/${encodeURIComponent(slug)}/accent`,
          z.object({ accent: accentSchema }),
          { accent },
        ),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
