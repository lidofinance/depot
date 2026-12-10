import { BaseOracle_ABI } from "@/abi/BaseOracle.abi";
import { contract, Contract } from "@/src/contracts";
import { event } from "../event-helpers";
import { OmnibusCallEvent } from "../omnibus-types";

function consensusVersionSet(oracle: Contract, input: { version: bigint; prevVersion: bigint }): OmnibusCallEvent[] {
  const baseOracle = contract(BaseOracle_ABI, oracle.address, oracle.label);
  return [event(baseOracle, "ConsensusVersionSet", [input.version, input.prevVersion])];
}

export default { consensusVersionSet };
