import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";

const HOST = "127.0.0.1";
const SERVER_START_TIMEOUT_MS = 30_000;
const SERVER_STOP_TIMEOUT_MS = 5_000;
const POLL_INTERVAL_MS = 200;

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, HOST, () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Failed to allocate a free port")));
        return;
      }

      const { port } = address;
      server.close((closeError) => {
        if (closeError) {
          reject(closeError);
          return;
        }
        resolve(port);
      });
    });
  });
}

function startNextServer(port: number): {
  child: ChildProcess;
  getLogs: () => string;
} {
  const logs: string[] = [];
  const child = spawn(
    "bun",
    ["--bun", "next", "dev", "--hostname", HOST, "--port", String(port)],
    {
      cwd: process.cwd(),
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        NODE_ENV: "development",
      },
    },
  );

  child.stdout?.on("data", (chunk: Buffer) => {
    logs.push(chunk.toString());
  });
  child.stderr?.on("data", (chunk: Buffer) => {
    logs.push(chunk.toString());
  });

  return {
    child,
    getLogs: () => logs.join(""),
  };
}

async function waitForServerReady(
  baseUrl: string,
  child: ChildProcess,
  getLogs: () => string,
): Promise<void> {
  const deadline = Date.now() + SERVER_START_TIMEOUT_MS;

  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(
        `Next.js server exited prematurely with code ${child.exitCode}.\n${getLogs()}`,
      );
    }

    try {
      const response = await fetch(baseUrl);
      await response.body?.cancel();
      return;
    } catch {
      await Bun.sleep(POLL_INTERVAL_MS);
    }
  }

  throw new Error(
    `Timed out waiting for Next.js server at ${baseUrl}.\n${getLogs()}`,
  );
}

async function stopNextServer(child: ChildProcess | null): Promise<void> {
  if (!child || child.exitCode !== null) {
    return;
  }

  const exitPromise = new Promise<void>((resolve) => {
    child.once("exit", () => resolve());
  });

  const killGroup = (signal: NodeJS.Signals) => {
    if (child.pid !== undefined) {
      try {
        process.kill(-child.pid, signal);
        return;
      } catch {
        // Fall back to killing the direct child process if process group kill fails.
      }
    }
    child.kill(signal);
  };

  killGroup("SIGTERM");

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timedOut = await Promise.race([
    exitPromise.then(() => false),
    new Promise<boolean>((resolve) => {
      timeoutId = setTimeout(() => resolve(true), SERVER_STOP_TIMEOUT_MS);
    }),
  ]);
  if (timeoutId !== undefined) {
    clearTimeout(timeoutId);
  }

  if (timedOut && child.exitCode === null) {
    killGroup("SIGKILL");
    await exitPromise;
  }
}

describe("Next.js HTTP routes", () => {
  let serverProcess: ChildProcess | null = null;
  let baseUrl = "";

  beforeAll(async () => {
    const port = await getFreePort();
    baseUrl = `http://${HOST}:${port}`;
    const { child, getLogs } = startNextServer(port);
    serverProcess = child;

    try {
      await waitForServerReady(baseUrl, child, getLogs);
    } catch (error) {
      await stopNextServer(serverProcess);
      serverProcess = null;
      throw error;
    }
  }, SERVER_START_TIMEOUT_MS + 5_000);

  afterAll(async () => {
    await stopNextServer(serverProcess);
    serverProcess = null;
  });

  test("GET / returns 200 and renders 'Em construção'", async () => {
    const response = await fetch(`${baseUrl}/`);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain("Em construção");
  });

  test("GET to a non-existent route returns 404", async () => {
    const response = await fetch(`${baseUrl}/non-existent-route-for-404-test`);
    await response.body?.cancel();

    expect(response.status).toBe(404);
  });
});
