import { ValidatorsExitBusOracle_ABI } from "@/abi/ValidatorsExitBusOracle.abi";
import { Contract } from "@/src/contracts";
import { event } from "../event-helpers";
import { OmnibusCallEvent } from "../omnibus-types";

type ValidatorsExitBusOracleContract = Contract<typeof ValidatorsExitBusOracle_ABI>;

function maxValidatorsPerReportSet(
  vebo: ValidatorsExitBusOracleContract,
  input: { maxValidatorsPerReport: bigint },
): OmnibusCallEvent[] {
  return [event(vebo, "SetMaxValidatorsPerReport", [input.maxValidatorsPerReport])];
}

export default { maxValidatorsPerReportSet };
