import { assert } from "chai";
import sinon from "sinon";
import type { NetworkConnection } from "hardhat/types/network";

import { KnownError } from "@/src/common/errors";
import { connectL2, l2Deps, withL2Fork } from "@/src/network/l2";

const BNB_URL = "https://bnb.rpc.invalid";

/** Answers JSON-RPC calls over `fetch` the way the L2 endpoint would. */
function serveRpc(results: Record<string, unknown>) {
  globalThis.fetch = ((_input: unknown, init?: RequestInit) => {
    const { id, method } = JSON.parse(String(init?.body)) as { id: number; method: string };
    if (!(method in results)) {
      return Promise.reject(new Error(`unexpected: ${method}`));
    }
    return Promise.resolve(new Response(JSON.stringify({ jsonrpc: "2.0", id, result: results[method] })));
  }) as typeof fetch;
}

describe("L2 clients", () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = process.env;
  /** Stands in for the reporter the runner hands to a vote's test function. */
  let notChecked: sinon.SinonStub<[check: string, remedy: string], void>;

  beforeEach(() => {
    process.env = { ...originalEnv, BNB_RPC_URL: "", BNB_FORK_BLOCK: "", BASE_RPC_URL: "", BASE_FORK_BLOCK: "" };
    notChecked = sinon.stub();
  });

  afterEach(() => {
    process.env = originalEnv;
    globalThis.fetch = originalFetch;
    sinon.restore();
  });

  /** An in-process fork the way Hardhat returns it; `request` answers the fork's own RPC. */
  function forkConnection(
    networkConfig: object = { type: "edr-simulated", forking: { enabled: true } },
    request: (method: string) => Promise<unknown> = () => Promise.resolve("0x10"),
  ) {
    const close = sinon.stub().resolves();
    const provider = { request: ({ method }: { method: string }) => request(method) };
    const connection = { provider, close, networkConfig } as unknown as NetworkConnection;
    return { connection, close };
  }

  function stubFork(connection: NetworkConnection, forkBlock?: string) {
    process.env.BNB_RPC_URL = BNB_URL;
    process.env.BNB_FORK_BLOCK = forkBlock ?? "";
    serveRpc({ eth_chainId: "0x38" });
    return sinon.stub(l2Deps, "connectFork").resolves(connection);
  }

  it("reports the check as not run when the L2 RPC URL is unset", async () => {
    const connectFork = sinon.stub(l2Deps, "connectFork");
    const run = sinon.stub().resolves();

    assert.isNull(await connectL2("bnb", "the live check", notChecked));
    await withL2Fork("bnb", "the fork check", notChecked, run);
    await withL2Fork("base", "the Base fork check", notChecked, run);

    sinon.assert.notCalled(connectFork);
    sinon.assert.notCalled(run);
    assert.deepEqual(notChecked.args, [
      ["the live check", "Set BNB_RPC_URL to run it."],
      ["the fork check", "Set BNB_RPC_URL to run it."],
      ["the Base fork check", "Set BASE_RPC_URL to run it."],
    ]);
  });

  it("refuses an RPC URL that serves another chain before forking it", async () => {
    process.env.BNB_RPC_URL = BNB_URL;
    const connectFork = sinon.stub(l2Deps, "connectFork");
    serveRpc({ eth_chainId: "0x1" });

    const error = await withL2Fork("bnb", "the fork check", notChecked, () => Promise.resolve()).catch(
      (e: unknown) => e,
    );

    assert.instanceOf(error, KnownError);
    assert.include((error as Error).message, "BNB_RPC_URL serves chain id 1, expected 56");
    sinon.assert.notCalled(connectFork);
  });

  it("runs the check on a fork under the L2's chain id and closes the fork", async () => {
    const { connection, close } = forkConnection();
    const connectFork = stubFork(connection);
    const log = sinon.stub(console, "log");
    const run = sinon.stub().resolves();

    await withL2Fork("bnb", "the fork check", notChecked, run);

    sinon.assert.calledOnceWithExactly(connectFork, {
      network: "default",
      chainType: "generic",
      override: { chainId: 56, forking: { enabled: true, url: BNB_URL } },
    });
    sinon.assert.calledOnce(run);
    assert.equal(run.firstCall.args[0].getNetworkName(), "bnb");
    sinon.assert.callOrder(run, close);
    sinon.assert.calledOnce(close);
    assert.include(String(log.firstCall.args[0]), "Forked BNB Smart Chain at block 16");
    sinon.assert.notCalled(notChecked);
  });

  it("forks at the pinned block", async () => {
    const { connection } = forkConnection();
    const connectFork = stubFork(connection, "123");
    const log = sinon.stub(console, "log");

    await withL2Fork("bnb", "the fork check", notChecked, () => Promise.resolve());

    sinon.assert.calledOnceWithExactly(connectFork, {
      network: "default",
      chainType: "generic",
      override: { chainId: 56, forking: { enabled: true, url: BNB_URL, blockNumber: 123 } },
    });
    assert.include(String(log.firstCall.args[0]), "pinned by BNB_FORK_BLOCK");
  });

  it("uses the Base chain id and block pin for Base delivery", async () => {
    const { connection, close } = forkConnection();
    const url = "https://base.rpc.invalid";
    process.env.BASE_RPC_URL = url;
    process.env.BASE_FORK_BLOCK = "16";
    process.env.BNB_RPC_URL = BNB_URL;
    process.env.BNB_FORK_BLOCK = "123";
    serveRpc({ eth_chainId: "0x2105" });
    const connectFork = sinon.stub(l2Deps, "connectFork").resolves(connection);
    const log = sinon.stub(console, "log");
    const run = sinon.stub().resolves();

    await withL2Fork("base", "the Base fork check", notChecked, run);

    sinon.assert.calledOnceWithExactly(connectFork, {
      network: "default",
      chainType: "op",
      override: { chainId: 8453, forking: { enabled: true, url, blockNumber: 16 } },
    });
    assert.equal(run.firstCall.args[0].getNetworkName(), "base");
    assert.include(String(log.firstCall.args[0]), "Forked Base at block 16, pinned by BASE_FORK_BLOCK");
    sinon.assert.callOrder(run, close);
    sinon.assert.notCalled(notChecked);
  });

  it("refuses a fork block that is not a positive integer", async () => {
    const { connection } = forkConnection();
    const connectFork = stubFork(connection, "latest");

    const error = await withL2Fork("bnb", "the fork check", notChecked, () => Promise.resolve()).catch(
      (e: unknown) => e,
    );

    assert.instanceOf(error, KnownError);
    assert.include((error as Error).message, 'BNB_FORK_BLOCK must be a positive integer, got "latest"');
    sinon.assert.notCalled(connectFork);
  });

  it("refuses a default network that is not an in-process fork, and closes it", async () => {
    const { connection, close } = forkConnection({ type: "http" });
    stubFork(connection);
    const run = sinon.stub().resolves();

    const error = await withL2Fork("bnb", "the fork check", notChecked, run).catch((e: unknown) => e);

    assert.include((error as Error).message, 'Expected an in-process fork of BNB Smart Chain on the network "default"');
    sinon.assert.notCalled(run);
    sinon.assert.calledOnce(close);
  });

  it("closes the fork when it fails before the check starts", async () => {
    const { connection, close } = forkConnection(undefined, () => Promise.reject(new Error("the RPC dropped")));
    stubFork(connection);
    const run = sinon.stub().resolves();

    const error = await withL2Fork("bnb", "the fork check", notChecked, run).catch((e: unknown) => e);

    assert.include((error as Error).message, "the RPC dropped");
    sinon.assert.notCalled(run);
    sinon.assert.calledOnce(close);
  });

  it("keeps the error of the check when closing the fork fails too", async () => {
    const { connection, close } = forkConnection();
    close.rejects(new Error("close failed"));
    stubFork(connection);
    const log = sinon.stub(console, "log");

    const error = await withL2Fork("bnb", "the fork check", notChecked, () =>
      Promise.reject(new Error("the check failed")),
    ).catch((e: unknown) => e);

    assert.equal((error as Error).message, "the check failed");
    sinon.assert.calledOnce(close);
    assert.include(String(log.lastCall.args[0]), "Failed to close the BNB Smart Chain fork: close failed");
  });
});
