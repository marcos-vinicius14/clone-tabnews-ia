function createDatabaseClient(): Bun.SQL {
  const databaseUrl = process.env.DATABASE_URL;
  if (databaseUrl) {
    return new Bun.SQL({
      url: databaseUrl,
      max: 1,
    });
  }

  return new Bun.SQL({
    adapter: "postgres",
    hostname: process.env.POSTGRES_HOST ?? "localhost",
    port: Number.parseInt(process.env.POSTGRES_PORT ?? "5432", 10),
    username: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    database: process.env.POSTGRES_DB,
    max: 1,
  });
}

export async function withDatabase<T>(
  operation: (sql: Bun.SQL) => Promise<T>,
): Promise<T> {
  const sql = createDatabaseClient();

  try {
    return await operation(sql);
  } finally {
    await sql.close();
  }
}
