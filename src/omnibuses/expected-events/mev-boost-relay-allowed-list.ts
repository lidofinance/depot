import { Address } from "viem";

import { MEVBoostRelayAllowedList_ABI } from "@/abi/MEVBoostRelayAllowedList.abi";
import { Contract } from "@/src/contracts";
import { event } from "../event-helpers";
import { OmnibusCallEvent } from "../omnibus-types";

type MEVBoostRelayAllowedListContract = Contract<typeof MEVBoostRelayAllowedList_ABI>;

function managerChanged(
  allowedList: MEVBoostRelayAllowedListContract,
  input: { newManager: Address },
): OmnibusCallEvent[] {
  return [event(allowedList, "ManagerChanged", [input.newManager])];
}

export default { managerChanged };
