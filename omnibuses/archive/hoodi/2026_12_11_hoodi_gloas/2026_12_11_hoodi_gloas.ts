// Voting outcome: Vote #94 passed & executed on Dec-11-2026 01:02:00 PM UTC, block 4191716; DG proposal #49 executed
import { assert } from "chai";
import { rejects } from "node:assert/strict";
import { Address, encodeErrorResult, Hex, keccak256, parseAbi, toHex } from "viem";

import { AccessControl_ABI } from "@/abi/AccessControl.abi";
import { AccessControlEnumerable_ABI } from "@/abi/AccessControlEnumerable.abi";
import { AccountingOracle_ABI } from "@/abi/AccountingOracle.abi";
import { CircuitBreaker_ABI } from "@/abi/CircuitBreaker.abi";
import { ConsolidationBus_ABI } from "@/abi/ConsolidationBus.abi";
import { ConsolidationGateway_ABI } from "@/abi/ConsolidationGateway.abi";
import { ConsolidationGatewayGloas_ABI } from "@/abi/ConsolidationGatewayGloas.abi";
import { CSFeeOracle_ABI } from "@/abi/CSFeeOracle.abi";
import { CSVerifier_ABI } from "@/abi/CSVerifier.abi";
import { EmergencyProtectedTimelock_ABI } from "@/abi/EmergencyProtectedTimelock.abi";
import { IPausable_ABI } from "@/abi/IPausable.abi";
import { LidoLocator_ABI } from "@/abi/LidoLocator.abi";
import { OracleDaemonConfig_ABI } from "@/abi/OracleDaemonConfig.abi";
import { OracleReportSanityChecker_ABI } from "@/abi/OracleReportSanityChecker.abi";
import { OssifiableProxy_ABI } from "@/abi/OssifiableProxy.abi";
import { PredepositGuarantee_ABI } from "@/abi/PredepositGuarantee.abi";
import { StakingRouter_ABI } from "@/abi/StakingRouter.abi";
import { TimeConstraints_ABI } from "@/abi/TimeConstraints.abi";
import { ValidatorsExitBusOracle_ABI } from "@/abi/ValidatorsExitBusOracle.abi";
import { WithdrawalsManagerProxy_ABI } from "@/abi/WithdrawalsManagerProxy.abi";
import { WithdrawalVault_ABI } from "@/abi/WithdrawalVault.abi";
import { contract } from "@/src/contracts";
import { DevRpcClient } from "@/src/network";
import { expectedEvents as ev, Omnibus } from "@/src/omnibuses";
import { ProposalStatus } from "@/src/omnibuses/dual-governance";
import { isRevertedWith } from "@/test/protocol/helpers/reverts";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

const AGENT = "0x0534aA41907c9631fae990960bCC72d75fA7cfeD";
const EMERGENCY_PROTECTED_TIMELOCK = "0x0A5E22782C0Bd4AddF10D771f0bF0406B038282d";
const ADMIN_EXECUTOR = "0x0eCc17597D292271836691358B22340b78F3035B";
const TIME_CONSTRAINTS = "0xB26Fd3b50280AbC55c572EE73071778A51088408";

const NEW_LIDO_LOCATOR_IMPLEMENTATION = "0x021C0627951A5274ec1DaC3452021dF7DA6671d8";
const NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION = "0x3b5B1FdD4CC03988A31CCD7c3030D305Bd929466";
const NEW_TOP_UP_GATEWAY_IMPLEMENTATION = "0xABa0cd4f6C83B7EE40D8e4Fd1C078C7292cF42bD";
const NEW_CONSOLIDATION_BUS_IMPLEMENTATION = "0xb88fA57065c6e5896C5D75c90E0E937d7e4B9D44";
const NEW_WITHDRAWAL_VAULT_IMPLEMENTATION = "0x21D8A358B400D4b3C92522FE61c576D4905a5146";
const NEW_VALIDATOR_EXIT_DELAY_VERIFIER = "0x9e8F37faDf77191b77EFc3358e694DAF455EBC4C";
const NEW_CONSOLIDATION_GATEWAY = "0x5e0177993d9C11bA62771711e676289d0E9c9E82";
const NEW_CSM_VERIFIER = "0xb1b29141d3D9e30F06980ed594Af06C4D9382A52";
const NEW_CSM0X02_VERIFIER = "0x589A1ac61633963B9Dd657A5aA9dcada4C9c22b0";
const NEW_CM_V2_VERIFIER = "0x0D350E8223604896581F58f1d51927911C9818F3";

const LIDO_LOCATOR = "0xe2EF9536DAAAEBFf5b1c130957AB3E80056b06D8";
const STAKING_ROUTER = "0xCc820558B39ee15C7C45B59390B503b83fb499A8";
const WITHDRAWAL_VAULT = "0x4473dCDDbf77679A643BdB654dbd86D67F8d32f2";
const ACCOUNTING_ORACLE = "0xcb883B1bD0a41512b42D2dB267F2A2cd919FB216";
const VALIDATORS_EXIT_BUS_ORACLE = "0x8664d394C2B3278F26A1B44B967aEf99707eeAB2";
const CIRCUIT_BREAKER = "0x44a5789dFeDa59cD176Ab5709ec2F4829dE4d555";
const CIRCUIT_BREAKER_COMMITTEE = "0x83BCE68B4e8b7071b2a664a26e6D3Bc17eEe3102";
const RESEAL_MANAGER = "0x05172CbCDb7307228F781436b327679e4DAE166B";
const PREDEPOSIT_GUARANTEE = "0xa5F55f3402beA2B14AE15Dae1b6811457D43581d";
const TOP_UP_GATEWAY = "0x10DBEb3367876826d00D21718D1d893e0fbD2956";
const CONSOLIDATION_BUS = "0xe09fBcE63826468867eE66Eda491E444829E022A";
const OLD_VALIDATOR_EXIT_DELAY_VERIFIER = "0xa5F5A9360275390fF9728262a29384399f38d2f0";
const OLD_CONSOLIDATION_GATEWAY = "0xC9991Bb865d025364BCbBd99f36e85889Fb68e69";
const ORACLE_REPORT_SANITY_CHECKER = "0xD0261b0032A00a7449ee7fbE14d3f98702996441";
const ORACLE_DAEMON_CONFIG = "0x2a833402e3F46fFC1ecAb3598c599147a78731a9";

const CSM = "0x79CEf36D84743222f37765204Bec41E92a93E59d";
const CSM_FEE_ORACLE = "0xe7314f561B2e72f9543F1004e741bab6Fc51028B";
const CSM_COMMITTEE = "0x4AF43Ee34a6fcD1fEcA1e1F832124C763561dA53";
const CSM_COMMITTEE_SAFE = "0x39eA5eB5671E8629654659cf5fac094C91CEa8c1";
const OLD_CSM_VERIFIER = "0xC96406b0eADdAC5708aFCa04DcCA67BAdC9642Fd";

