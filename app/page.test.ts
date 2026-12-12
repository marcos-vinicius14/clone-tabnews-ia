import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  SERVER_START_TIMEOUT_MS,
  startTestServer,
  type TestServer,
} from "../infra/test-server";

describe("Next.js HTTP routes", () => {
  let server: TestServer | null = null;

  beforeAll(async () => {
    server = await startTestServer();
  }, SERVER_START_TIMEOUT_MS + 5_000);

  afterAll(async () => {
    await server?.stop();
    server = null;
  });

  test("GET / returns 200 and renders 'Em construção'", async () => {
    const response = await fetch(`${server!.baseUrl}/`);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Em construção");
  });

  test("GET to a non-existent route returns 404", async () => {
    const response = await fetch(
      `${server!.baseUrl}/non-existent-route-for-404-test`,
    );
    await response.body?.cancel();

    expect(response.status).toBe(404);
  });
});
