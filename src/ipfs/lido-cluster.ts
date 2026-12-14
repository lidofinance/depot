import * as env from "../common/env";
import { errorMessage } from "../common/errors";

const LIDO_IPFS_CLUSTER_URL = "https://ipfs-primary-cluster.lido.fi";
const REPLICAS = 3;

export interface LidoClusterPinStatus {
  isPinned: boolean;
  summary: string;
}

const MAX_BODY_LENGTH = 300;
const shorten = (body: string) => (body.length > MAX_BODY_LENGTH ? `${body.slice(0, MAX_BODY_LENGTH)}...` : body);

const parseJson = (body: string): unknown => {
  try {
    return JSON.parse(body);
  } catch (_error) {
    return undefined;
  }
};

/** fetch hides the network reason in `cause`; an AggregateError cause carries only a `code` such as ECONNREFUSED. */
const describeRequestError = (error: unknown) => {
  const cause = error instanceof Error && "cause" in error ? error.cause : undefined;
  const code = typeof cause === "object" && cause !== null && "code" in cause ? String(cause.code) : "";
  const reason = cause === undefined ? "" : errorMessage(cause) || code;
  return reason ? `${errorMessage(error)}: ${reason}` : errorMessage(error);
};

/** Reads the Pinning Service API status at `/pins/<cid>`: `pinned` once every allocated peer holds `cid`. */
export const readLidoClusterPinStatus = async (cid: string): Promise<LidoClusterPinStatus> => {
  const token = env.IPFS_CLUSTER_TOKEN();
  if (!token) {
    return { isPinned: false, summary: "IPFS_CLUSTER_TOKEN is not set" };
  }
  try {
    const response = await fetch(`${LIDO_IPFS_CLUSTER_URL}/pins/${cid}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    const body = (await response.text()).trim();
    if (!response.ok) {
      return { isPinned: false, summary: `pin status request failed with HTTP ${response.status}: ${shorten(body)}` };
    }
    const pinStatus = parseJson(body);
    if (
      typeof pinStatus !== "object" ||
      pinStatus === null ||
      !("status" in pinStatus) ||
      typeof pinStatus.status !== "string"
    ) {
      return { isPinned: false, summary: `pin status response has no status: ${shorten(body)}` };
    }
    if (pinStatus.status === "failed") {
      return { isPinned: false, summary: `pin failed: ${shorten(body)}` };
    }
    // the other statuses are queued and pinning
    return { isPinned: pinStatus.status === "pinned", summary: pinStatus.status };
  } catch (error) {
    return { isPinned: false, summary: `pin status request failed: ${describeRequestError(error)}` };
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