const CSM0X02 = "0xbb7dd81FAC80f3Effa10eA8b973c15AE65a4CAf9";
const CSM0X02_FEE_ORACLE = "0x9B8bBA11bbE1a351CC8dD1CFCa6719FF7274A208";
const OLD_CSM0X02_VERIFIER = "0xFdE0FD9aDa4E898D3b34Dd4EA3433b75f0B6dd30";

const CM_V2 = "0x87EB69Ae51317405FD285efD2326a4a11f6173b9";
const CM_V2_FEE_ORACLE = "0x5D2F27000C80f6f7A03015Fd49dB7FEba3fBfa83";
const OLD_CM_V2_VERIFIER = "0xd82f10880590dc6C67D1e84098357DBbc88058EA";
const CM_COMMITTEE = "0x84DffcfB232594975C608DE92544Ff239a24c9E9";

const VERIFIER_SECOND_ADMIN = "0x4AF43Ee34a6fcD1fEcA1e1F832124C763561dA53";

const DEFAULT_ADMIN_ROLE = "0x0000000000000000000000000000000000000000000000000000000000000000";
const PAUSE_ROLE = keccak256(toHex("PAUSE_ROLE"));
const RESUME_ROLE = keccak256(toHex("RESUME_ROLE"));
const ADD_CONSOLIDATION_REQUEST_ROLE = keccak256(toHex("ADD_CONSOLIDATION_REQUEST_ROLE"));
const REPORT_VALIDATOR_EXITING_STATUS_ROLE = keccak256(toHex("REPORT_VALIDATOR_EXITING_STATUS_ROLE"));
const VERIFIER_ROLE = keccak256(toHex("VERIFIER_ROLE"));
const REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE = keccak256(toHex("REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE"));
const MANAGE_CONSENSUS_VERSION_ROLE = keccak256(toHex("MANAGE_CONSENSUS_VERSION_ROLE"));
const EXIT_REQUEST_LIMIT_MANAGER_ROLE = keccak256(toHex("EXIT_REQUEST_LIMIT_MANAGER_ROLE"));
const ALL_LIMITS_MANAGER_ROLE = keccak256(toHex("ALL_LIMITS_MANAGER_ROLE"));

const ACCOUNTING_ORACLE_CONSENSUS_VERSION = 7n;
const VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION = 6n;
const FEE_ORACLE_CONSENSUS_VERSION = 5n;

// The vote must leave this OracleDaemonConfig key unset: the limit is set on ValidatorsExitBusOracle instead
const MAX_VALIDATOR_EXIT_REQUESTS_PER_REPORT_KEY = "MAX_VALIDATOR_EXIT_REQUESTS_PER_REPORT";
const VEBO_MAX_VALIDATORS_PER_REPORT = 500n;

const OLD_MAX_TOP_UP_PER_BLOCK_GWEI = 3_200n * 10n ** 9n;
const MAX_TOP_UP_PER_BLOCK_GWEI = 20_000n * 10n ** 9n;
const HOODI_GLOAS_SLOT = 4595712n;
const HOODI_CAPELLA_SLOT = 0n;
const SLOTS_PER_HISTORICAL_ROOT = 8192n;

const TIME_WINDOW_FROM = 6 * 3600;
const TIME_WINDOW_TO = 23 * 3600;
const EXECUTION_DAY_TIME_INSIDE_WINDOW = 18 * 3600 + 30 * 60;
const EXECUTION_DAY_TIME_BEFORE_WINDOW = 5 * 3600 + 30 * 60;
const EXECUTION_DAY_TIME_AFTER_WINDOW = 23 * 3600 + 30 * 60;
const EXECUTION_DAY_TIME_MAX_DRIFT = 60;
const DAY_SECONDS = 86_400;

const SENDER_NOT_PAUSER_REVERT = encodeErrorResult({ abi: CircuitBreaker_ABI, errorName: "SenderNotPauser" });
const VALUE_DOESNT_EXIST_REVERT = encodeErrorResult({
  abi: OracleDaemonConfig_ABI,
  errorName: "ValueDoesntExist",
  args: [MAX_VALIDATOR_EXIT_REQUESTS_PER_REPORT_KEY],
});
// the shared executor mines blocks before execute, so the reverted day time runs a few seconds past the aligned one
const isDayTimeOutOfRangeRevert = (error: unknown, alignedDayTime: number) =>
  Array.from({ length: EXECUTION_DAY_TIME_MAX_DRIFT }, (_, index) => index + 1).some((offset) =>
    isRevertedWith(
      error,
      encodeErrorResult({
        abi: TimeConstraints_ABI,
        errorName: "DayTimeOutOfRange",
        args: [alignedDayTime + offset, TIME_WINDOW_FROM, TIME_WINDOW_TO],
      }),
    ),
  );

const EXITED_ETH_AMOUNT_PER_DAY_LIMIT = 411_975n;
const CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT = 205_875n;
const MAX_BALANCE_EXIT_REQUESTED_PER_REPORT_IN_ETH = 11_520n;
const ORACLE_REPORT_LIMITS = {
  exitedEthAmountPerDayLimit: EXITED_ETH_AMOUNT_PER_DAY_LIMIT,
  appearedEthAmountPerDayLimit: 57_600n,
  annualBalanceIncreaseBPLimit: 1_000n,
  simulatedShareRateDeviationBPLimit: 50n,
  maxBalanceExitRequestedPerReportInEth: MAX_BALANCE_EXIT_REQUESTED_PER_REPORT_IN_ETH,
  maxEffectiveBalanceWeightWCType01: 32n,
  maxEffectiveBalanceWeightWCType02: 2_048n,
  maxItemsPerExtraDataTransaction: 8n,
  maxNodeOperatorsPerExtraDataItem: 24n,
  requestTimestampMargin: 128n,
  maxPositiveTokenRebase: 750_000n,
  maxCLBalanceDecreaseBP: 360n,
  clBalanceOraclesErrorUpperBPLimit: 50n,
  consolidationEthAmountPerDayLimit: CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT,
  exitedValidatorEthAmountLimit: 32n,
  externalPendingBalanceCapEth: 300n,
};
const SECOND_OPINION_ORACLE = "0x0000000000000000000000000000000000000000";

const gloasAbi = parseAbi([
  "function GLOAS_SLOT() view returns (uint64)",
  "function CAPELLA_SLOT() view returns (uint64)",
  "function SLOTS_PER_HISTORICAL_ROOT() view returns (uint64)",
  "function WITHDRAWAL_CREDENTIALS() view returns (bytes32)",
]);

const ITEM_TITLE = "Submit the Gloas upgrade to Dual Governance";

