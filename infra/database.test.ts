import { describe, expect, test } from "bun:test";
import { getDatabaseClientOptions } from "./database";

type ParsedSqlOptions = {
  hostname: string;
  port: number;
  username: string;
  database: string;
  sslMode: number;
  channelBinding: string;
  tls?: {
    ca?: string;
    serverName?: string;
  };
};

async function withParsedOptions<T>(
  options: Bun.SQL.PostgresOrMySQLOptions,
  inspect: (parsed: ParsedSqlOptions) => T,
): Promise<T> {
  const sql = new Bun.SQL(options);

  try {
    return inspect(sql.options as unknown as ParsedSqlOptions);
  } finally {
    await sql.close();
  }
}

describe("getDatabaseClientOptions", () => {
  test("prefers trimmed DATABASE_URL over separate POSTGRES_* credentials", async () => {
    const options = getDatabaseClientOptions({
      DATABASE_URL:
        "  postgresql://url_user:url_pass@url-host.example:5433/url_db  ",
      POSTGRES_HOST: "separate-host.example",
      POSTGRES_PORT: "5434",
      POSTGRES_USER: "separate_user",
      POSTGRES_PASSWORD: "separate_password",
      POSTGRES_DB: "separate_db",
      NODE_ENV: "development",
    });

    expect(options).toEqual({
      url: "postgresql://url_user:url_pass@url-host.example:5433/url_db",
      max: 1,
    });

    await withParsedOptions(options, (parsed) => {
      expect(parsed.hostname).toBe("url-host.example");
      expect(parsed.port).toBe(5433);
      expect(parsed.username).toBe("url_user");
      expect(parsed.database).toBe("url_db");
    });
  });

  test("falls back to separate POSTGRES_* credentials with defaults and TLS disabled in development/test when DATABASE_URL is missing or whitespace", async () => {
    const previousDatabaseUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL =
      "postgresql://env_user:env_pass@ep-demo.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

    try {
      for (const nodeEnv of ["development", "test"] as const) {
        for (const databaseUrl of [undefined, "", "   "]) {
          const options = getDatabaseClientOptions({
            DATABASE_URL: databaseUrl,
            POSTGRES_USER: "local_user",
            POSTGRES_PASSWORD: "local_password",
            POSTGRES_DB: "local_db",
            NODE_ENV: nodeEnv,
          });

          expect(options).toEqual({
            adapter: "postgres",
            hostname: "localhost",
            port: 5432,
            username: "local_user",
            password: "local_password",
            database: "local_db",
            max: 1,
            tls: false,
          });

          await withParsedOptions(options, (parsed) => {
            expect(parsed.hostname).toBe("localhost");
            expect(parsed.port).toBe(5432);
            expect(parsed.username).toBe("local_user");
            expect(parsed.database).toBe("local_db");
            expect(parsed.sslMode).toBe(0);
            expect(parsed.tls).toBeUndefined();
          });
        }
      }
    } finally {
      if (previousDatabaseUrl === undefined) {
        delete process.env.DATABASE_URL;
      } else {
        process.env.DATABASE_URL = previousDatabaseUrl;
      }
    }

    const prodOptions = getDatabaseClientOptions({
      DATABASE_URL: "   ",
      POSTGRES_HOST: "db.example.com",
      POSTGRES_PORT: "5439",
      POSTGRES_USER: "prod_user",
      POSTGRES_PASSWORD: "prod_password",
      POSTGRES_DB: "prod_db",
      NODE_ENV: "production",
    });

    expect(prodOptions.tls).toBe(true);
    await withParsedOptions(prodOptions, (parsed) => {
      expect(parsed.hostname).toBe("db.example.com");
      expect(parsed.port).toBe(5439);
      expect(parsed.sslMode).toBe(2);
    });
  });

  test("preserves URL sslmode (case-insensitively) and channel_binding in development and production", async () => {
    const cases = [
      {
        url: "postgresql://user:pass@ep-demo.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
        expectedSslMode: 2,
        expectedChannelBinding: "require",
      },
      {
        url: "postgresql://user:pass@ep-demo.aws.neon.tech/neondb?sslmode=verify-full",
        expectedSslMode: 4,
        expectedChannelBinding: "disable",
      },
      {
        url: "postgresql://user:pass@localhost:5432/local_db?sslmode=disable",
        expectedSslMode: 0,
        expectedChannelBinding: "disable",
      },
      {
        url: "postgresql://user:pass@localhost:5432/local_db?SSLMODE=disable",
        expectedSslMode: 0,
        expectedChannelBinding: "disable",
      },
    ];

    for (const nodeEnv of ["development", "production"] as const) {
      for (const testCase of cases) {
        const options = getDatabaseClientOptions({
          DATABASE_URL: testCase.url,
          NODE_ENV: nodeEnv,
        });

        expect("tls" in options).toBe(false);
        await withParsedOptions(options, (parsed) => {
          expect(parsed.sslMode).toBe(testCase.expectedSslMode);
          expect(parsed.channelBinding).toBe(testCase.expectedChannelBinding);
        });
      }
    }
  });

  test("enables TLS in production and omits it in development/test when DATABASE_URL has no sslmode value", async () => {
    for (const url of [
      "postgresql://user:pass@db.example.com:5432/app",
      "postgresql://user:pass@db.example.com:5432/app?sslmode=",
    ]) {
      const prodOptions = getDatabaseClientOptions({
        DATABASE_URL: url,
        NODE_ENV: "production",
      });

      expect(prodOptions.tls).toBe(true);
      await withParsedOptions(prodOptions, (parsed) => {
        expect(parsed.sslMode).toBe(2);
        expect(parsed.tls?.serverName).toBe("db.example.com");
      });
    }

    const url = "postgresql://user:pass@db.example.com:5432/app";
    for (const nodeEnv of ["development", "test"] as const) {
      const options = getDatabaseClientOptions({
        DATABASE_URL: url,
        NODE_ENV: nodeEnv,
      });

      expect("tls" in options).toBe(false);
      await withParsedOptions(options, (parsed) => {
        expect(parsed.sslMode).toBe(0);
        expect(parsed.tls).toBeUndefined();
      });
    }
  });

  test("applies trimmed POSTGRES_CA for both DATABASE_URL and separate credentials in any NODE_ENV", async () => {
    const caCertificate =
      "-----BEGIN CERTIFICATE-----\nTEST\n-----END CERTIFICATE-----";

    for (const nodeEnv of ["development", "test", "production"] as const) {
      const urlOptions = getDatabaseClientOptions({
        DATABASE_URL:
          "postgresql://user:pass@ep-demo.aws.neon.tech/neondb?sslmode=require",
        POSTGRES_CA: `  ${caCertificate}  `,
        NODE_ENV: nodeEnv,
      });

      expect(urlOptions.tls).toEqual({ ca: caCertificate });
      await withParsedOptions(urlOptions, (parsed) => {
        expect(parsed.sslMode).toBe(4);
        expect(parsed.tls?.ca).toBe(caCertificate);
      });

      const separateOptions = getDatabaseClientOptions({
        POSTGRES_HOST: "db.example.com",
        POSTGRES_PORT: "5432",
        POSTGRES_USER: "app_user",
        POSTGRES_PASSWORD: "app_password",
        POSTGRES_DB: "app_db",
        POSTGRES_CA: `  ${caCertificate}  `,
        NODE_ENV: nodeEnv,
      });

      expect(separateOptions.tls).toEqual({ ca: caCertificate });
      await withParsedOptions(separateOptions, (parsed) => {
        expect(parsed.sslMode).toBe(4);
        expect(parsed.tls?.ca).toBe(caCertificate);
      });
    }

    const blankCaOptions = getDatabaseClientOptions({
      POSTGRES_USER: "local_user",
      POSTGRES_PASSWORD: "local_password",
      POSTGRES_DB: "local_db",
      POSTGRES_CA: "   ",
      NODE_ENV: "development",
    });

    expect(blankCaOptions.tls).toBe(false);
  });
});
