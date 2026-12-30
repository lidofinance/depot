import { assert } from "chai";
import { rejects } from "node:assert/strict";
import { type Address, concat, encodeErrorResult, type Hex, keccak256, pad, toHex, zeroAddress, zeroHash } from "viem";
import { TriggerableWithdrawalsGatewayV2_ABI } from "@/abi/TriggerableWithdrawalsGatewayV2.abi";
import { WithdrawalVaultV5_ABI } from "@/abi/WithdrawalVaultV5.abi";
import { contract } from "@/src/contracts";
import { DevRpcClient } from "@/src/network";
import { connectAcceptanceClient, getAcceptanceNetwork } from "@/test/protocol/helpers/client";
import { isCmcWithdrawalsVoteExecuted } from "@/test/protocol/helpers/cmc-withdrawals";
import { isRevertedWith } from "@/test/protocol/helpers/reverts";

const GWEI_PER_ETH = 10n ** 9n;

const mainnet = {
  gateway: "0x0000000000000000000000000000000000000000", // TODO: NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY
  withdrawalVault: "0xB9D7934878B5FB9610B3fE8A5e441e8fad7E293f",
  locator: "0xC1d0b3DE6792Bf6b4b37EccdcC24e45978Cfd2Eb",
  agent: "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c",
  circuitBreaker: "0x6019CB557978296BA3C08a7B73225C0975DFB2F7",
  resealManager: "0x7914b5a1539b97Bd0bbd155757F25FD79A522d24",
  curatedModuleCommittee: "0x2570e0b22AD904501dfB0d49575991ACB801dD91",
  // TODO: placeholders, the limits are not approved yet
  partialWithdrawalsLimit: {
    maxLimit: 100_000n * GWEI_PER_ETH,
    limitPerFrame: 500n * GWEI_PER_ETH,
    frameDurationInSec: 3_600n,
  },
  fullWithdrawalsLimit: { maxLimit: 200n, limitPerFrame: 1n, frameDurationInSec: 3_600n },
} as const;
const otherCallers = [
  ["ValidatorsExitBusOracle", "0x0De4Ea0184c2ad0BacA7183356Aea5B8d5Bf5c6e"],
  ["CSM Ejector", "0x610B517D380f287c239C93F8eF6FfBd567AA4bA5"],
  ["Curated Module v2 Ejector", "0xe181A377A2d2BDE9A83f1474BC3DB7A412de091E"],
  ["CSM 0x02 Ejector", "0x2EE500885870b020e84E86a09A5d26D1EEec3E5E"],
  ["stranger", "0x000000000000000000000000000000000000bEEF"],
] as const;
const roles = [
  ["DEFAULT_ADMIN_ROLE", [mainnet.agent]],
  ["TW_EXIT_LIMIT_MANAGER_ROLE", [mainnet.agent]],
  ["PAUSE_ROLE", [mainnet.circuitBreaker, mainnet.resealManager]],
  ["RESUME_ROLE", [mainnet.resealManager]],
] as const;

// After the Izar hard fork a request names a validator by 8 zero bytes and its 40-byte leanXMSS public key
const pubkey = concat([toHex(0, { size: 8 }), pad("0x01", { size: 40, dir: "right" })]);
const fullWithdrawal = { amount: 0n, pubkey };
const partialWithdrawal = { amount: 500n * GWEI_PER_ETH, pubkey };

const roleId = (name: string): Hex => (name === "DEFAULT_ADMIN_ROLE" ? zeroHash : keccak256(toHex(name)));

describe("TriggerableWithdrawalsGateway acceptance", function () {
  const gateway = contract(TriggerableWithdrawalsGatewayV2_ABI, mainnet.gateway);
  let client: DevRpcClient;

  before(async function () {
    const network = getAcceptanceNetwork(this);
    client = await connectAcceptanceClient(this, network);
    if (!(await isCmcWithdrawalsVoteExecuted(client, network))) {
      this.skip();
    }
  });

  async function simulateWithdrawals(from: Address, intents: { amount: bigint; pubkey: Hex }[]) {
    const vault = contract(WithdrawalVaultV5_ABI, mainnet.withdrawalVault);
    const fee = await client.read(vault, "getWithdrawalRequestFee");
    return client.viemClient.simulateContract({
      ...gateway,
      functionName: "triggerWithdrawals",
      args: [intents, zeroAddress],
      account: from,
      value: fee * BigInt(intents.length),
      stateOverride: [{ address: from, balance: 10n ** 18n }],
    });
  }

  it("is connected to the locator and is not paused", async function () {
    assert.equal(await client.read(gateway, "LOCATOR"), mainnet.locator, "locator");
    assert.isFalse(await client.read(gateway, "isPaused"), "paused");
  });

  it("has exactly the expected role holders", async function () {
    for (const [name, members] of roles) {
      const actual = await client.read(gateway, "getRoleMembers", [roleId(name)]);
      assert.sameMembers([...actual], [...members], name);
    }
  });

  it("has the expected limits for the Curated Module committee", async function () {
    const limits = await client.read(gateway, "getConsumerLimitsFullInfo", [mainnet.curatedModuleCommittee]);
    const expected = [mainnet.partialWithdrawalsLimit, mainnet.fullWithdrawalsLimit];
    limits.forEach(({ maxLimit, limitPerFrame, frameDurationInSec }, index) => {
      assert.deepEqual({ maxLimit, limitPerFrame, frameDurationInSec }, expected[index]);
    });
  });

  it("accepts full and partial withdrawals of the committee", async function () {
    await simulateWithdrawals(mainnet.curatedModuleCommittee, [fullWithdrawal, partialWithdrawal]);
  });

  for (const [name, address] of otherCallers) {
    it(`rejects withdrawals of ${name}`, async function () {
      const expectedRevert = encodeErrorResult({
        abi: TriggerableWithdrawalsGatewayV2_ABI,
        errorName: "FwrLimitExceeded",
        args: [1n, 0n],
      });
      await rejects(simulateWithdrawals(address, [fullWithdrawal]), (error: unknown) =>
        isRevertedWith(error, expectedRevert),
      );
    });
  }
});
