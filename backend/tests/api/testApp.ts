import request from 'supertest';
import { createApp } from '../../src/app';
import { loadConfig } from '../../src/config/env';
import { createContainer } from '../../src/container';
import { InMemoryRepositoryFactory } from '../../src/repositories/memory/InMemoryRepositories';

/** Tüm uygulamayı MySQL olmadan, bellek içi depolarla kurar. */
export function createTestApp() {
  const config = loadConfig({ DB_DRIVER: 'memory', JWT_SECRET: 'test-secret-test-secret' });
  const container = createContainer(config, new InMemoryRepositoryFactory());
  const app = createApp(container);
  return { app, container, http: request(app) };
}

export type TestApp = ReturnType<typeof createTestApp>;

export async function registerUser(t: TestApp, name: string, email: string) {
  const res = await t.http.post('/api/auth/register').send({ name, email, password: 'parola123' });
  return { token: res.body.token as string, user: res.body.user as { id: number; name: string } };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
