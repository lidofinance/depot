import * as env from "../common/env";

const LIDO_IPFS_CLUSTER_URL = "https://ipfs-primary-cluster.lido.fi";
const REPLICAS = 3;

const isPinnedPeer = (peer: unknown): boolean =>
  typeof peer === "object" && peer !== null && "status" in peer && peer.status === "pinned";

/** Whether `REPLICAS` cluster peers hold `cid` pinned; `false` when the status cannot be read. */
export const isPinnedInLidoCluster = async (cid: string): Promise<boolean> => {
  const token = env.IPFS_CLUSTER_TOKEN();
  if (!token) {
    return false;
  }
  try {
    const response = await fetch(`${LIDO_IPFS_CLUSTER_URL}/pins/${cid}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      return false;
    }
    // the cluster answers with a status per peer, peers that do not hold the pin report `remote`
    const pin: unknown = await response.json();
    if (
      typeof pin !== "object" ||
      pin === null ||
      !("peer_map" in pin) ||
      typeof pin.peer_map !== "object" ||
      pin.peer_map === null
    ) {
      return false;
    }
    return Object.values(pin.peer_map).filter(isPinnedPeer).length >= REPLICAS;
  } catch (_error) {
    return false;
  }
};

/** The uploaded CID, `""` on a failed upload, `null` without `IPFS_CLUSTER_TOKEN`. */
export const uploadToLidoCluster = async (content: string, name: string): Promise<string | null> => {
  const token = env.IPFS_CLUSTER_TOKEN();
  if (!token) {
    return null;
  }
  try {
    const fileName = `${name}.md`;
    const form = new FormData();
    form.append("file", new Blob([content], { type: "text/markdown" }), fileName);
    // without cid-version and raw-leaves the cluster returns a CIDv0 that differs from calculateCid
    const query = new URLSearchParams({
      name: fileName,
      "cid-version": "1",
      "raw-leaves": "true",
      "replication-min": String(REPLICAS),
      "replication-max": String(REPLICAS),
    });
    const response = await fetch(`${LIDO_IPFS_CLUSTER_URL}/add?${query}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
    const body = await response.text();
    if (!response.ok) {
      throw new Error(`IPFS cluster responded ${response.status}: ${body}`);
    }
    // the cluster streams one JSON object per added node, the file itself comes last
    const lastLine = body.trim().split("\n").at(-1) ?? "";
    const added: unknown = JSON.parse(lastLine);
    if (typeof added !== "object" || added === null || !("cid" in added) || typeof added.cid !== "string") {
      throw new Error(`IPFS cluster returned no CID: ${body}`);
    }
    return added.cid;
  } catch (error) {
    console.error(error);
    return "";
  }
};
