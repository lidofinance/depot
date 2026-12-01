import * as env from "../common/env";

const LIDO_IPFS_CLUSTER_URL = "https://ipfs-primary-cluster.lido.fi";

/** The pin status of `cid`: `queued`, `pinning`, `pinned` or `failed`; `undefined` when it cannot be read. */
export const getLidoClusterPinStatus = async (cid: string): Promise<string | undefined> => {
  const token = env.IPFS_CLUSTER_TOKEN();
  if (!token) {
    return undefined;
  }
  try {
    const response = await fetch(`${LIDO_IPFS_CLUSTER_URL}/pins/${cid}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      return undefined;
    }
    const pin: unknown = await response.json();
    return typeof pin === "object" && pin !== null && "status" in pin && typeof pin.status === "string"
      ? pin.status
      : undefined;
  } catch (_error) {
    return undefined;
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
      "replication-min": "3",
      "replication-max": "3",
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
