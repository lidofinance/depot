import { assert } from "chai";
import { rejects } from "node:assert/strict";
import { type Address, concat, encodeErrorResult, type Hex, keccak256, padHex, pad, toHex } from "viem";

import { AccessControlEnumerable_ABI } from "@/abi/AccessControlEnumerable.abi";
import { CircuitBreaker_ABI } from "@/abi/CircuitBreaker.abi";
import { DualGovernance_ABI } from "@/abi/DualGovernance.abi";
import { EmergencyProtectedTimelock_ABI } from "@/abi/EmergencyProtectedTimelock.abi";
import { IPausable_ABI } from "@/abi/IPausable.abi";
import { OracleReportSanityChecker_ABI } from "@/abi/OracleReportSanityChecker.abi";
import { StakingRouter_ABI } from "@/abi/StakingRouter.abi";
import { TriggerableWithdrawalsGatewayV2_ABI } from "@/abi/TriggerableWithdrawalsGatewayV2.abi";
import { WithdrawalsManagerProxy_ABI } from "@/abi/WithdrawalsManagerProxy.abi";
import { WithdrawalVaultV5_ABI } from "@/abi/WithdrawalVaultV5.abi";
import { contract } from "@/src/contracts";
import { DevRpcClient } from "@/src/network";
import { expectedEvents as ev, Omnibus } from "@/src/omnibuses";
import { ProposalStatus } from "@/src/omnibuses/dual-governance";
import { isRevertedWith, isRevertedWithCustomError } from "@/test/protocol/helpers/reverts";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

// TODO: not deployed on mainnet yet
const NEW_WITHDRAWAL_VAULT_IMPLEMENTATION = "0x0000000000000000000000000000000000000000";
const NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY = "0x0000000000000000000000000000000000000000";
// The block of the transaction that creates the gateway: a later one would hide earlier limits
const NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY_DEPLOYMENT_BLOCK = 0n;

const AGENT = "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c";
const DUAL_GOVERNANCE = "0xC1db28B3301331277e307FDCfF8DE28242A4486E";
const EMERGENCY_PROTECTED_TIMELOCK = "0xCE0425301C85c5Ea2A0873A2dEe44d78E02D2316";
const ADMIN_EXECUTOR = "0x23E0B465633FF5178808F4A75186E2F2F9537021";
const LIDO_LOCATOR = "0xC1d0b3DE6792Bf6b4b37EccdcC24e45978Cfd2Eb";
const WITHDRAWAL_VAULT = "0xB9D7934878B5FB9610B3fE8A5e441e8fad7E293f";
const OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY = "0xDC00116a0D3E064427dA2600449cfD2566B3037B";
const VALIDATORS_EXIT_BUS_ORACLE = "0x0De4Ea0184c2ad0BacA7183356Aea5B8d5Bf5c6e";
const CIRCUIT_BREAKER = "0x6019CB557978296BA3C08a7B73225C0975DFB2F7";
const CIRCUIT_BREAKER_COMMITTEE = "0x8772E3a2D86B9347A2688f9bc1808A6d8917760C";
const WITHDRAWAL_QUEUE = "0x889edC2eDab5f40e902b864aD4d7AdE8E412F9B1";
const RESEAL_MANAGER = "0x7914b5a1539b97Bd0bbd155757F25FD79A522d24";
const ORACLE_REPORT_SANITY_CHECKER = "0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9";
const STAKING_ROUTER = "0xFdDf38947aFB03C621C71b06C9C70bce73f12999";
const CM_COMMITTEE = "0x2570e0b22AD904501dfB0d49575991ACB801dD91";

const DEFAULT_ADMIN_ROLE = "0x0000000000000000000000000000000000000000000000000000000000000000";
const PAUSE_ROLE = keccak256(toHex("PAUSE_ROLE"));
const RESUME_ROLE = keccak256(toHex("RESUME_ROLE"));
const TW_EXIT_LIMIT_MANAGER_ROLE = keccak256(toHex("TW_EXIT_LIMIT_MANAGER_ROLE"));
const CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE = keccak256(
  toHex("CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE"),
);

const WITHDRAWAL_VAULT_VERSION = 5n;
const VERSION_BEFORE_LIP_46 = 3n;
const CONTRACT_VERSION_SLOT = keccak256(toHex("lido.Versioned.contractVersion"));

