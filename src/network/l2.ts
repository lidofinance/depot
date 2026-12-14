import chalk from "chalk";
import type { ChainType, NetworkConnection, NetworkConnectionParams } from "hardhat/types/network";
import type { EthereumProvider } from "hardhat/types/providers";
import { Chain, createWalletClient, custom, CustomTransport, http, HttpTransport, publicActions } from "viem";
import { base, bsc } from "viem/chains";

import * as env from "../common/env";
import { errorMessage, KnownError } from "../common/errors";
import fmt from "../common/format";
import { DevRpcClient } from "./dev-rpc-client";
import { RpcClient } from "./rpc-client";

/**
 * Chains a vote reaches through a cross-chain message. Votes run on Ethereum only; an L2 client serves a
 * vote check of what the delivered message does there. Hardhat knows Base's OP hardforks. BNB needs
 * a hardfork history in `chainDescriptors` of `hardhat.config.ts`.
 */
const L2_NETWORKS = {
  bnb: { chain: bsc, chainType: "generic", rpcUrlVariable: "BNB_RPC_URL", forkBlockVariable: "BNB_FORK_BLOCK" },
  base: { chain: base, chainType: "op", rpcUrlVariable: "BASE_RPC_URL", forkBlockVariable: "BASE_FORK_BLOCK" },
} as const;

export type L2NetworkName = keyof typeof L2_NETWORKS;

export const l2Deps = {
  async connectFork(options: NetworkConnectionParams<ChainType>) {
    // imported here so that loading this module does not create a Hardhat runtime
    const { default: hre } = await import("hardhat");
    return hre.network.connect(options);
  },
};

/** Reports a check that could not run; a vote's test function gets one from the runner as `notChecked`. */
type ReportNotChecked = (check: string, remedy: string) => void;

/**
 * The live L2 chain. Without its RPC URL returns null and reports through `notChecked` that `check` did not
 * run: a check that could not run is reported, never passed.
 */
export async function connectL2(
  name: L2NetworkName,
  check: string,
  notChecked: ReportNotChecked,
): Promise<RpcClient<L2NetworkName> | null> {
  const url = getRpcUrlOrReport(name, check, notChecked);
  if (url === undefined) {
    return null;
  }
  return createRemoteClient(name, url);
}

/**
 * Runs `run` on an in-process fork of the L2, for a check that delivers a message there, and closes the fork.
 * The fork starts at the L2's latest block, or at the block its fork block variable pins. Without the L2's
 * RPC URL `run` is not called and `check` is reported through `notChecked` as not run.
 */
export async function withL2Fork(
  name: L2NetworkName,
  check: string,
  notChecked: ReportNotChecked,
  run: (client: DevRpcClient<L2NetworkName>) => Promise<void>,
): Promise<void> {
  const url = getRpcUrlOrReport(name, check, notChecked);
  if (url === undefined) {
    return;
  }
  const { chain, chainType } = L2_NETWORKS[name];
  const forkBlock = getForkBlock(name);
  // a wrong URL would fork another chain under the L2's chain id
  await createRemoteClient(name, url);
  const connection = await l2Deps.connectFork({
    network: "default",
    chainType,
    override: {
      chainId: chain.id,
      forking: { enabled: true, url, ...(forkBlock === undefined ? {} : { blockNumber: Number(forkBlock) }) },
    },
  });
  try {
    assertInProcessFork(connection, chain);
    const client = new DevRpcClient(name, createL2WalletClient(name, custom(connection.provider as EthereumProvider)));
    const pinned = forkBlock === undefined ? "" : `, pinned by ${L2_NETWORKS[name].forkBlockVariable}`;
    console.log(fmt.padded(`Forked ${chain.name} at block ${await client.getBlockNumber()}${pinned}`, 2));
    await run(client);
  } catch (error) {
    // the error of the check must not be replaced by a failure to close its fork
    await connection.close().catch((closeError: unknown) => {
      console.log(fmt.padded(chalk.yellow(`Failed to close the ${chain.name} fork: ${errorMessage(closeError)}`), 2));
    });
    throw error;
  }
  await connection.close();
}

function getRpcUrlOrReport(name: L2NetworkName, check: string, notChecked: ReportNotChecked): string | undefined {
  const url = env[L2_NETWORKS[name].rpcUrlVariable]();
  if (url === undefined) {
    notChecked(check, `Set ${L2_NETWORKS[name].rpcUrlVariable} to run it.`);
  }
  return url;
}

function getForkBlock(name: L2NetworkName): bigint | undefined {
  const value = env[L2_NETWORKS[name].forkBlockVariable]();
  if (value === undefined) {
    return undefined;
  }
  if (!/^[1-9]\d*$/.test(value)) {
    throw new KnownError(`${L2_NETWORKS[name].forkBlockVariable} must be a positive integer, got "${value}"`);
  }
  return BigInt(value);
}

/** The network "default" is an in-process fork unless the Hardhat config redefines it. */
function assertInProcessFork(connection: NetworkConnection<ChainType>, chain: Chain) {
  const { networkConfig } = connection;
  if (networkConfig.type !== "edr-simulated" || networkConfig.forking?.enabled !== true) {
    throw new Error(
      `Expected an in-process fork of ${chain.name} on the network "default", got a "${networkConfig.type}" network ` +
        `that does not fork. Refusing to run an L2 check on it.`,
    );
  }
}

function createL2WalletClient<T extends HttpTransport | CustomTransport>(name: L2NetworkName, transport: T) {
  const chain: Chain = L2_NETWORKS[name].chain;
  return createWalletClient({ chain, transport }).extend(publicActions);
}

async function createRemoteClient(name: L2NetworkName, url: string): Promise<RpcClient<L2NetworkName>> {
  const { chain, rpcUrlVariable } = L2_NETWORKS[name];
  const client = new RpcClient(name, createL2WalletClient(name, http(url)));
  const chainId = await client.viemClient.getChainId();
  if (chainId !== chain.id) {
    throw new KnownError(`${rpcUrlVariable} serves chain id ${chainId}, expected ${chain.id} (${chain.name})`);
  }
  return client;
}
