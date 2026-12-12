import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";

const HOST = "127.0.0.1";
export const SERVER_START_TIMEOUT_MS = 30_000;
const SERVER_STOP_TIMEOUT_MS = 5_000;
const POLL_INTERVAL_MS = 200;

export type TestServer = {
  baseUrl: string;
  stop: () => Promise<void>;
};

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

function spawnNextServer(port: number): {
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

export async function startTestServer(): Promise<TestServer> {
  const port = await getFreePort();
  const baseUrl = `http://${HOST}:${port}`;
  const { child, getLogs } = spawnNextServer(port);

  try {
    await waitForServerReady(baseUrl, child, getLogs);
  } catch (error) {
    await stopNextServer(child);
    throw error;
  }

  return {
    baseUrl,
    stop: () => stopNextServer(child),
  };
}
