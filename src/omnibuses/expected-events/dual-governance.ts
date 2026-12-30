import type { Address } from "viem";

import { DualGovernance_ABI } from "@/abi/DualGovernance.abi";
import { Contract } from "@/src/contracts";
import { GovernanceContracts } from "../governance-contracts";
import { event } from "../event-helpers";
import { OmnibusCallEvent } from "../omnibus-types";
import type { ExternalCall } from "../omnibus-contract-calls";

function proposalSubmitted(
  { voting, timelock, dualGovernance }: GovernanceContracts,
  input: { calls: ExternalCall[]; metadata: string },
): OmnibusCallEvent[] {
  return [
    event(timelock, "ProposalSubmitted", [null, null, input.calls]),
    event(dualGovernance, "ProposalSubmitted", [voting.address, null, input.metadata]),
  ];
}

function sealableWithdrawalBlockerAdded(
  dualGovernance: Contract<typeof DualGovernance_ABI>,
  input: { sealable: Address },
): OmnibusCallEvent[] {
  return [event(dualGovernance, "SealableWithdrawalBlockerAdded", [input.sealable])];
}

function sealableWithdrawalBlockerRemoved(
  dualGovernance: Contract<typeof DualGovernance_ABI>,
  input: { sealable: Address },
): OmnibusCallEvent[] {
  return [event(dualGovernance, "SealableWithdrawalBlockerRemoved", [input.sealable])];
}

export default { proposalSubmitted, sealableWithdrawalBlockerAdded, sealableWithdrawalBlockerRemoved };
