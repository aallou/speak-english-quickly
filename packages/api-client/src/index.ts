import { healthSchema, levelSummarySchema, type Health, type LevelSummary } from '@speakloop/core';
import { z } from 'zod';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Client typé de l'API, partagé par le site web et, plus tard, l'application mobile. */
export function createApiClient(baseUrl: string, fetchImpl: FetchLike = fetch) {
  async function get<T>(path: string, schema: z.ZodType<T>): Promise<T> {
    const res = await fetchImpl(`${baseUrl.replace(/\/$/, '')}${path}`, {
      headers: { accept: 'application/json' },
    });
    if (!res.ok) throw new ApiError(res.status, `GET ${path} a échoué (${res.status})`);
    return schema.parse(await res.json());
  }

  return {
    health: (): Promise<Health> => get('/health', healthSchema),
    levels: (): Promise<LevelSummary[]> => get('/v1/levels', z.array(levelSummarySchema)),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
