import Hash from "ipfs-only-hash";

const IPFS_GATEWAYS = [
  "https://ipfs-primary-cluster.lido.fi/ipfs/",
  "https://ipfs.filebase.io/ipfs/",
  "https://gateway.pinata.cloud/ipfs/",
];

export const getLidoVoteCidLink = (cid: string): string => `lidovoteipfs://${cid}`;

export async function calculateCid(string: string) {
  return await Hash.of(string, { cidVersion: 1, rawLeaves: true });
}

/** The first gateway URL that serves content matching `cid`, `undefined` when none does. */
export const findServedUrl = async (cid: string): Promise<string | undefined> => {
  const fetchServedUrl = async (gateway: string) => {
    const url = `${gateway}${cid}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok || (await calculateCid(await response.text())) !== cid) {
      throw new Error(`${url} does not serve ${cid}`);
    }
    return url;
  };
  try {
    return await Promise.any(IPFS_GATEWAYS.map(fetchServedUrl));
  } catch (_error) {
    return undefined;
  }
};
