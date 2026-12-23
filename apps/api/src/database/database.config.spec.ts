import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDatabaseConfig, getDatabaseEnv } from './database.config';

describe('database environment', () => {
  const valid = {
    POSTGRES_HOST: 'localhost',
    POSTGRES_PORT: '5432',
    POSTGRES_USER: 'user',
    POSTGRES_PASSWORD: 'password',
    POSTGRES_DB: 'tasks',
  };

  // ConfigService prefers process.env, so each test sets it explicitly.
  beforeEach(() => {
    for (const [key, value] of Object.entries(valid)) vi.stubEnv(key, value);
    vi.stubEnv('RUN_MIGRATIONS', undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('parses the port and disables migrations by default', () => {
    const env = getDatabaseEnv(new ConfigService());

    expect(getDatabaseConfig(env)).toMatchObject({ port: 5432 });
    expect(env.RUN_MIGRATIONS).toBe('false');
  });

  it.each([
    ['POSTGRES_PORT', 'abc'],
    ['POSTGRES_PORT', ''],
    ['POSTGRES_PORT', '70000'],
    ['POSTGRES_HOST', ''],
    ['POSTGRES_DB', undefined],
    ['RUN_MIGRATIONS', 'True'],
  ])('rejects %s=%s', (key, value) => {
    vi.stubEnv(key, value);

    expect(() => getDatabaseEnv(new ConfigService())).toThrow(key);
  });
});
