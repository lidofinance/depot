import { setTimeout as sleep } from "node:timers/promises";

import * as env from "@/src/common/env";
import { KnownError } from "@/src/common/errors";
import prompt from "@/src/common/prompt";
import { getLidoClusterPinStatus, uploadToLidoCluster } from "@/src/ipfs/lido-cluster";
import { uploadToPinata } from "@/src/ipfs/pinata";
import { calculateCid, findServedUrl } from "@/src/ipfs/utils";

const CHECK_ATTEMPTS = 10;
const CHECK_INTERVAL_MS = 3000;

/** Repeats `check` until it passes, `false` when no attempt does. */
const waitUntil = async (check: () => Promise<boolean>) => {
  for (let attempt = 1; attempt <= CHECK_ATTEMPTS; attempt++) {
    if (attempt > 1) {
      await sleep(CHECK_INTERVAL_MS);
    }
    if (await check()) {
      return true;
    }
  }
  return false;
};

export const uploadDescription = async (name: string, description: string): Promise<void> => {
  const calculatedCid = await calculateCid(description);
  const isClusterConfigured = Boolean(env.IPFS_CLUSTER_TOKEN());

  console.log(`Fetching description from IPFS...`);
  const [servedUrl, clusterPinStatus] = await Promise.all([
    findServedUrl(calculatedCid),
    getLidoClusterPinStatus(calculatedCid),
  ]);
  // a copy served only by Pinata still needs the cluster pin
  if (servedUrl !== undefined && (!isClusterConfigured || clusterPinStatus === "pinned")) {
    console.log(`The description is already available ${servedUrl}.`);
    return;
  }

  console.log(`Uploading the description to IPFS...`);

  const [clusterCid, pinataCid] = await Promise.all([
    uploadToLidoCluster(description, name),
    uploadToPinata(description, name),
  ]);
  const uploads = [
    { service: "Lido IPFS cluster", cid: clusterCid },
    { service: "Pinata", cid: pinataCid },
  ];

  if (uploads.every(({ cid }) => cid === null)) {
    console.log(
      `IPFS_CLUSTER_TOKEN and PINATA_JWT are not set, so the description is not uploaded. Set either of them, or upload ${name}.ipfs.md to IPFS yourself, CID should be ${calculatedCid}`,
    );
    await prompt.confirmOrAbort(`You could upload description later. Do you want to continue without uploading?`);
    return;
  }

  if (clusterCid === "") {
    throw new KnownError(`The upload to the Lido IPFS cluster failed, see the error above`);
  }

  // the on-chain link names the local CID, so other pinned bytes leave it dead
  for (const { service, cid } of uploads) {
    if (cid && cid !== calculatedCid) {
      throw new KnownError(
        `${service} pinned the description as ${cid}, expected ${calculatedCid}. ` +
          `Pin the exact ${name}.ipfs.md bytes before the launch`,
      );
    }
  }

  const uploadedTo = uploads.filter(({ cid }) => cid).map(({ service }) => service);
  if (uploadedTo.length === 0) {
    await prompt.confirmOrAbort(
      `The Pinata upload failed, so the description is not uploaded. You could upload it later. Do you want to continue without uploading?`,
    );
    return;
  }

  if (clusterCid) {
    const isPinned = await waitUntil(async () => (await getLidoClusterPinStatus(calculatedCid)) === "pinned");
    if (!isPinned) {
      throw new KnownError(`The Lido IPFS cluster has not pinned ${calculatedCid}`);
    }
    console.log(`The Lido IPFS cluster pinned ${calculatedCid}`);
  }

  console.log(`Description uploaded to ${uploadedTo.join(" and ")}, waiting for a gateway to serve it...`);

  const isServed = await waitUntil(async () => (await findServedUrl(calculatedCid)) !== undefined);
  if (isServed) {
    console.log(`Description ${calculatedCid} is served by an IPFS gateway`);
    return;
  }
  await prompt.confirmOrAbort(
    `No IPFS gateway serves the uploaded description ${calculatedCid} yet, so the vote page may show no text. Do you want to continue?`,
  );
};
