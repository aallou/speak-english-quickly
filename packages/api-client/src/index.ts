import {
  apiErrorSchema,
  healthSchema,
  levelCardSchema,
  levelDetailSchema,
  placementResultSchema,
  placementStateSchema,
  userSchema,
  verifyCodeResponseSchema,
  type Health,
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
  ): Promise<T> {
    const headers: Record<string, string> = { accept: 'application/json' };
    if (body !== undefined) headers['content-type'] = 'application/json';
    const token = opts.getToken?.();
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetchImpl(`${root}${path}`, {
      method,
      headers,
      credentials: opts.credentials,
      body: body === undefined ? undefined : JSON.stringify(body),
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
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
