import { assert } from "chai";

import { readLidoClusterPinStatus } from "@/src/ipfs/lido-cluster";

const CID = "bafkreid2vwgnoc6f6dopbcwtcmx5mps2qt3ffgjd5wsnridxspv5b3xzfm";

// the shape of GET /pins/{cid} the cluster answers with: a Pinning Service API PinStatus
const pinStatus = (status: string) => ({
  requestid: CID,
  status,
  created: "2026-12-14T08:01:56Z",
  pin: { cid: CID, name: "vote.md" },
  delegates: [],
  info: { source: "IPFS cluster API" },
});

describe("Lido IPFS cluster pin status", () => {
  const originalFetch = globalThis.fetch;
  const originalToken = process.env.IPFS_CLUSTER_TOKEN;

  beforeEach(() => {
    process.env.IPFS_CLUSTER_TOKEN = "test-token";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalToken === undefined) {
      delete process.env.IPFS_CLUSTER_TOKEN;
    } else {
      process.env.IPFS_CLUSTER_TOKEN = originalToken;
    }
  });

  const respondWith = (body: unknown, status = 200) => {
    globalThis.fetch = () => Promise.resolve(new Response(JSON.stringify(body), { status }));
  };

  it("is pinned when the cluster reports pinned", async () => {
    respondWith(pinStatus("pinned"));
    assert.deepEqual(await readLidoClusterPinStatus(CID), { isPinned: true, summary: "pinned" });
  });

  it("is not pinned while the cluster is still pinning", async () => {
    respondWith(pinStatus("pinning"));
    assert.deepEqual(await readLidoClusterPinStatus(CID), { isPinned: false, summary: "pinning" });
  });

  it("reports the response of a failed pin", async () => {
    respondWith(pinStatus("failed"));
    const { isPinned, summary } = await readLidoClusterPinStatus(CID);
    assert.isFalse(isPinned);
    assert.match(summary, /^pin failed: \{"requestid"/);
  });

  it("is not pinned for a response without a status", async () => {
    respondWith({ cid: CID });
    assert.isFalse((await readLidoClusterPinStatus(CID)).isPinned);
  });

  it("reports the HTTP status when the cluster refuses the request", async () => {
    respondWith({ message: "not found" }, 404);
    assert.deepEqual(await readLidoClusterPinStatus(CID), {
      isPinned: false,
      summary: 'pin status request failed with HTTP 404: {"message":"not found"}',
    });
  });

  it("cuts a long error page", async () => {
    globalThis.fetch = () => Promise.resolve(new Response("x".repeat(1000), { status: 502 }));
    assert.equal(
      (await readLidoClusterPinStatus(CID)).summary,
      `pin status request failed with HTTP 502: ${"x".repeat(300)}...`,
    );
  });

  it("reports the network reason of a failed request", async () => {
    globalThis.fetch = () =>
      Promise.reject(Object.assign(new TypeError("fetch failed"), { cause: new Error("getaddrinfo ENOTFOUND") }));
    assert.equal(
      (await readLidoClusterPinStatus(CID)).summary,
      "pin status request failed: fetch failed: getaddrinfo ENOTFOUND",
    );
  });

  it("reports the code of a connection refused on every address", async () => {
    globalThis.fetch = () =>
      Promise.reject(
        Object.assign(new TypeError("fetch failed"), {
          cause: Object.assign(new AggregateError([], ""), { code: "ECONNREFUSED" }),
        }),
      );
    assert.equal(
      (await readLidoClusterPinStatus(CID)).summary,
      "pin status request failed: fetch failed: ECONNREFUSED",
    );
  });

  it("reports a response that is not JSON", async () => {
    globalThis.fetch = () => Promise.resolve(new Response("<html>maintenance</html>", { status: 200 }));
    assert.equal(
      (await readLidoClusterPinStatus(CID)).summary,
      "pin status response has no status: <html>maintenance</html>",
    );
  });

  it("reports the error when the cluster does not answer", async () => {
    globalThis.fetch = () => Promise.reject(new Error("The operation was aborted due to timeout"));
    assert.deepEqual(await readLidoClusterPinStatus(CID), {
      isPinned: false,
      summary: "pin status request failed: The operation was aborted due to timeout",
    });
  });
});
