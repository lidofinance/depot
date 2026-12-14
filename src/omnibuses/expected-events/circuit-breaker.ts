import { Address } from "viem";

import { CircuitBreaker_ABI } from "@/abi/CircuitBreaker.abi";
import { Contract } from "@/src/contracts";
import { event } from "../event-helpers";
import { OmnibusCallEvent } from "../omnibus-types";

type CircuitBreakerContract = Contract<typeof CircuitBreaker_ABI>;

function pauserSet(
  circuitBreaker: CircuitBreakerContract,
  input: { pausable: Address; previousPauser: Address; newPauser: Address },
): OmnibusCallEvent[] {
  return [event(circuitBreaker, "PauserSet", [input.pausable, input.previousPauser, input.newPauser])];
}

function heartbeatUpdated(circuitBreaker: CircuitBreakerContract, input: { pauser: Address }): OmnibusCallEvent[] {
  return [event(circuitBreaker, "HeartbeatUpdated", [input.pauser, null])];
}

export default { pauserSet, heartbeatUpdated };
