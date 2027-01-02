import { assert } from "chai";
import sinon from "sinon";
import { Address, encodeFunctionData, Hex } from "viem";

import { TimeConstraints_ABI } from "@/abi/TimeConstraints.abi";
import { DevRpcClient } from "@/src/network";
import { processPendingProposals, ProposalStatus } from "@/src/omnibuses/dual-governance";
import { getGovernanceContracts } from "@/src/omnibuses/governance-contracts";

const { dualGovernance } = getGovernanceContracts("mainnet");
const account: Address = "0x0000000000000000000000000000000000000001";
const DAY = 24 * 3600;
const DAY_START = 20_000 * DAY;
const WINDOW_START = 14 * 3600;
const WINDOW_END = 23 * 3600;

function windowCall(functionName: "checkTimeWithinDayTime" | "checkTimeWithinDayTimeAndEmit"): Hex {
  return encodeFunctionData({ abi: TimeConstraints_ABI, functionName, args: [WINDOW_START, WINDOW_END] });
}

describe("processPendingProposals daily window", () => {
  afterEach(() => sinon.restore());

  // Returns the chain time at which the proposal is executed
  async function executedAt(dayTime: number, payloads: Hex[], options?: { alignDayTime?: boolean }) {
    let chainTime = DAY_START + dayTime;
    let executionTime: number | undefined;
    const responses: Record<string, unknown> = {
      getAfterSubmitDelay: 0,
      getAfterScheduleDelay: 0,
      getConfigProvider: account,
      getGovernance: dualGovernance.address,
      getStateDetails: { effectiveState: 1 },
      getDualGovernanceConfig: {},
      getEffectiveState: 1,
      canExecute: true,
      getProposalDetails: { id: 1n, status: ProposalStatus.Scheduled },
      getProposalCalls: payloads.map((payload) => ({ target: account, value: 0n, payload })),
    };
    const client = sinon.createStubInstance(DevRpcClient);
    client.getNetworkName.returns("mainnet");
    client.getAccounts.resolves([account]);
    client.getChainTime.callsFake(() => Promise.resolve(chainTime));
    client.setTime.callsFake((target) => {
      assert.isAbove(Number(target), chainTime, "the chain time moves only forward");
      chainTime = Number(target);
      return Promise.resolve();
    });
    client.read.callsFake((_contract, name) => {
      assert.property(responses, name);
      return Promise.resolve(responses[name] as never);
    });
    client.write.callsFake((_contract, name) => {
      assert.equal(name, "execute");
      executionTime = chainTime;
      return Promise.resolve({} as never);
    });
    await processPendingProposals(client, [1n], 1n, options);
    return executionTime;
  }

  for (const check of ["checkTimeWithinDayTime", "checkTimeWithinDayTimeAndEmit"] as const) {
    it(`waits for the window of ${check}`, async () => {
      const payloads: Hex[] = ["0x12345678", windowCall(check)];
      const align = { alignDayTime: true };
      assert.equal(await executedAt(11 * 3600, payloads, align), DAY_START + WINDOW_START, "before the window");
      assert.equal(await executedAt(18 * 3600, payloads, align), DAY_START + 18 * 3600, "inside the window");
      assert.equal(await executedAt(WINDOW_END - 60, payloads, align), DAY_START + DAY + WINDOW_START, "at its end");
      assert.equal(await executedAt(23.5 * 3600, payloads, align), DAY_START + DAY + WINDOW_START, "after the window");
    });
  }

  it("keeps the time of a proposal without a window", async () => {
    assert.equal(await executedAt(3 * 3600, ["0x12345678"], { alignDayTime: true }), DAY_START + 3 * 3600);
  });

  it("keeps the time without alignDayTime", async () => {
    assert.equal(await executedAt(3 * 3600, [windowCall("checkTimeWithinDayTimeAndEmit")]), DAY_START + 3 * 3600);
  });
});
