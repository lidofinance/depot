import { decodeEventLog, encodeEventTopics, encodeFunctionData } from "viem";
import { NetworkName, RpcClient, WriteContractOptions } from "../network";
import { EvmScriptParser } from "./evm-script-parser";
import { HexStrPrefixed } from "../common/bytes";
import { getEventAbi } from "@/src/contracts";
import { Voting_ABI } from "@/abi/Voting.abi";
import { getGovernanceContracts } from "../omnibuses/governance-contracts";
import { KnownError } from "../common/errors";

/** The transaction that starts the vote: TokenManager.forward(Voting.newVote(...)). */
export function encodeStartVoteTransaction(networkName: NetworkName, evmScript: HexStrPrefixed, description: string) {
  const { voting, tokenManager } = getGovernanceContracts(networkName);
  const startVoteScript = EvmScriptParser.encode([
    {
      address: voting.address,
      calldata: encodeFunctionData({
        abi: voting.abi,
        functionName: "newVote",
        args: [evmScript, description, false, false],
      }),
    },
  ]);
  return {
    to: tokenManager.address,
    data: encodeFunctionData({ abi: tokenManager.abi, functionName: "forward", args: [startVoteScript] }),
    startVoteScript,
  };
}

export async function startAragonVote(
  client: RpcClient,
  evmScript: HexStrPrefixed,
  description: string,
  txOptions: WriteContractOptions,
) {
  const networkName = client.getNetworkName();
  const { tokenManager } = getGovernanceContracts(networkName);
  const { startVoteScript } = encodeStartVoteTransaction(networkName, evmScript, description);

  const receipt = await client.write(tokenManager, "forward", [startVoteScript], txOptions);

  const [startVoteTopic] = encodeEventTopics({
    abi: Voting_ABI,
    eventName: "StartVote",
  });
  const startVoteLog = receipt.logs.find((log) => log.topics[0] === startVoteTopic);

  if (!startVoteLog) {
    throw new Error("StartVote log not found");
  }

  const startVoteEvent = decodeEventLog({
    abi: Voting_ABI,
    eventName: "StartVote",
    topics: startVoteLog.topics,
    data: startVoteLog.data,
  });

  const voteId: bigint = startVoteEvent.args.voteId;

  return { voteId, receipt };
}

/** `fromBlock` is the vote snapshot block: ExecuteVote can't be earlier. */
export async function getExecuteReceipt(client: RpcClient, voteId: bigint, fromBlock: bigint) {
  const { voting } = getGovernanceContracts(client.getNetworkName());
  // stateless eth_getLogs: filter ids don't survive a load-balanced public RPC
  const [executeLog] = await client.getLogsInWindows(
    { address: voting.address, event: getEventAbi(voting, "ExecuteVote"), args: { voteId }, fromBlock },
    true,
  );
  if (!executeLog) {
    throw new KnownError(`ExecuteVote event of vote ${voteId} not found from block ${fromBlock}`);
  }
  return client.getTransactionReceipt({ hash: executeLog.transactionHash });
}