const GWEI_PER_ETH = 10n ** 9n;
// TODO: placeholders, the limits are not approved yet
const COMMITTEE_PARTIAL_WITHDRAWALS_LIMIT = {
  maxLimit: 100_000n * GWEI_PER_ETH,
  limitPerFrame: 500n * GWEI_PER_ETH,
  frameDurationInSec: 3_600n,
};
const COMMITTEE_FULL_WITHDRAWALS_LIMIT = { maxLimit: 200n, limitPerFrame: 1n, frameDurationInSec: 3_600n };

// Set by the preceding vote 2027_01_04_mainnet_gloas
const CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_BEFORE = 205_875n;
const CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT = 3_500_000n;
const ORACLE_REPORT_LIMITS = {
  exitedEthAmountPerDayLimit: 411_975n,
  appearedEthAmountPerDayLimit: 57_600n,
  annualBalanceIncreaseBPLimit: 1_000n,
  simulatedShareRateDeviationBPLimit: 50n,
  maxBalanceExitRequestedPerReportInEth: 11_520n,
  maxEffectiveBalanceWeightWCType01: 32n,
  maxEffectiveBalanceWeightWCType02: 2_048n,
  maxItemsPerExtraDataTransaction: 8n,
  maxNodeOperatorsPerExtraDataItem: 24n,
  requestTimestampMargin: 7_680n,
  maxPositiveTokenRebase: 750_000n,
  maxCLBalanceDecreaseBP: 360n,
  clBalanceOraclesErrorUpperBPLimit: 50n,
  consolidationEthAmountPerDayLimit: CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT,
  exitedValidatorEthAmountLimit: 32n,
  externalPendingBalanceCapEth: 300n,
};
// The most that one oracle report can carry at the Izar fork: every validator of Lido exits, and all stake of Curated
// Module v1 moves to Curated Module v2
const MAX_EXITED_VALIDATORS_AT_IZAR = 132_744n;
const MAX_CONSOLIDATED_ETH_AT_IZAR = 3_262_933n;
const CM_V1_ID = 1n;
const CM_V2_ID = 4n;
const DAY_SECONDS = 86_400n;

const STRANGER = "0x000000000000000000000000000000000000bEEF";

const ITEM_TITLE =
  "Submit the replacement of the TriggerableWithdrawalsGateway for withdrawals by the Curated Module Committee and the consolidation limit for the Izar hard fork to Dual Governance";

const contracts = {
  dualGovernance: contract(DualGovernance_ABI, DUAL_GOVERNANCE, "DualGovernance"),
  timelock: contract(EmergencyProtectedTimelock_ABI, EMERGENCY_PROTECTED_TIMELOCK, "EmergencyProtectedTimelock"),
  withdrawalVaultProxy: contract(WithdrawalsManagerProxy_ABI, WITHDRAWAL_VAULT, "WithdrawalVault"),
  withdrawalVault: contract(WithdrawalVaultV5_ABI, WITHDRAWAL_VAULT, "WithdrawalVault"),
  newWithdrawalVaultImplementation: contract(
    WithdrawalVaultV5_ABI,
    NEW_WITHDRAWAL_VAULT_IMPLEMENTATION,
    "WithdrawalVaultImplementation",
  ),
  newGateway: contract(
    TriggerableWithdrawalsGatewayV2_ABI,
    NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY,
    "TriggerableWithdrawalsGateway",
  ),
  circuitBreaker: contract(CircuitBreaker_ABI, CIRCUIT_BREAKER, "CircuitBreaker"),
  sanityChecker: contract(OracleReportSanityChecker_ABI, ORACLE_REPORT_SANITY_CHECKER, "OracleReportSanityChecker"),
  stakingRouter: contract(StakingRouter_ABI, STAKING_ROUTER, "StakingRouter"),
};

type WithdrawalIntent = { amount: bigint; pubkey: Hex };

// After the Izar fork a request names a validator by 8 zero bytes and its 40-byte leanXMSS public key
const LEAN_XMSS_PUBKEY = concat([toHex(0, { size: 8 }), pad("0x01", { size: 40, dir: "right" })]);
const FULL_WITHDRAWAL: WithdrawalIntent = { amount: 0n, pubkey: LEAN_XMSS_PUBKEY };
const PARTIAL_WITHDRAWAL: WithdrawalIntent = { amount: 500n * GWEI_PER_ETH, pubkey: LEAN_XMSS_PUBKEY };