const contracts = {
  timelock: contract(EmergencyProtectedTimelock_ABI, EMERGENCY_PROTECTED_TIMELOCK, "EmergencyProtectedTimelock"),
  timeConstraints: contract(TimeConstraints_ABI, TIME_CONSTRAINTS, "TimeConstraints"),
  locator: contract(LidoLocator_ABI, LIDO_LOCATOR, "LidoLocator"),
  locatorProxy: contract(OssifiableProxy_ABI, LIDO_LOCATOR, "LidoLocator"),
  predepositGuaranteeProxy: contract(OssifiableProxy_ABI, PREDEPOSIT_GUARANTEE, "PredepositGuarantee"),
  topUpGatewayProxy: contract(OssifiableProxy_ABI, TOP_UP_GATEWAY, "TopUpGateway"),
  consolidationBusProxy: contract(OssifiableProxy_ABI, CONSOLIDATION_BUS, "ConsolidationBus"),
  withdrawalVaultProxy: contract(WithdrawalsManagerProxy_ABI, WITHDRAWAL_VAULT, "WithdrawalVault"),
  withdrawalVault: contract(WithdrawalVault_ABI, WITHDRAWAL_VAULT, "WithdrawalVault"),
  consolidationBus: contract(ConsolidationBus_ABI, CONSOLIDATION_BUS, "ConsolidationBus"),
  predepositGuarantee: contract(PredepositGuarantee_ABI, PREDEPOSIT_GUARANTEE, "PredepositGuarantee"),
  stakingRouter: contract(StakingRouter_ABI, STAKING_ROUTER, "StakingRouter"),
  circuitBreaker: contract(CircuitBreaker_ABI, CIRCUIT_BREAKER, "CircuitBreaker"),
  oldConsolidationGateway: contract(ConsolidationGateway_ABI, OLD_CONSOLIDATION_GATEWAY, "ConsolidationGateway"),
  newConsolidationGateway: contract(ConsolidationGatewayGloas_ABI, NEW_CONSOLIDATION_GATEWAY, "ConsolidationGateway"),
  sanityChecker: contract(OracleReportSanityChecker_ABI, ORACLE_REPORT_SANITY_CHECKER, "OracleReportSanityChecker"),
  oracleDaemonConfig: contract(OracleDaemonConfig_ABI, ORACLE_DAEMON_CONFIG, "OracleDaemonConfig"),
  validatorsExitBusOracle: contract(ValidatorsExitBusOracle_ABI, VALIDATORS_EXIT_BUS_ORACLE, "ValidatorsExitBusOracle"),
  accountingOracle: contract(AccountingOracle_ABI, ACCOUNTING_ORACLE, "AccountingOracle"),
  csmFeeOracle: contract(CSFeeOracle_ABI, CSM_FEE_ORACLE, "CSMFeeOracle"),
  csm0x02FeeOracle: contract(CSFeeOracle_ABI, CSM0X02_FEE_ORACLE, "CSM0x02FeeOracle"),
  cmV2FeeOracle: contract(CSFeeOracle_ABI, CM_V2_FEE_ORACLE, "CuratedModuleV2FeeOracle"),
  csm: contract(AccessControl_ABI, CSM, "CSM"),
  csm0x02: contract(AccessControl_ABI, CSM0X02, "CSM0x02"),
  cmV2: contract(AccessControl_ABI, CM_V2, "CuratedModuleV2"),
};

const sorted = (addresses: readonly Address[]) => addresses.map((address) => address.toLowerCase()).sort();

async function readRoleMembers(client: DevRpcClient, target: Address, role: Hex) {
  const accessControl = contract(AccessControlEnumerable_ABI, target);
  const count = await client.read(accessControl, "getRoleMemberCount", [role]);
  const members: Address[] = [];
  for (let index = 0n; index < count; index++) {
    members.push(await client.read(accessControl, "getRoleMember", [role, index]));
  }
  return sorted(members);
}

async function checkRoleMembers(client: DevRpcClient, target: Address, role: Hex, expected: readonly Address[]) {
  assert.deepEqual(await readRoleMembers(client, target, role), sorted(expected), `Members of ${role} on ${target}`);
}

async function hasRole(client: DevRpcClient, target: Address, role: Hex, account: Address) {
  return client.read(contract(AccessControl_ABI, target), "hasRole", [role, account]);
}

async function isPaused(client: DevRpcClient, target: Address) {
  return client.read(contract(IPausable_ABI, target), "isPaused");
}

async function getPauser(client: DevRpcClient, pausable: Address) {
  return client.read(contracts.circuitBreaker, "getPauser", [pausable]);
}

async function checkNewVerifierBeforeVote(client: DevRpcClient, newVerifier: Address) {
  assert.isFalse(await isPaused(client, newVerifier), `New verifier ${newVerifier} is paused`);
  assert.isTrue(await hasRole(client, newVerifier, PAUSE_ROLE, CIRCUIT_BREAKER));
  assert.isTrue(await hasRole(client, newVerifier, PAUSE_ROLE, RESEAL_MANAGER));
  assert.isTrue(await hasRole(client, newVerifier, RESUME_ROLE, RESEAL_MANAGER));
}

async function checkModuleVerifierBeforeVote(
  client: DevRpcClient,
  {
    module,
    oldVerifier,
    newVerifier,
    committee,
  }: Record<"module" | "oldVerifier" | "newVerifier" | "committee", Address>,
) {
  const stakingModule = (await client.read(contracts.stakingRouter, "getStakingModules")).find(
    ({ stakingModuleAddress }) => stakingModuleAddress.toLowerCase() === module.toLowerCase(),
  );
  assert.isDefined(stakingModule, `Staking module ${module} is not registered`);
  assert.equal(
    await client.read(contract(gloasAbi, newVerifier), "WITHDRAWAL_CREDENTIALS"),
    await client.read(contracts.stakingRouter, "getStakingModuleWithdrawalCredentials", [BigInt(stakingModule!.id)]),
  );
  await checkNewVerifierBeforeVote(client, newVerifier);
  assert.isTrue(await hasRole(client, module, VERIFIER_ROLE, oldVerifier));
  assert.isTrue(await hasRole(client, module, REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE, oldVerifier));
  assert.isFalse(await hasRole(client, module, VERIFIER_ROLE, newVerifier));
  assert.isFalse(await hasRole(client, module, REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE, newVerifier));
  assert.equal(await getPauser(client, oldVerifier), committee);
  assert.equal(await getPauser(client, newVerifier), ZERO_ADDRESS);
}

