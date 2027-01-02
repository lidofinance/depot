import { ConsolidationGatewayGloas_ABI } from "@/abi/ConsolidationGatewayGloas.abi";
import { Contract } from "@/src/contracts";
import { event } from "../event-helpers";
import { OmnibusCallEvent } from "../omnibus-types";

type ConsolidationGatewayContract = Contract<typeof ConsolidationGatewayGloas_ABI>;

function requestLimitSet(
  gateway: ConsolidationGatewayContract,
  input: { maxRequests: bigint; requestsPerFrame: bigint; frameDurationInSec: bigint },
): OmnibusCallEvent[] {
  return [
    event(gateway, "ConsolidationRequestsLimitSet", [
      input.maxRequests,
      input.requestsPerFrame,
      input.frameDurationInSec,
    ]),
  ];
}

export default { requestLimitSet };
