function requiredInProduction(name: string, fallback: string): string {
  const value = process.env[name] ?? fallback;
  if (process.env.NODE_ENV === "production" && !process.env[name]) {
    throw new Error(`${name} must be set in production`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  databasePath: process.env.DATABASE_PATH ?? "./data/ajaia.db",
  sessionSecret: requiredInProduction(
    "SESSION_SECRET",
    "dev-only-session-secret-change-me-before-prod",
  ),
  sessionCookieName: "ajaia_session",
  sessionTtlSeconds: 60 * 60 * 24 * 7, // 7 days
};
