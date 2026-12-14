import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  DB_DRIVER: z.enum(['mysql', 'memory']).default('mysql'),
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_USER: z.string().default('taskforge'),
  DB_PASSWORD: z.string().default('taskforge'),
  DB_NAME: z.string().default('taskforge'),
  JWT_SECRET: z.string().min(16).default('taskforge-gelistirme-anahtari-degistirin'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  SEED_DEMO: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

export interface AppConfig {
  port: number;
  clientOrigin: string[];
  dbDriver: 'mysql' | 'memory';
  database: { host: string; port: number; user: string; password: string; database: string };
  jwt: { secret: string; expiresIn: string };
  seedDemo: boolean;
}

/** Ortam değişkenlerini doğrular; hatalı yapılandırmada uygulama hiç başlamaz (fail fast). */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Geçersiz yapılandırma: ${issues}`);
  }
  const e = parsed.data;
  return {
    port: e.PORT,
    clientOrigin: e.CLIENT_ORIGIN.split(',').map((o) => o.trim()),
    dbDriver: e.DB_DRIVER,
    database: { host: e.DB_HOST, port: e.DB_PORT, user: e.DB_USER, password: e.DB_PASSWORD, database: e.DB_NAME },
    jwt: { secret: e.JWT_SECRET, expiresIn: e.JWT_EXPIRES_IN },
    seedDemo: e.SEED_DEMO,
  };
}
