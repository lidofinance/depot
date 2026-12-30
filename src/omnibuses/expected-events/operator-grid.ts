import { OperatorGrid_ABI } from "@/abi/OperatorGrid.abi";
import { Contract } from "@/src/contracts";
import { event } from "../event-helpers";
import { OmnibusCallEvent } from "../omnibus-types";

type OperatorGridContract = Contract<typeof OperatorGrid_ABI>;

function tierUpdated(
  operatorGrid: OperatorGridContract,
  input: {
    tierId: bigint;
    shareLimit: bigint;
    reserveRatioBP: bigint;
    forcedRebalanceThresholdBP: bigint;
    infraFeeBP: bigint;
    liquidityFeeBP: bigint;
    reservationFeeBP: bigint;
  },
): OmnibusCallEvent[] {
  return [
    event(operatorGrid, "TierUpdated", [
      input.tierId,
      input.shareLimit,
      input.reserveRatioBP,
      input.forcedRebalanceThresholdBP,
      input.infraFeeBP,
      input.liquidityFeeBP,
      input.reservationFeeBP,
    ]),
  ];
}

export default { tierUpdated };
