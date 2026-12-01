import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(5000),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/recoverai'),
  JWT_SECRET: z.string().min(16).default('recoverai-dev-secret-key-min-32-chars!!'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default('gpt-4o-mini'),
  AI_BASE_URL: z.string().default('https://api.openai.com/v1'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  DEMO_MODE: z
    .string()
    .transform((v) => v === 'true')
    .default('true'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().default(200),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export const isAiConfigured = (): boolean => Boolean(env.AI_API_KEY && env.AI_API_KEY.length > 0);
