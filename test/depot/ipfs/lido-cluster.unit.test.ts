import { assert } from "chai";

import { isPinnedInLidoCluster } from "@/src/ipfs/lido-cluster";

const CID = "bafkreid2vwgnoc6f6dopbcwtcmx5mps2qt3ffgjd5wsnridxspv5b3xzfm";

// the shape of GET /pins/{cid} of the IPFS Cluster REST API: GlobalPinInfo with a status per peer
const pinInfo = (statuses: string[]) => ({
  cid: CID,
  name: "vote.md",
  allocations: statuses.map((_, index) => `peer-${index}`),
  peer_map: Object.fromEntries(
    statuses.map((status, index) => [`peer-${index}`, { peername: `node-${index}`, status }]),
  ),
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

  it("is pinned when three peers report pinned, whatever the rest report", async () => {
    respondWith(pinInfo(["pinned", "remote", "pinned", "pinned", "remote"]));
    assert.isTrue(await isPinnedInLidoCluster(CID));
  });

  it("is not pinned while a replica is still pinning", async () => {
    respondWith(pinInfo(["pinned", "pinned", "pinning", "remote"]));
    assert.isFalse(await isPinnedInLidoCluster(CID));
  });

  it("is not pinned for a response without per-peer statuses", async () => {
    respondWith({ cid: CID, status: "pinned" });
    assert.isFalse(await isPinnedInLidoCluster(CID));
  });

  it("is not pinned when the cluster does not answer", async () => {
    respondWith({ message: "not found" }, 404);
    assert.isFalse(await isPinnedInLidoCluster(CID));
  });
});
