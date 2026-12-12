import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  SERVER_START_TIMEOUT_MS,
  startTestServer,
  type TestServer,
} from "../../../../infra/test-server";

type StatusResponse = {
  updated_at: string;
  dependencies: {
    database: {
      version: string;
      max_connections: number;
      opened_connections: number;
    };
  };
};

describe("GET /api/v1/status", () => {
  let server: TestServer | null = null;

  beforeAll(async () => {
    server = await startTestServer();
  }, SERVER_START_TIMEOUT_MS + 5_000);

  afterAll(async () => {
    await server?.stop();
    server = null;
  });

  test("returns current timestamp and real PostgreSQL database metrics", async () => {
    const response = await fetch(`${server!.baseUrl}/api/v1/status`);

    expect(response.status).toBe(200);

    const body = (await response.json()) as StatusResponse;

    const parsedUpdatedAt = new Date(body.updated_at).toISOString();
    expect(body.updated_at).toBe(parsedUpdatedAt);

    expect(body.dependencies.database.version).toMatch(/^19\.\d+/);
    expect(Number.isInteger(body.dependencies.database.max_connections)).toBe(
      true,
    );
    expect(body.dependencies.database.max_connections).toBeGreaterThan(0);
    expect(body.dependencies.database.opened_connections).toBe(1);
  });
});
