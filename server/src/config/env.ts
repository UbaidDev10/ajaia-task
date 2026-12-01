export const env = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  databasePath: process.env.DATABASE_PATH ?? "./data/ajaia.db",
};
