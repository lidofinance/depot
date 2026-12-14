import { OracleReportSanityChecker_ABI } from "@/abi/OracleReportSanityChecker.abi";
import { Contract } from "@/src/contracts";
import { event } from "../event-helpers";
import { OmnibusCallEvent } from "../omnibus-types";

type OracleReportSanityCheckerContract = Contract<typeof OracleReportSanityChecker_ABI>;

function exitedEthAmountPerDayLimitSet(
  checker: OracleReportSanityCheckerContract,
  input: { limit: bigint },
): OmnibusCallEvent[] {
  return [event(checker, "ExitedEthAmountPerDayLimitSet", [input.limit])];
}

function consolidationEthAmountPerDayLimitSet(
  checker: OracleReportSanityCheckerContract,
  input: { limit: bigint },
): OmnibusCallEvent[] {
  return [event(checker, "ConsolidationEthAmountPerDayLimitSet", [input.limit])];
}

function maxBalanceExitRequestedPerReportInEthSet(
  checker: OracleReportSanityCheckerContract,
  input: { limit: bigint },
): OmnibusCallEvent[] {
  return [event(checker, "MaxBalanceExitRequestedPerReportInEthSet", [input.limit])];
}

export default {
  exitedEthAmountPerDayLimitSet,
  consolidationEthAmountPerDayLimitSet,
  maxBalanceExitRequestedPerReportInEthSet,
};