const NOT_GATEWAY_REVERT = encodeErrorResult({
  abi: WithdrawalVaultV5_ABI,
  errorName: "NotTriggerableWithdrawalsGateway",
});
const SENDER_NOT_PAUSER_REVERT = encodeErrorResult({ abi: CircuitBreaker_ABI, errorName: "SenderNotPauser" });

async function checkRoleMembers(client: DevRpcClient, target: Address, role: Hex, expected: readonly Address[]) {
  const accessControl = contract(AccessControlEnumerable_ABI, target);
  const count = await client.read(accessControl, "getRoleMemberCount", [role]);
  const members: Address[] = [];
  for (let index = 0n; index < count; index++) {
    members.push(await client.read(accessControl, "getRoleMember", [role, index]));
  }
  assert.sameMembers(
    members.map((address) => address.toLowerCase()),
    expected.map((address) => address.toLowerCase()),
    `Members of ${role} on ${target}`,
  );
}

async function checkTiebreakerBlockers(client: DevRpcClient, expected: readonly Address[]) {
  const { sealableWithdrawalBlockers } = await client.read(contracts.dualGovernance, "getTiebreakerDetails");
  assert.sameMembers([...sealableWithdrawalBlockers], [...expected], "Tiebreaker sealable withdrawal blockers");
}

async function isPaused(client: DevRpcClient, target: Address) {
  return client.read(contract(IPausable_ABI, target), "isPaused");
}

async function getPauser(client: DevRpcClient, pausable: Address) {
  return client.read(contracts.circuitBreaker, "getPauser", [pausable]);
}

// The committee Safe holds no ETH, and each request needs the EIP-7002 fee
async function simulateWithdrawals(client: DevRpcClient, from: Address, intents: WithdrawalIntent[]) {
  const fee = await client.read(contracts.withdrawalVault, "getWithdrawalRequestFee");
  return client.viemClient.simulateContract({
    abi: TriggerableWithdrawalsGatewayV2_ABI,
    address: NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY,
    functionName: "triggerWithdrawals",
    args: [intents, ZERO_ADDRESS],
    account: from,
    value: fee * BigInt(intents.length),
    stateOverride: [{ address: from, balance: 10n ** 18n }],
  });
}

async function simulateVaultWithdrawal(client: DevRpcClient, gateway: Address) {
  const fee = await client.read(contracts.withdrawalVault, "getWithdrawalRequestFee");
  return client.viemClient.simulateContract({
    abi: WithdrawalVaultV5_ABI,
    address: WITHDRAWAL_VAULT,
    functionName: "addWithdrawalRequests",
    args: [[LEAN_XMSS_PUBKEY], [0n]],
    account: gateway,
    value: fee,
    stateOverride: [{ address: gateway, balance: 10n ** 18n }],
  });
}

async function checkExitsAtIzar(client: DevRpcClient) {
  await client.read(contracts.sanityChecker, "checkExitedValidatorsCount", [
    MAX_EXITED_VALIDATORS_AT_IZAR,
    DAY_SECONDS,
  ]);
}

async function checkConsolidationsAtIzar(client: DevRpcClient) {
  const moduleIds = await client.read(contracts.stakingRouter, "getStakingModuleIds");
  const balances: bigint[] = [];
  for (const moduleId of moduleIds) {
    const [balanceGwei] = await client.read(contracts.stakingRouter, "getStakingModuleStateAccounting", [moduleId]);
    balances.push(BigInt(balanceGwei) * GWEI_PER_ETH);
  }
  const total = balances.reduce((sum, balance) => sum + balance, 0n);
  // The accounted balance of Curated Module v1 can be lower than the maximum, the difference comes from the others
  const moved = MAX_CONSOLIDATED_ETH_AT_IZAR * 10n ** 18n;
  const target = moduleIds.indexOf(CM_V2_ID);
  let left = moved;
  for (const source of [moduleIds.indexOf(CM_V1_ID), ...moduleIds.keys()]) {
    if (source === target) {
      continue;
    }
    const taken = balances[source] < left ? balances[source] : left;
    balances[source] -= taken;
    left -= taken;
  }
  assert.equal(left, 0n, "Lido has less stake than the maximum consolidation");
  balances[target] += moved;

  await client.read(contracts.sanityChecker, "checkModuleAndCLBalancesChangeRates", [
    moduleIds,
    balances,
    total,
    0n,
    total,
    0n,
    0n,
    DAY_SECONDS,
  ]);
}

