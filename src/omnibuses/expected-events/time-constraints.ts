import { TimeConstraints_ABI } from "@/abi/TimeConstraints.abi";
import { Contract } from "@/src/contracts";
import { event } from "../event-helpers";
import { OmnibusCallEvent } from "../omnibus-types";

type TimeConstraintsContract = Contract<typeof TimeConstraints_ABI>;

function timeWithinDayTimeChecked(
  timeConstraints: TimeConstraintsContract,
  input: { startDayTime: number; endDayTime: number },
): OmnibusCallEvent[] {
  return [event(timeConstraints, "TimeWithinDayTimeChecked", [input.startDayTime, input.endDayTime])];
}

function timeBeforeTimestampChecked(
  timeConstraints: TimeConstraintsContract,
  input: { timestamp: number },
): OmnibusCallEvent[] {
  return [event(timeConstraints, "TimeBeforeTimestampChecked", [input.timestamp])];
}

export default { timeWithinDayTimeChecked, timeBeforeTimestampChecked };
