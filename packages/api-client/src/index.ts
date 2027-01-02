import {
  adminCodesSchema,
  adminContentSchema,
  adminFlagsSchema,
  adminOffersSchema,
  adminPlacementListSchema,
  adminPlacementQuestionSchema,
  adminUserDetailSchema,
  adminUsersSchema,
  createBatchResponseSchema,
  revokeCodesResponseSchema,
  unitFileSchema,
  type AdminCodesQuery,
  type AdminContent,
  type AdminFlags,
  type AdminOffers,
  type AdminPlacementQuestion,
  type CreateBatchBody,
  type LevelCode,
  type RevokeCodesBody,
  type TimingsBody,
  type UnitFile,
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
    /** Liste des problèmes (validation d'une unité, publication refusée). */
    public readonly issues?: string[],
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

type RequestFn = <T>(
  method: string,
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
  raw?: { data: Blob; type: string },
) => Promise<T>;

const unitEditSchema = z.object({ unit: unitFileSchema, publishIssues: z.array(z.string()) });

function adminClient(request: RequestFn) {
  const slug = (s: string) => encodeURIComponent(s);
  return {
    me: () => request('GET', '/v1/admin/me', z.object({ id: z.string(), email: z.string() })),
    content: (): Promise<AdminContent> => request('GET', '/v1/admin/content', adminContentSchema),
    renameModule: (id: string, titleFr: string) =>
      request(
        'PATCH',
        `/v1/admin/modules/${id}`,
        z.object({ id: z.string(), titleFr: z.string() }),
        {
          titleFr,
        },
      ),
    unit: (s: string) => request('GET', `/v1/admin/units/${slug(s)}`, unitEditSchema),
    createUnit: (u: UnitFile) => request('POST', '/v1/admin/units', unitEditSchema, u),
    saveUnit: (u: UnitFile) => request('PUT', `/v1/admin/units/${slug(u.id)}`, unitEditSchema, u),
    publish: (s: string) =>
      request('POST', `/v1/admin/units/${slug(s)}/publish`, z.object({ status: z.string() }), {}),
    unpublish: (s: string) =>
      request('POST', `/v1/admin/units/${slug(s)}/unpublish`, z.object({ status: z.string() }), {}),
    audioUrl: (s: string, accent: Accent) =>
      request(
        'GET',
        `/v1/admin/units/${slug(s)}/audio/${accent}`,
        z.object({ url: z.string().nullable() }),
      ),
    uploadAudio: (s: string, accent: Accent, file: Blob, durationMs: number) =>
      request(
        'POST',
        `/v1/admin/units/${slug(s)}/audio/${accent}?durationMs=${Math.round(durationMs)}`,
        z.object({
          accent: z.string(),
          storageKey: z.string().nullable(),
          durationMs: z.number().nullable(),
        }),
        undefined,
        { data: file, type: file.type || 'audio/mpeg' },
      ),
    saveTimings: (s: string, accent: Accent, body: TimingsBody) =>
      request('PUT', `/v1/admin/units/${slug(s)}/timings/${accent}`, unitEditSchema, body),

    placementQuestions: () =>
      request('GET', '/v1/admin/placement-questions', adminPlacementListSchema),
    savePlacementQuestion: (q: AdminPlacementQuestion) =>
      request(
        'PUT',
        `/v1/admin/placement-questions/${slug(q.id)}`,
        adminPlacementQuestionSchema,
        q,
      ),

    offers: (): Promise<AdminOffers> => request('GET', '/v1/admin/offers', adminOffersSchema),
    createBatch: (body: CreateBatchBody) =>
      request('POST', '/v1/admin/code-batches', createBatchResponseSchema, body),
    codes: (query: AdminCodesQuery) => {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(query)) if (v) params.set(k, String(v));
      return request('GET', `/v1/admin/codes?${params}`, adminCodesSchema);
    },
    revokeCodes: (body: RevokeCodesBody) =>
      request('POST', '/v1/admin/codes/revoke', revokeCodesResponseSchema, body),

    users: (q: string) =>
      request('GET', `/v1/admin/users?q=${encodeURIComponent(q)}`, adminUsersSchema),
    user: (id: string) => request('GET', `/v1/admin/users/${id}`, adminUserDetailSchema),
    updateUser: (id: string, body: { blocked?: boolean; role?: 'learner' | 'admin' }) =>
      request('PATCH', `/v1/admin/users/${id}`, adminUserDetailSchema, body),
    grant: (id: string, offerId: string) =>
      request('POST', `/v1/admin/users/${id}/entitlements`, adminUserDetailSchema, { offerId }),
    revoke: (entitlementId: string) =>
      request('DELETE', `/v1/admin/entitlements/${entitlementId}`, adminUserDetailSchema),

    flags: (): Promise<AdminFlags> => request('GET', '/v1/admin/flags', adminFlagsSchema),
    setFlag: (key: string, level: LevelCode | null, value: unknown) =>
      request('PUT', '/v1/admin/flags', z.object({ ok: z.boolean() }), { key, level, value }),
  };
}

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
        throw new ApiError(res.status, e.message, e.code, e.attemptsLeft, e.issues);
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
    /** Back-office (réservé aux admins). */
    admin: adminClient(request),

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
