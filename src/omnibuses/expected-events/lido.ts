import { Lido_ABI } from "@/abi/Lido.abi";
import { Contract } from "@/src/contracts";
import { event } from "../event-helpers";
import { OmnibusCallEvent } from "../omnibus-types";

type LidoContract = Contract<typeof Lido_ABI>;

function maxExternalRatioBPSet(lido: LidoContract, input: { maxExternalRatioBP: bigint }): OmnibusCallEvent[] {
  return [event(lido, "MaxExternalRatioBPSet", [input.maxExternalRatioBP])];
}

export default { maxExternalRatioBPSet };
