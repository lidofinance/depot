import { type ChildProcess, spawn } from "node:child_process";
import { createInterface } from "node:readline";

import { KnownError } from "@/src/common/errors";

const START_TIMEOUT_MS = 60_000;
const STOP_TIMEOUT_MS = 5_000;

export const anvilDeps = { spawn };

export async function withAnvilFork(rpcUrl: string, run: (url: string) => Promise<void>): Promise<void> {
  // Resolve the alias in Anvil to keep the provider key out of argv.
  const child = anvilDeps.spawn("anvil", ["--host", "127.0.0.1", "--port", "0", "--no-cors", "--fork-url", "depot"], {
    env: { ...process.env, FOUNDRY_RPC_ENDPOINTS: '{depot="${DEPOT_TRACE_RPC}"}', DEPOT_TRACE_RPC: rpcUrl },
    stdio: ["ignore", "pipe", "ignore"],
  });
  const lines = createInterface({ input: child.stdout });
  const interrupt = () => void stopAnvil(child).finally(() => process.exit(130));
  const terminate = () => void stopAnvil(child).finally(() => process.exit(143));
  process.once("SIGINT", interrupt);
  process.once("SIGTERM", terminate);

  const ready = new Promise<string>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new KnownError("Anvil fork startup timed out after 60 seconds.")),
      START_TIMEOUT_MS,
    );
    child.once("error", (error) => reject(new KnownError("Cannot start Anvil. Check that Foundry is on PATH.", error)));
    child.once("close", () => {
      clearTimeout(timeout);
      reject(new KnownError("Anvil exited before the fork was ready. Check the network RPC."));
    });
    lines.on("line", (line) => {
      const match = /^Listening on 127\.0\.0\.1:(\d+)$/.exec(line);
      if (match) {
        clearTimeout(timeout);
        resolve(`http://127.0.0.1:${match[1]}`);
      }
    });
  });
  try {
    const url = await ready;
    await run(url);
  } finally {
    process.off("SIGINT", interrupt);
    process.off("SIGTERM", terminate);
    await stopAnvil(child);
  }
}

function stopAnvil(child: ChildProcess): Promise<void> {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      child.kill("SIGKILL");
      resolve();
    }, STOP_TIMEOUT_MS);
    child.once("close", () => {
      clearTimeout(timeout);
      resolve();
    });
    child.kill();
  });
}
