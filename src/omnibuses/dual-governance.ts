import { decodeFunctionData, toFunctionSelector, TransactionReceipt } from "viem";
import bytes from "../common/bytes";
import { contract, getEventAbi } from "../contracts";
import { DevRpcClient } from "../network";
import { DualGovernanceConfigProvider_ABI } from "@/abi/DualGovernanceConfigProvider.abi";
import { TimeConstraints_ABI } from "@/abi/TimeConstraints.abi";
import { getGovernanceContracts } from "./governance-contracts";
import { KnownError } from "../common/errors";

const DAY_SECONDS = 24 * 60 * 60;
// The blocks mined between the alignment and the execution move the chain time a little
const DAY_TIME_MARGIN = 10 * 60;
const DAY_TIME_CHECK_SELECTORS = [
  toFunctionSelector("checkTimeWithinDayTime(uint32,uint32)"),
  toFunctionSelector("checkTimeWithinDayTimeAndEmit(uint32,uint32)"),
];

enum DgState {
  NotInitialized = 0,
  Normal = 1,
  VetoSignalling = 2,
  VetoSignallingDeactivation = 3,
  VetoCooldown = 4,
  RageQuit = 5,
}

export enum ProposalStatus {
  NotExist = 0,
  Submitted = 1,
  Scheduled = 2,
  Executed = 3,
  Cancelled = 4,
}

async function prepareDualGovernanceState(client: DevRpcClient) {
  const { timelock, dualGovernance } = getGovernanceContracts(client.getNetworkName());

  const dualGovernanceConfigProvider = contract(
    DualGovernanceConfigProvider_ABI,
    await client.read(dualGovernance, "getConfigProvider", []),
  );

  const governance = await client.read(timelock, "getGovernance", []);

  if (!bytes.isEqual(governance, dualGovernance.address)) {
    throw new Error("Unexpected governance address");
  }

  const [dgStateDetails, dgConfig] = await Promise.all([
    client.read(dualGovernance, "getStateDetails", []),
    client.read(dualGovernanceConfigProvider, "getDualGovernanceConfig", []),
  ]);

  if (dgStateDetails.effectiveState === DgState.VetoSignallingDeactivation) {
    await client.advanceTime(dgConfig.vetoSignallingDeactivationMaxDuration);
  }

  if (dgStateDetails.effectiveState === DgState.VetoSignalling) {
    const vetSignallingEndDate = dgStateDetails.vetoSignallingActivatedAt + dgStateDetails.vetoSignallingDuration;
    const currentTimestamp = await client.getChainTime();
    if (vetSignallingEndDate < currentTimestamp) {
      throw new Error("Invalid veto signalling duration or outdated DG state");
    }
    await client.setTime(vetSignallingEndDate + 1);
  }

  const effectiveDgState = await client.read(dualGovernance, "getEffectiveState", []);

  if (effectiveDgState !== DgState.Normal && effectiveDgState !== DgState.VetoCooldown) {
    throw new Error(`Invalid DG state: ${DgState[effectiveDgState]}`);
  }
}

/** Moves the chain time forward to the daily execution window of the proposal, if it has one and the time is outside it. */
async function alignWithDayTimeWindow(client: DevRpcClient, proposalId: bigint) {
  const { timelock } = getGovernanceContracts(client.getNetworkName());
  const calls = await client.read(timelock, "getProposalCalls", [proposalId]);
  const check = calls.find(({ payload }) =>
    DAY_TIME_CHECK_SELECTORS.some((selector) => payload.toLowerCase().startsWith(selector)),
  );
  if (!check) {
    return;
  }

  const { args } = decodeFunctionData({ abi: TimeConstraints_ABI, data: check.payload });
  const [startDayTime, endDayTime] = args as readonly [number, number];
  const chainTime = await client.getChainTime();
  const dayTime = chainTime % DAY_SECONDS;
  if (dayTime >= startDayTime && dayTime + DAY_TIME_MARGIN <= endDayTime) {
    return;
  }

  const windowStart = chainTime - dayTime + startDayTime;
  await client.setTime(windowStart > chainTime ? windowStart : windowStart + DAY_SECONDS);
}

/**
 * `fromBlock` is the Aragon execution block: logs of proposals executed earlier on chain are searched from it.
 * With `alignDayTime` a proposal with a daily execution window is executed inside it at any time of the fork block.
 */
export async function processPendingProposals(
  client: DevRpcClient,
  proposalIds: bigint[],
  fromBlock: bigint,
  { alignDayTime = false }: { alignDayTime?: boolean } = {},
) {
  if (proposalIds.length === 0) {
    return [];
  }

  const { timelock, dualGovernance } = getGovernanceContracts(client.getNetworkName());

  const [timestamp, [stranger], afterSubmitDelay, afterScheduleDelay] = await Promise.all([
    client.getChainTime(),
    client.getAccounts(),
    client.read(timelock, "getAfterSubmitDelay", []),
    client.read(timelock, "getAfterScheduleDelay", []),
  ]);

  const proposals = await Promise.all(proposalIds.map((id) => client.read(timelock, "getProposalDetails", [id])));
  const pendingProposals = proposals.filter((proposal) => proposal.status !== ProposalStatus.Executed);

  if (pendingProposals.length > 0) {
    const proposalsToSchedule = pendingProposals.filter((proposal) => proposal.status === ProposalStatus.Submitted);

    const latestSubmitTimestamp = Math.max(...proposalsToSchedule.map((proposal) => proposal.submittedAt), 0);

    if (timestamp < latestSubmitTimestamp + afterSubmitDelay) {
      await client.setTime(latestSubmitTimestamp + afterSubmitDelay + 1);
    }

    await prepareDualGovernanceState(client);

    for (const proposal of proposalsToSchedule) {
      const canScheduleProposal = await client.read(dualGovernance, "canScheduleProposal", [proposal.id]);
      if (!canScheduleProposal) {
        throw new Error(`Proposal ${proposal.id} can not be scheduled`);
      }
      await client.write(dualGovernance, "scheduleProposal", [proposal.id], { from: stranger });
    }

    await client.advanceTime(afterScheduleDelay);
  }

  const executeProposalReceipts: TransactionReceipt[] = [];
  for (const proposalId of proposalIds) {
    const proposal = await client.read(timelock, "getProposalDetails", [proposalId]);
    if (proposal.status === ProposalStatus.Executed) {
      const [proposalExecutedLog] = await client.getLogsInWindows(
        {
          address: timelock.address,
          event: getEventAbi(timelock, "ProposalExecuted"),
          args: { id: proposalId },
          fromBlock,
        },
        true,
      );
      if (!proposalExecutedLog) {
        throw new KnownError(`ProposalExecuted event of proposal ${proposalId} not found from block ${fromBlock}`);
      }

      executeProposalReceipts.push(await client.getTransactionReceipt({ hash: proposalExecutedLog.transactionHash }));

      continue;
    }
    const canExecuteProposal = await client.read(timelock, "canExecute", [proposalId]);
    if (!canExecuteProposal) {
      throw new Error(`Proposal ${proposalId} can not be executed`);
    }
    if (alignDayTime) {
      await alignWithDayTimeWindow(client, proposalId);
    }
    const executeReceipt = await client.write(timelock, "execute", [proposalId], { from: stranger });

    executeProposalReceipts.push(executeReceipt);
  }

  return executeProposalReceipts;
}
