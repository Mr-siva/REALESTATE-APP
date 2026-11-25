import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  PUBLIC_API_URL: z.string().default('http://localhost:4000'),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 chars'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 chars'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(30),
  UPLOAD_DIR: z.string().default('./storage'),
  OTP_PROVIDER: z.enum(['console']).default('console'),
  WHATSAPP_PROVIDER: z.enum(['mock']).default('mock'),
  LLM_PROVIDER: z.enum(['mock']).default('mock'),
  DAILY_REPORT_CRON: z.string().default('0 21 * * *'),
  DAILY_REPORT_TZ: z.string().default('Asia/Kolkata'),
});

export type Env = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  // Print only the variable names that failed, never their values.
  console.error('Invalid environment:', parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
  process.exit(1);
}

export const env: Env = parsed.data;

if (env.NODE_ENV === 'production') {
  const weak = (s: string) => /change[-_]?me/i.test(s) || new Set(s).size < 10;
  if (weak(env.JWT_ACCESS_SECRET) || weak(env.JWT_REFRESH_SECRET) || env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    console.error('Refusing to start: JWT secrets are placeholders, too simple, or identical. Generate two long random strings.');
    process.exit(1);
  }
  if (env.OTP_PROVIDER === 'console') {
    console.warn('[security] OTP_PROVIDER=console in production: codes are only written to the server log. Use this for STAGING only.');
  }
}
export const corsOrigins = env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