export default Omnibus.create({
  network: "mainnet",
  upgrade: true,

  testVote: async ({ client, deployment, passOmnibus }) => {
    const proposalsCountBefore = await client.read(contracts.timelock, "getProposalsCount");

    const { voteEvents, voteId, submittedProposalIds } = await passOmnibus();

    voteEvents.item(ITEM_TITLE);

    assert.isTrue(await client.read(deployment.omnibus, "isValidVoteScript", [voteId]));
    assert.deepEqual(submittedProposalIds, [proposalsCountBefore + 1n]);
    const [proposalId] = submittedProposalIds;
    const { executor } = await client.read(contracts.timelock, "getProposalDetails", [proposalId]);
    assert.equal(executor, ADMIN_EXECUTOR);
  },

  testProposal: async ({ client, passProposals, submittedProposalIds }) => {
    const { withdrawalVault, withdrawalVaultProxy, newWithdrawalVaultImplementation, newGateway, sanityChecker } =
      contracts;
    const [proposalId] = submittedProposalIds;

    assert.equal(
      await client.read(withdrawalVault, "getContractVersion"),
      WITHDRAWAL_VAULT_VERSION - 1n,
      "The vote 2027_01_04_mainnet_gloas must be executed first",
    );
    assert.equal(
      await client.read(withdrawalVault, "TRIGGERABLE_WITHDRAWALS_GATEWAY"),
      OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY,
    );
    assert.equal(
      await client.read(newWithdrawalVaultImplementation, "TRIGGERABLE_WITHDRAWALS_GATEWAY"),
      NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY,
    );
    for (const getter of [
      "LIDO",
      "TREASURY",
      "CONSOLIDATION_GATEWAY",
      "PQ_REQUEST_GATEWAY",
      "PQ_REGISTRATION_REQUEST_SETTER",
      "WITHDRAWAL_REQUEST",
      "CONSOLIDATION_REQUEST",
    ] as const) {
      assert.equal(
        await client.read(newWithdrawalVaultImplementation, getter),
        await client.read(withdrawalVault, getter),
        `${getter} of ${NEW_WITHDRAWAL_VAULT_IMPLEMENTATION}`,
      );
    }
    const pqRegistrationRequestBefore = await client.read(withdrawalVault, "getPQRegistrationRequest");

    assert.equal(await getPauser(client, OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY), CIRCUIT_BREAKER_COMMITTEE);
    assert.equal(await getPauser(client, NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY), ZERO_ADDRESS);
    await simulateVaultWithdrawal(client, OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY);
    await rejects(simulateWithdrawals(client, CM_COMMITTEE, [FULL_WITHDRAWAL]), (error: unknown) =>
      isRevertedWith(error, NOT_GATEWAY_REVERT),
    );

    // The gateway has no list of allowed callers: every account that ever got limits is one of them
    const limitEvents = await client.viemClient.getContractEvents({
      ...newGateway,
      eventName: "ConsumerLimitsSet",
      fromBlock: NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY_DEPLOYMENT_BLOCK,
      strict: true,
    });
    assert.deepEqual(
      limitEvents.map(({ args }) => args.consumer),
      [CM_COMMITTEE],
      "Accounts with limits on the new gateway",
    );

    assert.deepEqual(await client.read(sanityChecker, "getOracleReportLimits"), {
      ...ORACLE_REPORT_LIMITS,
      consolidationEthAmountPerDayLimit: CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_BEFORE,
    });
    await checkRoleMembers(
      client,
      ORACLE_REPORT_SANITY_CHECKER,
      CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
      [],
    );
    await rejects(checkExitsAtIzar(client), (error: unknown) =>
      isRevertedWithCustomError(error, "ExitedEthAmountPerDayLimitExceeded(uint256,uint256)"),
    );
    await rejects(checkConsolidationsAtIzar(client), (error: unknown) =>
      isRevertedWithCustomError(error, "IncorrectTotalModuleValidatorsBalanceIncrease(uint256,uint256)"),
    );

    await checkTiebreakerBlockers(client, [
      WITHDRAWAL_QUEUE,
      VALIDATORS_EXIT_BUS_ORACLE,
      OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY,
    ]);

    // Before the LIP-46 proposal the vault has version 3: the proposal reverts and stays executable
    await client.withSnapshot(async () => {
      await client.send("hardhat_setStorageAt", [
        WITHDRAWAL_VAULT,
        CONTRACT_VERSION_SLOT,
        padHex(toHex(VERSION_BEFORE_LIP_46), { size: 32 }),
      ]);
      const wrongVersionRevert = encodeErrorResult({
        abi: WithdrawalVaultV5_ABI,
        errorName: "UnexpectedContractVersion",
        args: [VERSION_BEFORE_LIP_46, WITHDRAWAL_VAULT_VERSION - 1n],
      });
      await rejects(passProposals(), (error: unknown) => isRevertedWith(error, wrongVersionRevert));
    });

    const [proposal] = (await passProposals()).proposalEvents;
    assert.equal(
      (await client.read(contracts.timelock, "getProposalDetails", [proposalId])).status,
      ProposalStatus.Executed,
    );

    proposal.call(0, [
      // 1.1
      [
        ...ev.proxy.upgraded(withdrawalVaultProxy, { implementation: NEW_WITHDRAWAL_VAULT_IMPLEMENTATION }),
        ...ev.proxy.contractVersionSet(withdrawalVault, { version: WITHDRAWAL_VAULT_VERSION }),
      ],
      // 1.2
      [
        ...ev.circuitBreaker.pauserSet(contracts.circuitBreaker, {
          pausable: NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY,
          previousPauser: ZERO_ADDRESS,
          newPauser: CIRCUIT_BREAKER_COMMITTEE,
        }),
        ...ev.circuitBreaker.heartbeatUpdated(contracts.circuitBreaker, { pauser: CIRCUIT_BREAKER_COMMITTEE }),
      ],
      // 1.3
      ev.circuitBreaker.pauserSet(contracts.circuitBreaker, {
        pausable: OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY,
        previousPauser: CIRCUIT_BREAKER_COMMITTEE,
        newPauser: ZERO_ADDRESS,
      }),
      // 1.4
      ev.accessControl.roleGranted(sanityChecker, {
        role: CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
        to: AGENT,
        sender: AGENT,
      }),
      // 1.5
      ev.oracleReportSanityChecker.consolidationEthAmountPerDayLimitSet(sanityChecker, {
        limit: CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT,
      }),
      // 1.6
      ev.accessControl.roleRevoked(sanityChecker, {
        role: CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
        from: AGENT,
        sender: AGENT,
      }),
    ]);

    // 1.7
    proposal.call(
      1,
      ev.dualGovernance.sealableWithdrawalBlockerRemoved(contracts.dualGovernance, {
        sealable: OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY,
      }),
    );
    // 1.8
    proposal.call(
      2,
      ev.dualGovernance.sealableWithdrawalBlockerAdded(contracts.dualGovernance, {
        sealable: NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY,
      }),
    );

    assert.equal(await client.read(withdrawalVault, "getPQRegistrationRequest"), pqRegistrationRequestBefore);

    // Nothing has used the limits yet
    const [partialLimit, fullLimit] = await client.read(newGateway, "getConsumerLimitsFullInfo", [CM_COMMITTEE]);
    assert.equal(partialLimit.currentLimit, COMMITTEE_PARTIAL_WITHDRAWALS_LIMIT.maxLimit);
    assert.equal(fullLimit.currentLimit, COMMITTEE_FULL_WITHDRAWALS_LIMIT.maxLimit);
  },

  testFinalState: async ({ client }) => {
    const { withdrawalVault, withdrawalVaultProxy, newGateway, sanityChecker } = contracts;

    assert.equal(await client.read(withdrawalVaultProxy, "implementation"), NEW_WITHDRAWAL_VAULT_IMPLEMENTATION);
    assert.equal(await client.read(withdrawalVault, "getContractVersion"), WITHDRAWAL_VAULT_VERSION);
    assert.equal(
      await client.read(withdrawalVault, "TRIGGERABLE_WITHDRAWALS_GATEWAY"),
      NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY,
    );

    assert.equal(await client.read(newGateway, "LOCATOR"), LIDO_LOCATOR);
    assert.isFalse(await isPaused(client, NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY));
    await checkRoleMembers(client, NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY, DEFAULT_ADMIN_ROLE, [AGENT]);
    await checkRoleMembers(client, NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY, TW_EXIT_LIMIT_MANAGER_ROLE, [AGENT]);
    await checkRoleMembers(client, NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY, PAUSE_ROLE, [CIRCUIT_BREAKER, RESEAL_MANAGER]);
    await checkRoleMembers(client, NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY, RESUME_ROLE, [RESEAL_MANAGER]);

    const [partialLimit, fullLimit] = await client.read(newGateway, "getConsumerLimitsFullInfo", [CM_COMMITTEE]);
    for (const [name, actual, expected] of [
      ["partial", partialLimit, COMMITTEE_PARTIAL_WITHDRAWALS_LIMIT],
      ["full", fullLimit, COMMITTEE_FULL_WITHDRAWALS_LIMIT],
    ] as const) {
      const { maxLimit, limitPerFrame, frameDurationInSec } = actual;
      assert.deepEqual({ maxLimit, limitPerFrame, frameDurationInSec }, expected, `${name} withdrawals limit`);
    }

    await simulateWithdrawals(client, CM_COMMITTEE, [FULL_WITHDRAWAL, PARTIAL_WITHDRAWAL]);
    const abovePartialLimit = COMMITTEE_PARTIAL_WITHDRAWALS_LIMIT.maxLimit + 1n;
    await rejects(
      simulateWithdrawals(client, CM_COMMITTEE, [{ ...PARTIAL_WITHDRAWAL, amount: abovePartialLimit }]),
      (error: unknown) => isRevertedWithCustomError(error, "PwrLimitExceeded(uint256,uint256)"),
    );
    for (const caller of [STRANGER, VALIDATORS_EXIT_BUS_ORACLE] as const) {
      await rejects(
        simulateWithdrawals(client, caller, [FULL_WITHDRAWAL]),
        (error: unknown) =>
          isRevertedWith(
            error,
            encodeErrorResult({
              abi: TriggerableWithdrawalsGatewayV2_ABI,
              errorName: "FwrLimitExceeded",
              args: [1n, 0n],
            }),
          ),
        `${caller} can request withdrawals`,
      );
    }
    await rejects(simulateVaultWithdrawal(client, OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY), (error: unknown) =>
      isRevertedWith(error, NOT_GATEWAY_REVERT),
    );

    assert.equal(await getPauser(client, NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY), CIRCUIT_BREAKER_COMMITTEE);
    assert.equal(await getPauser(client, OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY), ZERO_ADDRESS);
    await client.withSnapshot(async () => {
      await client.impersonate(CIRCUIT_BREAKER_COMMITTEE, 10n ** 18n);
      try {
        await rejects(
          client.simulate(contracts.circuitBreaker, "pause", [OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY], {
            from: CIRCUIT_BREAKER_COMMITTEE,
          }),
          (error: unknown) => isRevertedWith(error, SENDER_NOT_PAUSER_REVERT),
        );
        await client.write(contracts.circuitBreaker, "pause", [NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY], {
          from: CIRCUIT_BREAKER_COMMITTEE,
        });
        assert.isTrue(await isPaused(client, NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY));
      } finally {
        await client.stopImpersonating(CIRCUIT_BREAKER_COMMITTEE);
      }
    });

    assert.deepEqual(await client.read(sanityChecker, "getOracleReportLimits"), ORACLE_REPORT_LIMITS);
    await checkRoleMembers(
      client,
      ORACLE_REPORT_SANITY_CHECKER,
      CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
      [],
    );
    await checkExitsAtIzar(client);
    await checkConsolidationsAtIzar(client);

    await checkTiebreakerBlockers(client, [
      WITHDRAWAL_QUEUE,
      VALIDATORS_EXIT_BUS_ORACLE,
      NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY,
    ]);
  },
});
