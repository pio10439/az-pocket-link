const bool = (value, fallback = false) =>
  value === undefined || value === '' ? fallback : ['1', 'true', 'yes'].includes(String(value).toLowerCase());

export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT ?? 3000),
    databaseUrl: env.DATABASE_URL,
    baseUrl: (env.BASE_URL ?? '').replace(/\/$/, ''),
    logLevel: env.LOG_LEVEL ?? 'info',
    migrateOnStart: bool(env.MIGRATE_ON_START),
    enableErrorEndpoint: bool(env.ENABLE_ERROR_ENDPOINT, true),
    breakReadiness: bool(env.BREAK_READINESS),
    version: env.APP_VERSION ?? 'dev',
    commit: env.GIT_SHA ?? 'unknown',
  };
}
