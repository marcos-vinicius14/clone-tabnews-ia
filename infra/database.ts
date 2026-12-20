function hasSslModeParam(databaseUrl: string): boolean {
  try {
    const { searchParams } = new URL(databaseUrl);
    for (const [key, value] of searchParams) {
      if (key.toLowerCase() === "sslmode" && value.trim().length > 0) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function getDatabaseClientOptions(
  env: NodeJS.ProcessEnv = process.env,
): Bun.SQL.PostgresOrMySQLOptions {
  const postgresCa = env.POSTGRES_CA?.trim();
  const databaseUrl = env.DATABASE_URL?.trim();

  if (databaseUrl) {
    if (postgresCa) {
      return {
        url: databaseUrl,
        max: 1,
        tls: { ca: postgresCa },
      };
    }

    const shouldEnableTls =
      env.NODE_ENV === "production" && !hasSslModeParam(databaseUrl);

    return {
      url: databaseUrl,
      max: 1,
      ...(shouldEnableTls ? { tls: true } : {}),
    };
  }

  return {
    adapter: "postgres",
    hostname: env.POSTGRES_HOST ?? "localhost",
    port: Number.parseInt(env.POSTGRES_PORT ?? "5432", 10),
    username: env.POSTGRES_USER,
    password: env.POSTGRES_PASSWORD,
    database: env.POSTGRES_DB,
    max: 1,
    tls: postgresCa ? { ca: postgresCa } : env.NODE_ENV === "production",
  };
}

function createDatabaseClient(): Bun.SQL {
  return new Bun.SQL(getDatabaseClientOptions());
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
