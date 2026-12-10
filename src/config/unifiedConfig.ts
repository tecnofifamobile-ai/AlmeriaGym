const requiredPublicEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
};

export const publicConfig = {
  supabase: requiredPublicEnv,
  sentry: {
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  },
  app: {
    name: "Planificador ACRO",
    defaultRedirectPath: "/dashboard",
    loginPath: "/login",
  },
} as const;

export const serverConfig = {
  ...publicConfig,
  supabase: {
    ...requiredPublicEnv,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  },
  sentry: {
    dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,
  },
  runtime: {
    nextRuntime: process.env.NEXT_RUNTIME,
  },
} as const;

export function assertSupabasePublicConfig(): void {
  const missing = Object.entries(requiredPublicEnv)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno de Supabase: ${missing.join(", ")}.`,
    );
  }
}
