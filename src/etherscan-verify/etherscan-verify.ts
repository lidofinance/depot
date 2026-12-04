import fs from "node:fs/promises";
import type { Address } from "viem";
import type { ArtifactManager } from "hardhat/types/artifacts";

import { KnownError } from "../common/errors";
import { getChainIdByNetworkName, NetworkName } from "../network";

const ETHERSCAN_API_URL = "https://api.etherscan.io/v2/api";
const REQUEST_TIMEOUT_MS = 30_000;
// right after a deploy Etherscan may not have indexed the contract yet
const SUBMIT_ATTEMPTS = 6;
const SUBMIT_RETRY_DELAY_MS = 10_000;
const STATUS_CHECKS = 20;
const STATUS_CHECK_DELAY_MS = 5_000;

export const etherscanVerifyDeps = {
  sleep: (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export interface VerificationInput {
  /** `<inputSourceName>:<ContractName>` */
  contractName: string;
  /** `v<solcLongVersion>` */
  compilerVersion: string;
  /** solc standard JSON input, serialized */
  sourceCode: string;
}

interface EtherscanAnswer {
  status: string;
  result: string;
}

/** The exact compiler input Hardhat saved for the artifact's solc run */
export async function readVerificationInput(
  artifacts: ArtifactManager,
  contractName: string,
): Promise<VerificationInput> {
  const artifact = await artifacts.readArtifact(contractName);
  const { buildInfoId, inputSourceName } = artifact;
  if (buildInfoId === undefined || inputSourceName === undefined) {
    throw new Error(`Artifact of "${contractName}" has no build info: rebuild the omnibus`);
  }
  const buildInfoPath = await artifacts.getBuildInfoPath(buildInfoId);
  if (buildInfoPath === undefined) {
    throw new Error(`Build info ${buildInfoId} of "${contractName}" not found: rebuild the omnibus`);
  }
  const buildInfo: unknown = JSON.parse(await fs.readFile(buildInfoPath, "utf-8"));
  if (
    typeof buildInfo !== "object" ||
    buildInfo === null ||
    !("solcLongVersion" in buildInfo) ||
    typeof buildInfo.solcLongVersion !== "string" ||
    !("input" in buildInfo) ||
    typeof buildInfo.input !== "object" ||
    buildInfo.input === null
  ) {
    throw new Error(`Build info ${buildInfoPath} has no solcLongVersion or input`);
  }
  return {
    contractName: `${inputSourceName}:${artifact.contractName}`,
    compilerVersion: `v${buildInfo.solcLongVersion}`,
    sourceCode: JSON.stringify(buildInfo.input),
  };
}

/** Submits the source of a contract with a zero-argument constructor and waits for Etherscan's verdict */
export async function verifyOnEtherscan(
  etherscanToken: string,
  network: NetworkName,
  address: Address,
  input: VerificationInput,
): Promise<void> {
  const chainId = getChainIdByNetworkName(network).toString();
  const guid = await submitVerification(etherscanToken, chainId, address, input);
  if (guid !== undefined) {
    await waitForVerification(etherscanToken, chainId, guid);
  }
}

const rejection = (message: string) => new KnownError(`Etherscan rejected the verification: ${message}`);

/** The guid of the submission, `undefined` when the contract is already verified */

async function submitVerification(
  etherscanToken: string,
  chainId: string,
  address: Address,
  input: VerificationInput,
): Promise<string | undefined> {
  const query = new URLSearchParams({
    chainid: chainId,
    module: "contract",
    action: "verifysourcecode",
    apikey: etherscanToken,
  });
  const body = new URLSearchParams({
    contractaddress: address,
    sourceCode: input.sourceCode,
    codeformat: "solidity-standard-json-input",
    contractname: input.contractName,
    compilerversion: input.compilerVersion,
    constructorArguments: "",
  });
  for (let attempt = 1; ; attempt++) {
    const answer = await requestEtherscan(`${ETHERSCAN_API_URL}?${query}`, { method: "POST", body });
    if (answer.status === "1") {
      return answer.result;
    }
    if (isAlreadyVerified(answer.result)) {
      return undefined;
    }
    if (!answer.result.startsWith("Unable to locate ContractCode") || attempt >= SUBMIT_ATTEMPTS) {
      throw rejection(answer.result);
    }
    await etherscanVerifyDeps.sleep(SUBMIT_RETRY_DELAY_MS);
  }
}

async function waitForVerification(etherscanToken: string, chainId: string, guid: string) {
  const query = new URLSearchParams({
    chainid: chainId,
    module: "contract",
    action: "checkverifystatus",
    guid,
    apikey: etherscanToken,
  });
  for (let check = 1; check <= STATUS_CHECKS; check++) {
    await etherscanVerifyDeps.sleep(STATUS_CHECK_DELAY_MS);
    const answer = await requestEtherscan(`${ETHERSCAN_API_URL}?${query}`, { method: "GET" });
    if (answer.result === "Pending in queue") {
      continue;
    }
    if (answer.result === "Pass - Verified" || isAlreadyVerified(answer.result)) {
      return;
    }
    throw rejection(answer.result);
  }
  throw new Error(`Etherscan has not finished the verification (guid ${guid}) after ${STATUS_CHECKS} status checks`);
}

function isAlreadyVerified(message: string) {
  return message.toLowerCase().includes("already verified");
}

async function requestEtherscan(url: string, init: RequestInit): Promise<EtherscanAnswer> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  const text = await response.text();
  let answer: unknown;
  try {
    answer = JSON.parse(text);
  } catch {
    answer = undefined;
  }
  if (
    typeof answer !== "object" ||
    answer === null ||
    !("status" in answer) ||
    typeof answer.status !== "string" ||
    !("result" in answer) ||
    typeof answer.result !== "string"
  ) {
    const shortText = text.length > 300 ? `${text.slice(0, 300)}...` : text;
    throw new Error(`Unexpected Etherscan response (HTTP ${response.status}): ${shortText}`);
  }
  return { status: answer.status, result: answer.result };
}