async function checkModuleVerifierAfterVote(
  client: DevRpcClient,
  {
    module,
    oldVerifier,
    newVerifier,
    committee,
  }: Record<"module" | "oldVerifier" | "newVerifier" | "committee", Address>,
) {
  assert.isTrue(await hasRole(client, module, VERIFIER_ROLE, newVerifier));
  assert.isTrue(await hasRole(client, module, REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE, newVerifier));
  assert.isFalse(await hasRole(client, module, VERIFIER_ROLE, oldVerifier));
  assert.isFalse(await hasRole(client, module, REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE, oldVerifier));

  assert.equal(await client.read(contract(CSVerifier_ABI, newVerifier), "MODULE"), module);
  await checkRoleMembers(client, newVerifier, DEFAULT_ADMIN_ROLE, [AGENT, VERIFIER_SECOND_ADMIN]);
  assert.isTrue(await hasRole(client, newVerifier, PAUSE_ROLE, CIRCUIT_BREAKER));
  assert.isTrue(await hasRole(client, newVerifier, PAUSE_ROLE, RESEAL_MANAGER));
  assert.isTrue(await hasRole(client, newVerifier, RESUME_ROLE, RESEAL_MANAGER));
  assert.equal(
    await client.read(contract(AccessControlEnumerable_ABI, newVerifier), "getRoleMemberCount", [PAUSE_ROLE]),
    2n,
  );
  assert.equal(
    await client.read(contract(AccessControlEnumerable_ABI, newVerifier), "getRoleMemberCount", [RESUME_ROLE]),
    1n,
  );

  assert.equal(await getPauser(client, newVerifier), committee);
  assert.equal(await getPauser(client, oldVerifier), ZERO_ADDRESS);
}

async function checkCommitteePausesOnlyNewPausable(
  client: DevRpcClient,
  {
    name,
    oldPausable,
    newPausable,
    committee,
  }: { name: string } & Record<"oldPausable" | "newPausable" | "committee", Address>,
) {
  await client.withSnapshot(async () => {
    await client.impersonate(committee, 10n ** 18n);
    try {
      await rejects(
        client.simulate(contracts.circuitBreaker, "pause", [oldPausable], { from: committee }),
        (error: unknown) => isRevertedWith(error, SENDER_NOT_PAUSER_REVERT),
        `${name}: the old pausable is still pausable by its committee`,
      );

      assert.isFalse(await isPaused(client, newPausable), `New ${name} is paused`);
      await client.write(contracts.circuitBreaker, "pause", [newPausable], { from: committee });
      assert.isTrue(await isPaused(client, newPausable), `New ${name} is not paused by CircuitBreaker`);
      assert.isFalse(await isPaused(client, oldPausable), `Old ${name} is paused`);
    } finally {
      await client.stopImpersonating(committee);
    }
  });
}

/**
 * Moves the chain so that the proposal, scheduled right away and executed after the timelock delay,
 * is executed at `dayTime` seconds after a UTC midnight.
 */
async function alignProposalExecution(client: DevRpcClient, proposalId: bigint, dayTime: number) {
  const [{ submittedAt }, afterSubmitDelay, afterScheduleDelay, chainTime] = await Promise.all([
    client.read(contracts.timelock, "getProposalDetails", [proposalId]),
    client.read(contracts.timelock, "getAfterSubmitDelay", []),
    client.read(contracts.timelock, "getAfterScheduleDelay", []),
    client.getChainTime(),
  ]);
  const earliestSchedule = Math.max(chainTime + 1, submittedAt + afterSubmitDelay + 1);
  const earliestExecution = earliestSchedule + afterScheduleDelay;
  const executionDayStart = earliestExecution - (earliestExecution % DAY_SECONDS);
  const execution =
    executionDayStart + dayTime < earliestExecution
      ? executionDayStart + DAY_SECONDS + dayTime
      : executionDayStart + dayTime;
  await client.setTime(execution - afterScheduleDelay);
}

const DEPLOYED_OMNIBUS_ADDRESS = "0x2a4b225315bD5bB044e9156c042E215c3d9b7111";

