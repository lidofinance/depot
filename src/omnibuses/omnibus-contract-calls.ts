import { Abi, AbiFunction, Address, decodeFunctionData, getAbiItem, toFunctionSelector } from "viem";

import { IGovernance_ABI } from "@/abi/IGovernance.abi";
import { EvmScriptParser } from "../aragon-votes-tools";
import bytes, { HexStrPrefixed } from "../common/bytes";
import { KnownError } from "../common/errors";
import { OmnibusBaseContract } from "../contracts";
import { RpcClient } from "../network";
import { VoteCall } from "./omnibus-types";

const SUBMIT_PROPOSAL_SELECTOR = toFunctionSelector(getAbiItem({ abi: IGovernance_ABI, name: "submitProposal" }));

export interface OmnibusContractCalls {
  calls: VoteCall[];
  evmScript: HexStrPrefixed;
}

/** A default deployment is compared at one block, so its script must not depend on chain state or time. */
export function assertPureOmnibusCalls(abi: Abi, contractName: string) {
  const getOmnibusCalls = abi.find(
    (abiItem): abiItem is AbiFunction =>
      abiItem.type === "function" && abiItem.name === "getOmnibusCalls" && abiItem.inputs.length === 0,
  );
  if (getOmnibusCalls?.stateMutability !== "pure") {
    throw new KnownError(
      `"getOmnibusCalls" of "${contractName}" must be pure; ` +
        `an omnibus that reads chain state has to deploy its contracts in its "deploy" section`,
    );
  }
}

/**
 * Reads the vote items from the deployed contract, making sure the EVM script it returns is the one
 * built from those very items.
 */
export async function readOmnibusContractCalls(
  client: RpcClient,
  omnibusContract: OmnibusBaseContract,
): Promise<OmnibusContractCalls> {
  if (!omnibusContract.address) {
    throw new Error(`Omnibus contract is not deployed. Make sure "deployment.omnibus.address" property is set.`);
  }

  const [calls, evmScript] = await Promise.all([
    client.read(omnibusContract, "getOmnibusCalls", []),
    client.read(omnibusContract, "getEVMScript", []),
  ]);

  const expectedEvmScript = EvmScriptParser.encode(
    calls.map((call) => ({ address: call.target, calldata: call.payload })),
  );

  if (!bytes.isEqual(expectedEvmScript, evmScript)) {
    throw new Error(`Unexpected EVM script`);
  }

  return { calls: calls as VoteCall[], evmScript };
}

/**
 * The target is part of the check on purpose: the selector alone would also match a call of the same
 * name on an unrelated contract.
 */
export function isSubmitProposalCall(call: VoteCall, governance: Address): boolean {
  return (
    bytes.isEqual(call.target, governance) && bytes.isEqual(bytes.slice(call.payload, 0, 4), SUBMIT_PROPOSAL_SELECTOR)
  );
}

/**
 * @returns indexes of the items submitting proposals, in the order they appear in the vote
 */
export function getSubmitProposalCallIndexes(calls: VoteCall[], governance: Address): number[] {
  return calls.reduce<number[]>((indexes, call, index) => {
    if (isSubmitProposalCall(call, governance)) {
      indexes.push(index);
    }
    return indexes;
  }, []);
}

export interface ExternalCall {
  target: Address;
  value: bigint;
  payload: HexStrPrefixed;
}

export function decodeSubmitProposal(call: VoteCall): { calls: ExternalCall[]; metadata: string } {
  const decoded = decodeFunctionData({ abi: IGovernance_ABI, data: call.payload });
  if (decoded.functionName !== "submitProposal") {
    throw new Error(`Vote item "${call.title}" doesn't call "submitProposal" but "${decoded.functionName}"`);
  }
  const [calls, metadata] = decoded.args;
  return { calls: calls.map((item) => ({ ...item })), metadata };
}
