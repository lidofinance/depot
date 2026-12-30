import { CSModule_ABI } from "@/abi/CSModule.abi";
import { Contract } from "@/src/contracts";
import { event } from "../event-helpers";
import { OmnibusCallEvent } from "../omnibus-types";

type CSModuleContract = Contract<typeof CSModule_ABI>;

function paused(module: CSModuleContract, input: { duration: bigint }): OmnibusCallEvent[] {
  return [event(module, "Paused", [input.duration])];
}

function resumed(module: CSModuleContract): OmnibusCallEvent[] {
  return [event(module, "Resumed", [])];
}

function topUpQueueLimitSet(module: CSModuleContract, input: { limit: bigint; nonce: bigint }): OmnibusCallEvent[] {
  return [event(module, "TopUpQueueLimitSet", [input.limit]), event(module, "NonceChanged", [input.nonce])];
}

export default { paused, resumed, topUpQueueLimitSet };