export default Omnibus.create({
  deployment: {
    omnibus: Omnibus.deployedContract(DEPLOYED_OMNIBUS_ADDRESS),
  },

  network: "hoodi",
  upgrade: true,

  voteId: 94,

  testVote: async ({ client, deployment, passOmnibus }) => {
    const proposalsCountBefore = await client.read(contracts.timelock, "getProposalsCount");

    const { voteEvents, voteId, submittedProposalIds } = await passOmnibus();

    voteEvents.item(ITEM_TITLE);

    assert.isTrue(await client.read(deployment.omnibus, "isValidVoteScript", [voteId]));

    assert.equal(await client.read(contracts.timelock, "getProposalsCount"), proposalsCountBefore + 1n);
    assert.deepEqual(submittedProposalIds, [proposalsCountBefore + 1n]);
    const [proposalId] = submittedProposalIds;
    const { executor } = await client.read(contracts.timelock, "getProposalDetails", [proposalId]);
    assert.equal(executor, ADMIN_EXECUTOR);
  },

  testProposal: async ({ client, passProposals, submittedProposalIds }) => {
    const {
      locator,
      locatorProxy,
      stakingRouter,
      circuitBreaker,
      oldConsolidationGateway,
      newConsolidationGateway,
      sanityChecker,
      oracleDaemonConfig,
      validatorsExitBusOracle,
      accountingOracle,
      csmFeeOracle,
      csm0x02FeeOracle,
      cmV2FeeOracle,
    } = contracts;
    const [proposalId] = submittedProposalIds;

    assert.notEqual(
      (await client.read(locatorProxy, "proxy__getImplementation")).toLowerCase(),
      NEW_LIDO_LOCATOR_IMPLEMENTATION.toLowerCase(),
    );
    assert.equal(await client.read(locator, "validatorExitDelayVerifier"), OLD_VALIDATOR_EXIT_DELAY_VERIFIER);
    assert.equal(await client.read(locator, "consolidationGateway"), OLD_CONSOLIDATION_GATEWAY);

    assert.isTrue(
      await client.read(stakingRouter, "hasRole", [
        REPORT_VALIDATOR_EXITING_STATUS_ROLE,
        OLD_VALIDATOR_EXIT_DELAY_VERIFIER,
      ]),
    );
    assert.isFalse(
      await client.read(stakingRouter, "hasRole", [
        REPORT_VALIDATOR_EXITING_STATUS_ROLE,
        NEW_VALIDATOR_EXIT_DELAY_VERIFIER,
      ]),
    );
    assert.equal(await client.read(stakingRouter, "getMaxTopUpPerBlockGwei"), OLD_MAX_TOP_UP_PER_BLOCK_GWEI);

    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, DEFAULT_ADMIN_ROLE, [AGENT]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, PAUSE_ROLE, [CIRCUIT_BREAKER, RESEAL_MANAGER]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, RESUME_ROLE, [RESEAL_MANAGER]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, ADD_CONSOLIDATION_REQUEST_ROLE, [CONSOLIDATION_BUS]);
    assert.equal(await getPauser(client, OLD_CONSOLIDATION_GATEWAY), CIRCUIT_BREAKER_COMMITTEE);
    assert.equal(await getPauser(client, NEW_CONSOLIDATION_GATEWAY), ZERO_ADDRESS);

    assert.equal(
      await client.read(contract(WithdrawalVault_ABI, NEW_WITHDRAWAL_VAULT_IMPLEMENTATION), "CONSOLIDATION_GATEWAY"),
      NEW_CONSOLIDATION_GATEWAY,
    );

    assert.equal(
      await client.read(contract(PredepositGuarantee_ABI, NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION), "DEPOSIT_DOMAIN"),
      await client.read(contracts.predepositGuarantee, "DEPOSIT_DOMAIN"),
    );

    const newValidatorExitDelayVerifier = contract(gloasAbi, NEW_VALIDATOR_EXIT_DELAY_VERIFIER);
    assert.equal(await client.read(newValidatorExitDelayVerifier, "CAPELLA_SLOT"), HOODI_CAPELLA_SLOT);
    assert.equal(
      await client.read(newValidatorExitDelayVerifier, "SLOTS_PER_HISTORICAL_ROOT"),
      SLOTS_PER_HISTORICAL_ROOT,
    );

    await checkModuleVerifierBeforeVote(client, {
      module: CSM,
      oldVerifier: OLD_CSM_VERIFIER,
      newVerifier: NEW_CSM_VERIFIER,
      committee: CSM_COMMITTEE,
    });
    await checkModuleVerifierBeforeVote(client, {
      module: CSM0X02,
      oldVerifier: OLD_CSM0X02_VERIFIER,
      newVerifier: NEW_CSM0X02_VERIFIER,
      committee: CSM_COMMITTEE,
    });
    await checkModuleVerifierBeforeVote(client, {
      module: CM_V2,
      oldVerifier: OLD_CM_V2_VERIFIER,
      newVerifier: NEW_CM_V2_VERIFIER,
      committee: CM_COMMITTEE,
    });

    assert.equal(await client.read(accountingOracle, "getConsensusVersion"), ACCOUNTING_ORACLE_CONSENSUS_VERSION - 1n);
    assert.equal(
      await client.read(validatorsExitBusOracle, "getConsensusVersion"),
      VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION - 1n,
    );
    assert.equal(await client.read(csmFeeOracle, "getConsensusVersion"), FEE_ORACLE_CONSENSUS_VERSION - 1n);
    assert.equal(await client.read(csm0x02FeeOracle, "getConsensusVersion"), FEE_ORACLE_CONSENSUS_VERSION - 1n);
    assert.equal(await client.read(cmV2FeeOracle, "getConsensusVersion"), FEE_ORACLE_CONSENSUS_VERSION - 1n);

    assert.notEqual(
      await client.read(validatorsExitBusOracle, "getMaxValidatorsPerReport"),
      VEBO_MAX_VALIDATORS_PER_REPORT,
    );
    await checkRoleMembers(client, VALIDATORS_EXIT_BUS_ORACLE, EXIT_REQUEST_LIMIT_MANAGER_ROLE, []);
    await rejects(
      client.read(oracleDaemonConfig, "get", [MAX_VALIDATOR_EXIT_REQUESTS_PER_REPORT_KEY]),
      (error: unknown) => isRevertedWith(error, VALUE_DOESNT_EXIST_REVERT),
    );

    assert.equal(await client.read(sanityChecker, "secondOpinionOracle"), SECOND_OPINION_ORACLE);

    const oldConsolidationLimitsBefore = (
      await client.read(oldConsolidationGateway, "getConsolidationRequestLimitFullInfo")
    ).slice(0, 3);
    assert.deepEqual(
      (await client.read(newConsolidationGateway, "getConsolidationRequestLimitFullInfo")).slice(0, 3),
      oldConsolidationLimitsBefore,
    );

    await client.withSnapshot(async () => {
      await alignProposalExecution(client, proposalId, EXECUTION_DAY_TIME_BEFORE_WINDOW);
      await rejects(passProposals(), (error: unknown) =>
        isDayTimeOutOfRangeRevert(error, EXECUTION_DAY_TIME_BEFORE_WINDOW),
      );
    });
    await client.withSnapshot(async () => {
      await alignProposalExecution(client, proposalId, EXECUTION_DAY_TIME_AFTER_WINDOW);
      await rejects(passProposals(), (error: unknown) =>
        isDayTimeOutOfRangeRevert(error, EXECUTION_DAY_TIME_AFTER_WINDOW),
      );
    });

    await alignProposalExecution(client, proposalId, EXECUTION_DAY_TIME_INSIDE_WINDOW);
    const [proposal] = (await passProposals()).proposalEvents;
    assert.equal(
      (await client.read(contracts.timelock, "getProposalDetails", [proposalId])).status,
      ProposalStatus.Executed,
    );

    proposal.call(0, [
      // 1.1
      ev.proxy.upgraded(contracts.locatorProxy, { implementation: NEW_LIDO_LOCATOR_IMPLEMENTATION }),
      // 1.2
      ev.proxy.upgraded(contracts.predepositGuaranteeProxy, {
        implementation: NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION,
      }),
      // 1.3
      ev.proxy.upgraded(contracts.topUpGatewayProxy, { implementation: NEW_TOP_UP_GATEWAY_IMPLEMENTATION }),
      // 1.4
      ev.proxy.upgraded(contracts.consolidationBusProxy, { implementation: NEW_CONSOLIDATION_BUS_IMPLEMENTATION }),
      // 1.5
      ev.proxy.upgraded(contracts.withdrawalVaultProxy, { implementation: NEW_WITHDRAWAL_VAULT_IMPLEMENTATION }),
      // 1.6
      ev.accessControl.roleRevoked(stakingRouter, {
        role: REPORT_VALIDATOR_EXITING_STATUS_ROLE,
        from: OLD_VALIDATOR_EXIT_DELAY_VERIFIER,
        sender: AGENT,
      }),
      // 1.7
      ev.accessControl.roleGranted(stakingRouter, {
        role: REPORT_VALIDATOR_EXITING_STATUS_ROLE,
        to: NEW_VALIDATOR_EXIT_DELAY_VERIFIER,
        sender: AGENT,
      }),
      // 1.8
      ev.stakingRouter.maxTopUpPerBlockGweiSet(stakingRouter, {
        maxTopUpPerBlockGwei: MAX_TOP_UP_PER_BLOCK_GWEI,
        setBy: AGENT,
      }),
      // 1.9
      ev.circuitBreaker.pauserSet(circuitBreaker, {
        pausable: OLD_CONSOLIDATION_GATEWAY,
        previousPauser: CIRCUIT_BREAKER_COMMITTEE,
        newPauser: ZERO_ADDRESS,
      }),
      // 1.10
      [
        ...ev.circuitBreaker.pauserSet(circuitBreaker, {
          pausable: NEW_CONSOLIDATION_GATEWAY,
          previousPauser: ZERO_ADDRESS,
          newPauser: CIRCUIT_BREAKER_COMMITTEE,
        }),
        ...ev.circuitBreaker.heartbeatUpdated(circuitBreaker, { pauser: CIRCUIT_BREAKER_COMMITTEE }),
      ],
      // 1.11
      ev.accessControl.roleRevoked(contracts.csm, { role: VERIFIER_ROLE, from: OLD_CSM_VERIFIER, sender: AGENT }),
      // 1.12
      ev.accessControl.roleRevoked(contracts.csm, {
        role: REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
        from: OLD_CSM_VERIFIER,
        sender: AGENT,
      }),
      // 1.13
      ev.circuitBreaker.pauserSet(circuitBreaker, {
        pausable: OLD_CSM_VERIFIER,
        previousPauser: CSM_COMMITTEE,
        newPauser: ZERO_ADDRESS,
      }),
      // 1.14
      ev.accessControl.roleGranted(contracts.csm, { role: VERIFIER_ROLE, to: NEW_CSM_VERIFIER, sender: AGENT }),
      // 1.15
      ev.accessControl.roleGranted(contracts.csm, {
        role: REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
        to: NEW_CSM_VERIFIER,
        sender: AGENT,
      }),
      // 1.16
      [
        ...ev.circuitBreaker.pauserSet(circuitBreaker, {
          pausable: NEW_CSM_VERIFIER,
          previousPauser: ZERO_ADDRESS,
          newPauser: CSM_COMMITTEE_SAFE,
        }),
        ...ev.circuitBreaker.heartbeatUpdated(circuitBreaker, { pauser: CSM_COMMITTEE_SAFE }),
      ],
      // 1.17
      ev.accessControl.roleRevoked(contracts.csm0x02, {
        role: VERIFIER_ROLE,
        from: OLD_CSM0X02_VERIFIER,
        sender: AGENT,
      }),
      // 1.18
      ev.accessControl.roleRevoked(contracts.csm0x02, {
        role: REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
        from: OLD_CSM0X02_VERIFIER,
        sender: AGENT,
      }),
      // 1.19
      ev.circuitBreaker.pauserSet(circuitBreaker, {
        pausable: OLD_CSM0X02_VERIFIER,
        previousPauser: CSM_COMMITTEE,
        newPauser: ZERO_ADDRESS,
      }),
      // 1.20
      ev.accessControl.roleGranted(contracts.csm0x02, { role: VERIFIER_ROLE, to: NEW_CSM0X02_VERIFIER, sender: AGENT }),
      // 1.21
      ev.accessControl.roleGranted(contracts.csm0x02, {
        role: REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
        to: NEW_CSM0X02_VERIFIER,
        sender: AGENT,
      }),
      // 1.22
      [
        ...ev.circuitBreaker.pauserSet(circuitBreaker, {
          pausable: NEW_CSM0X02_VERIFIER,
          previousPauser: ZERO_ADDRESS,
          newPauser: CSM_COMMITTEE_SAFE,
        }),
        ...ev.circuitBreaker.heartbeatUpdated(circuitBreaker, { pauser: CSM_COMMITTEE_SAFE }),
      ],
      // 1.23
      ev.accessControl.roleRevoked(contracts.cmV2, { role: VERIFIER_ROLE, from: OLD_CM_V2_VERIFIER, sender: AGENT }),
      // 1.24
      ev.accessControl.roleRevoked(contracts.cmV2, {
        role: REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
        from: OLD_CM_V2_VERIFIER,
        sender: AGENT,
      }),
      // 1.25
      ev.circuitBreaker.pauserSet(circuitBreaker, {
        pausable: OLD_CM_V2_VERIFIER,
        previousPauser: CM_COMMITTEE,
        newPauser: ZERO_ADDRESS,
      }),
      // 1.26
      ev.accessControl.roleGranted(contracts.cmV2, { role: VERIFIER_ROLE, to: NEW_CM_V2_VERIFIER, sender: AGENT }),
      // 1.27
      ev.accessControl.roleGranted(contracts.cmV2, {
        role: REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
        to: NEW_CM_V2_VERIFIER,
        sender: AGENT,
      }),
      // 1.28
      [
        ...ev.circuitBreaker.pauserSet(circuitBreaker, {
          pausable: NEW_CM_V2_VERIFIER,
          previousPauser: ZERO_ADDRESS,
          newPauser: CM_COMMITTEE,
        }),
        ...ev.circuitBreaker.heartbeatUpdated(circuitBreaker, { pauser: CM_COMMITTEE }),
      ],
      // 1.29
      ev.accessControl.roleGranted(validatorsExitBusOracle, {
        role: EXIT_REQUEST_LIMIT_MANAGER_ROLE,
        to: AGENT,
        sender: AGENT,
      }),
      // 1.30
      ev.validatorsExitBusOracle.maxValidatorsPerReportSet(validatorsExitBusOracle, {
        maxValidatorsPerReport: VEBO_MAX_VALIDATORS_PER_REPORT,
      }),
      // 1.31
      ev.accessControl.roleRevoked(validatorsExitBusOracle, {
        role: EXIT_REQUEST_LIMIT_MANAGER_ROLE,
        from: AGENT,
        sender: AGENT,
      }),
      // 1.32
      ev.accessControl.roleGranted(sanityChecker, { role: ALL_LIMITS_MANAGER_ROLE, to: AGENT, sender: AGENT }),
      // 1.33
      [
        ...ev.oracleReportSanityChecker.exitedEthAmountPerDayLimitSet(sanityChecker, {
          limit: EXITED_ETH_AMOUNT_PER_DAY_LIMIT,
        }),
        ...ev.oracleReportSanityChecker.consolidationEthAmountPerDayLimitSet(sanityChecker, {
          limit: CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT,
        }),
        ...ev.oracleReportSanityChecker.maxBalanceExitRequestedPerReportInEthSet(sanityChecker, {
          limit: MAX_BALANCE_EXIT_REQUESTED_PER_REPORT_IN_ETH,
        }),
      ],
      // 1.34
      ev.accessControl.roleRevoked(sanityChecker, { role: ALL_LIMITS_MANAGER_ROLE, from: AGENT, sender: AGENT }),
      // 1.35
      ev.accessControl.roleGranted(accountingOracle, {
        role: MANAGE_CONSENSUS_VERSION_ROLE,
        to: AGENT,
        sender: AGENT,
      }),
      // 1.36
      ev.baseOracle.consensusVersionSet(accountingOracle, {
        version: ACCOUNTING_ORACLE_CONSENSUS_VERSION,
        prevVersion: ACCOUNTING_ORACLE_CONSENSUS_VERSION - 1n,
      }),
      // 1.37
      ev.accessControl.roleRevoked(accountingOracle, {
        role: MANAGE_CONSENSUS_VERSION_ROLE,
        from: AGENT,
        sender: AGENT,
      }),
      // 1.38
      ev.accessControl.roleGranted(validatorsExitBusOracle, {
        role: MANAGE_CONSENSUS_VERSION_ROLE,
        to: AGENT,
        sender: AGENT,
      }),
      // 1.39
      ev.baseOracle.consensusVersionSet(validatorsExitBusOracle, {
        version: VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION,
        prevVersion: VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION - 1n,
      }),
      // 1.40
      ev.accessControl.roleRevoked(validatorsExitBusOracle, {
        role: MANAGE_CONSENSUS_VERSION_ROLE,
        from: AGENT,
        sender: AGENT,
      }),
      // 1.41
      ev.accessControl.roleGranted(csmFeeOracle, { role: MANAGE_CONSENSUS_VERSION_ROLE, to: AGENT, sender: AGENT }),
      // 1.42
      ev.baseOracle.consensusVersionSet(csmFeeOracle, {
        version: FEE_ORACLE_CONSENSUS_VERSION,
        prevVersion: FEE_ORACLE_CONSENSUS_VERSION - 1n,
      }),
      // 1.43
      ev.accessControl.roleRevoked(csmFeeOracle, { role: MANAGE_CONSENSUS_VERSION_ROLE, from: AGENT, sender: AGENT }),
      // 1.44
      ev.accessControl.roleGranted(csm0x02FeeOracle, {
        role: MANAGE_CONSENSUS_VERSION_ROLE,
        to: AGENT,
        sender: AGENT,
      }),
      // 1.45
      ev.baseOracle.consensusVersionSet(csm0x02FeeOracle, {
        version: FEE_ORACLE_CONSENSUS_VERSION,
        prevVersion: FEE_ORACLE_CONSENSUS_VERSION - 1n,
      }),
      // 1.46
      ev.accessControl.roleRevoked(csm0x02FeeOracle, {
        role: MANAGE_CONSENSUS_VERSION_ROLE,
        from: AGENT,
        sender: AGENT,
      }),
      // 1.47
      ev.accessControl.roleGranted(cmV2FeeOracle, { role: MANAGE_CONSENSUS_VERSION_ROLE, to: AGENT, sender: AGENT }),
      // 1.48
      ev.baseOracle.consensusVersionSet(cmV2FeeOracle, {
        version: FEE_ORACLE_CONSENSUS_VERSION,
        prevVersion: FEE_ORACLE_CONSENSUS_VERSION - 1n,
      }),
      // 1.49
      ev.accessControl.roleRevoked(cmV2FeeOracle, { role: MANAGE_CONSENSUS_VERSION_ROLE, from: AGENT, sender: AGENT }),
    ]);
    // 1.50
    proposal.call(
      1,
      ev.timeConstraints.timeWithinDayTimeChecked(contracts.timeConstraints, {
        startDayTime: TIME_WINDOW_FROM,
        endDayTime: TIME_WINDOW_TO,
      }),
    );

    // the new ConsolidationGateway keeps the limits of the old one, its consumed budget resets with the contract
    assert.deepEqual(
      (await client.read(newConsolidationGateway, "getConsolidationRequestLimitFullInfo")).slice(0, 3),
      oldConsolidationLimitsBefore,
    );
  },

  testFinalState: async ({ client, checks }) => {
    const {
      locator,
      locatorProxy,
      stakingRouter,
      oldConsolidationGateway,
      newConsolidationGateway,
      sanityChecker,
      oracleDaemonConfig,
      validatorsExitBusOracle,
      accountingOracle,
      csmFeeOracle,
      csm0x02FeeOracle,
      cmV2FeeOracle,
    } = contracts;
    const sameAddress = (actual: Address, expected: Address, message: string) =>
      assert.equal(actual.toLowerCase(), expected.toLowerCase(), message);

    sameAddress(
      await client.read(locatorProxy, "proxy__getImplementation"),
      NEW_LIDO_LOCATOR_IMPLEMENTATION,
      "LidoLocator implementation",
    );
    sameAddress(
      await client.read(contracts.predepositGuaranteeProxy, "proxy__getImplementation"),
      NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION,
      "PredepositGuarantee implementation",
    );
    sameAddress(
      await client.read(contracts.topUpGatewayProxy, "proxy__getImplementation"),
      NEW_TOP_UP_GATEWAY_IMPLEMENTATION,
      "TopUpGateway implementation",
    );
    sameAddress(
      await client.read(contracts.consolidationBusProxy, "proxy__getImplementation"),
      NEW_CONSOLIDATION_BUS_IMPLEMENTATION,
      "ConsolidationBus implementation",
    );
    sameAddress(
      await client.read(contracts.withdrawalVaultProxy, "implementation"),
      NEW_WITHDRAWAL_VAULT_IMPLEMENTATION,
      "WithdrawalVault implementation",
    );
    sameAddress(
      await client.read(locator, "validatorExitDelayVerifier"),
      NEW_VALIDATOR_EXIT_DELAY_VERIFIER,
      "Locator ValidatorExitDelayVerifier",
    );
    sameAddress(
      await client.read(locator, "consolidationGateway"),
      NEW_CONSOLIDATION_GATEWAY,
      "Locator ConsolidationGateway",
    );
    sameAddress(
      await client.read(contracts.consolidationBus, "getConsolidationGateway"),
      NEW_CONSOLIDATION_GATEWAY,
      "ConsolidationBus ConsolidationGateway",
    );
    sameAddress(
      await client.read(contracts.withdrawalVault, "CONSOLIDATION_GATEWAY"),
      NEW_CONSOLIDATION_GATEWAY,
      "WithdrawalVault ConsolidationGateway",
    );

    assert.deepEqual(
      (await client.read(newConsolidationGateway, "getConsolidationRequestLimitFullInfo")).slice(0, 3),
      (await client.read(oldConsolidationGateway, "getConsolidationRequestLimitFullInfo")).slice(0, 3),
    );

    for (const target of [
      NEW_VALIDATOR_EXIT_DELAY_VERIFIER,
      NEW_CONSOLIDATION_GATEWAY,
      NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION,
      NEW_TOP_UP_GATEWAY_IMPLEMENTATION,
      NEW_CSM_VERIFIER,
      NEW_CSM0X02_VERIFIER,
      NEW_CM_V2_VERIFIER,
    ] as const) {
      assert.equal(
        await client.read(contract(gloasAbi, target), "GLOAS_SLOT"),
        HOODI_GLOAS_SLOT,
        `GLOAS_SLOT of ${target}`,
      );
    }

    assert.isTrue(
      await client.read(stakingRouter, "hasRole", [
        REPORT_VALIDATOR_EXITING_STATUS_ROLE,
        NEW_VALIDATOR_EXIT_DELAY_VERIFIER,
      ]),
    );
    assert.isFalse(
      await client.read(stakingRouter, "hasRole", [
        REPORT_VALIDATOR_EXITING_STATUS_ROLE,
        OLD_VALIDATOR_EXIT_DELAY_VERIFIER,
      ]),
    );
    assert.equal(await client.read(stakingRouter, "getRoleMemberCount", [REPORT_VALIDATOR_EXITING_STATUS_ROLE]), 1n);
    assert.equal(await client.read(stakingRouter, "getMaxTopUpPerBlockGwei"), MAX_TOP_UP_PER_BLOCK_GWEI);

    assert.isTrue(await hasRole(client, NEW_CONSOLIDATION_GATEWAY, DEFAULT_ADMIN_ROLE, AGENT));
    assert.isTrue(await hasRole(client, NEW_CONSOLIDATION_GATEWAY, PAUSE_ROLE, CIRCUIT_BREAKER));
    assert.isTrue(await hasRole(client, NEW_CONSOLIDATION_GATEWAY, PAUSE_ROLE, RESEAL_MANAGER));
    assert.isTrue(await hasRole(client, NEW_CONSOLIDATION_GATEWAY, RESUME_ROLE, RESEAL_MANAGER));
    assert.isTrue(await hasRole(client, NEW_CONSOLIDATION_GATEWAY, ADD_CONSOLIDATION_REQUEST_ROLE, CONSOLIDATION_BUS));
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, DEFAULT_ADMIN_ROLE, [AGENT]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, PAUSE_ROLE, [CIRCUIT_BREAKER, RESEAL_MANAGER]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, RESUME_ROLE, [RESEAL_MANAGER]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, ADD_CONSOLIDATION_REQUEST_ROLE, [CONSOLIDATION_BUS]);
    assert.equal(await getPauser(client, NEW_CONSOLIDATION_GATEWAY), CIRCUIT_BREAKER_COMMITTEE);
    assert.equal(await getPauser(client, OLD_CONSOLIDATION_GATEWAY), ZERO_ADDRESS);

    await checkModuleVerifierAfterVote(client, {
      module: CSM,
      oldVerifier: OLD_CSM_VERIFIER,
      newVerifier: NEW_CSM_VERIFIER,
      committee: CSM_COMMITTEE_SAFE,
    });
    await checkModuleVerifierAfterVote(client, {
      module: CSM0X02,
      oldVerifier: OLD_CSM0X02_VERIFIER,
      newVerifier: NEW_CSM0X02_VERIFIER,
      committee: CSM_COMMITTEE_SAFE,
    });
    await checkModuleVerifierAfterVote(client, {
      module: CM_V2,
      oldVerifier: OLD_CM_V2_VERIFIER,
      newVerifier: NEW_CM_V2_VERIFIER,
      committee: CM_COMMITTEE,
    });

    assert.equal(await client.read(accountingOracle, "getConsensusVersion"), ACCOUNTING_ORACLE_CONSENSUS_VERSION);
    assert.equal(
      await client.read(validatorsExitBusOracle, "getConsensusVersion"),
      VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION,
    );
    assert.equal(await client.read(csmFeeOracle, "getConsensusVersion"), FEE_ORACLE_CONSENSUS_VERSION);
    assert.equal(await client.read(csm0x02FeeOracle, "getConsensusVersion"), FEE_ORACLE_CONSENSUS_VERSION);
    assert.equal(await client.read(cmV2FeeOracle, "getConsensusVersion"), FEE_ORACLE_CONSENSUS_VERSION);

    assert.equal(
      await client.read(validatorsExitBusOracle, "getMaxValidatorsPerReport"),
      VEBO_MAX_VALIDATORS_PER_REPORT,
    );
    await checkRoleMembers(client, VALIDATORS_EXIT_BUS_ORACLE, EXIT_REQUEST_LIMIT_MANAGER_ROLE, []);
    await rejects(
      client.read(oracleDaemonConfig, "get", [MAX_VALIDATOR_EXIT_REQUESTS_PER_REPORT_KEY]),
      (error: unknown) => isRevertedWith(error, VALUE_DOESNT_EXIST_REVERT),
    );

    assert.deepEqual(await client.read(sanityChecker, "getOracleReportLimits"), ORACLE_REPORT_LIMITS);
    assert.equal(await client.read(sanityChecker, "secondOpinionOracle"), SECOND_OPINION_ORACLE);

    await checks.accessControl.checkOzRoleNotGranted({
      contracts: { accessControl: contract(AccessControl_ABI, ACCOUNTING_ORACLE) },
      role: MANAGE_CONSENSUS_VERSION_ROLE,
      account: AGENT,
    });
    await checks.accessControl.checkOzRoleNotGranted({
      contracts: { accessControl: contract(AccessControl_ABI, VALIDATORS_EXIT_BUS_ORACLE) },
      role: MANAGE_CONSENSUS_VERSION_ROLE,
      account: AGENT,
    });
    await checks.accessControl.checkOzRoleNotGranted({
      contracts: { accessControl: contract(AccessControl_ABI, CSM_FEE_ORACLE) },
      role: MANAGE_CONSENSUS_VERSION_ROLE,
      account: AGENT,
    });
    await checks.accessControl.checkOzRoleNotGranted({
      contracts: { accessControl: contract(AccessControl_ABI, CSM0X02_FEE_ORACLE) },
      role: MANAGE_CONSENSUS_VERSION_ROLE,
      account: AGENT,
    });
    await checks.accessControl.checkOzRoleNotGranted({
      contracts: { accessControl: contract(AccessControl_ABI, CM_V2_FEE_ORACLE) },
      role: MANAGE_CONSENSUS_VERSION_ROLE,
      account: AGENT,
    });
    await checks.accessControl.checkOzRoleNotGranted({
      contracts: { accessControl: contract(AccessControl_ABI, VALIDATORS_EXIT_BUS_ORACLE) },
      role: EXIT_REQUEST_LIMIT_MANAGER_ROLE,
      account: AGENT,
    });
    await checks.accessControl.checkOzRoleNotGranted({
      contracts: { accessControl: contract(AccessControl_ABI, ORACLE_REPORT_SANITY_CHECKER) },
      role: ALL_LIMITS_MANAGER_ROLE,
      account: AGENT,
    });

    await checkCommitteePausesOnlyNewPausable(client, {
      name: "ConsolidationGateway",
      oldPausable: OLD_CONSOLIDATION_GATEWAY,
      newPausable: NEW_CONSOLIDATION_GATEWAY,
      committee: CIRCUIT_BREAKER_COMMITTEE,
    });
    await checkCommitteePausesOnlyNewPausable(client, {
      name: "CSM Verifier",
      oldPausable: OLD_CSM_VERIFIER,
      newPausable: NEW_CSM_VERIFIER,
      committee: CSM_COMMITTEE_SAFE,
    });
    await checkCommitteePausesOnlyNewPausable(client, {
      name: "CSM 0x02 Verifier",
      oldPausable: OLD_CSM0X02_VERIFIER,
      newPausable: NEW_CSM0X02_VERIFIER,
      committee: CSM_COMMITTEE_SAFE,
    });
    await checkCommitteePausesOnlyNewPausable(client, {
      name: "CM v2 Verifier",
      oldPausable: OLD_CM_V2_VERIFIER,
      newPausable: NEW_CM_V2_VERIFIER,
      committee: CM_COMMITTEE,
    });
  },
});
