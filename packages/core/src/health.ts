import { z } from 'zod';

export const healthSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('speakloop-api'),
  version: z.string(),
  time: z.string(),
});
export type Health = z.infer<typeof healthSchema>;
