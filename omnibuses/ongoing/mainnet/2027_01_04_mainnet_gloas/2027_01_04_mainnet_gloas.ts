import { assert } from "chai";
import { rejects } from "node:assert/strict";
import {
  Address,
  concat,
  encodeAbiParameters,
  encodeErrorResult,
  encodePacked,
  Hex,
  keccak256,
  maxUint256,
  parseAbi,
  parseAbiParameters,
  toFunctionSelector,
  toHex,
} from "viem";

import { AccessControl_ABI } from "@/abi/AccessControl.abi";
import { AccessControlEnumerable_ABI } from "@/abi/AccessControlEnumerable.abi";
import { AccountingOracle_ABI } from "@/abi/AccountingOracle.abi";
import { ACL_ABI } from "@/abi/ACL.abi";
import { CircuitBreaker_ABI } from "@/abi/CircuitBreaker.abi";
import { ConsolidationBus_ABI } from "@/abi/ConsolidationBus.abi";
import { ConsolidationGateway_ABI } from "@/abi/ConsolidationGateway.abi";
import { ConsolidationGatewayGloas_ABI } from "@/abi/ConsolidationGatewayGloas.abi";
import { CSFeeOracle_ABI } from "@/abi/CSFeeOracle.abi";
import { CSModule_ABI } from "@/abi/CSModule.abi";
import { CSVerifier_ABI } from "@/abi/CSVerifier.abi";
import { EasyTrack_ABI } from "@/abi/EasyTrack.abi";
import { EmergencyProtectedTimelock_ABI } from "@/abi/EmergencyProtectedTimelock.abi";
import { IPausable_ABI } from "@/abi/IPausable.abi";
import { Lido_ABI } from "@/abi/Lido.abi";
import { LidoLocator_ABI } from "@/abi/LidoLocator.abi";
import { MEVBoostRelayAllowedList_ABI } from "@/abi/MEVBoostRelayAllowedList.abi";
import { OperatorGrid_ABI } from "@/abi/OperatorGrid.abi";
import { OracleDaemonConfig_ABI } from "@/abi/OracleDaemonConfig.abi";
import { OracleReportSanityChecker_ABI } from "@/abi/OracleReportSanityChecker.abi";
import { OssifiableProxy_ABI } from "@/abi/OssifiableProxy.abi";
import { PredepositGuarantee_ABI } from "@/abi/PredepositGuarantee.abi";
import { StakingRouter_ABI } from "@/abi/StakingRouter.abi";
import { TimeConstraints_ABI } from "@/abi/TimeConstraints.abi";
import { ValidatorsExitBusOracle_ABI } from "@/abi/ValidatorsExitBusOracle.abi";
import { VaultHub_ABI } from "@/abi/VaultHub.abi";
import { WithdrawalsManagerProxy_ABI } from "@/abi/WithdrawalsManagerProxy.abi";
import { WithdrawalVault_ABI } from "@/abi/WithdrawalVault.abi";
import { contract, Contract } from "@/src/contracts";
import { DevRpcClient } from "@/src/network";
import { expectedEvents as ev, Omnibus } from "@/src/omnibuses";
import { ProposalStatus } from "@/src/omnibuses/dual-governance";
import { customError, isRevertedWith, solidityError } from "@/test/protocol/helpers/reverts";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

const AGENT = "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c";
const EMERGENCY_PROTECTED_TIMELOCK = "0xCE0425301C85c5Ea2A0873A2dEe44d78E02D2316";
const ADMIN_EXECUTOR = "0x23E0B465633FF5178808F4A75186E2F2F9537021";
const TIME_CONSTRAINTS = "0x2a30F5aC03187674553024296bed35Aa49749DDa";

const NEW_LIDO_LOCATOR_IMPLEMENTATION = "0x9bDF9DaDcB30F603a7AAbc9Da94B00E1274c69D1";
const NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION = "0x8F35bE9658D4c1cfa3DcA3FE5A1A4531E82d2bb7";
const NEW_TOP_UP_GATEWAY_IMPLEMENTATION = "0xD306d1139ADd7f695C78472b9a6cefd9C09E6840";
const NEW_CONSOLIDATION_BUS_IMPLEMENTATION = "0xC614398F65F5e6cB6f2751DEf9070Fc3fda2227F";
const NEW_WITHDRAWAL_VAULT_IMPLEMENTATION = "0x0FdaA49fa1EE9718B37f0573BA37c90B0b2bEE2f";
const NEW_VALIDATOR_EXIT_DELAY_VERIFIER = "0xAd928b8753B35357907C092f21d27aCC0709045E";
const NEW_CONSOLIDATION_GATEWAY = "0xD6f4F8877d5166f8E41213D9Bc4fA9de45e3c5ba";
const NEW_CSM_VERIFIER = "0x8F54FaEEc3801c20Dc04ab8380E9dfd01f68c96F";
const NEW_CSM0X02_VERIFIER = "0x2C76710BF900286623e4FcA9eAE6cA585Bd4CF54";
const NEW_CM_V2_VERIFIER = "0x3eBBbab64306dea773d430A2934edeb1B353b203";

const PQ_REQUEST_GATEWAY = "0x27e10d20847755C5e36f3f61bA49eb60614091E1";
const CSM_PQ_REGISTRATION_ADAPTER = "0xa1694871bD8A3CbA418f49BB87E3036612d25790";
const CSM0X02_PQ_REGISTRATION_ADAPTER = "0x9487e67f33F72B153A8b0093D85C0B34b04d4804";
const CM_V2_PQ_REGISTRATION_ADAPTER = "0xdDECFD30E40D44Eceb2F12049a0d9B724B541F0A";
const CM_V2_PQ_CONSOLIDATION_ADAPTER = "0x9440c96AB3336E1eFff876E91a875065501C2F40";

const LIDO_LOCATOR = "0xC1d0b3DE6792Bf6b4b37EccdcC24e45978Cfd2Eb";
const STAKING_ROUTER = "0xFdDf38947aFB03C621C71b06C9C70bce73f12999";
const WITHDRAWAL_VAULT = "0xB9D7934878B5FB9610B3fE8A5e441e8fad7E293f";
const ACCOUNTING_ORACLE = "0x852deD011285fe67063a08005c71a85690503Cee";
const VALIDATORS_EXIT_BUS_ORACLE = "0x0De4Ea0184c2ad0BacA7183356Aea5B8d5Bf5c6e";
const CIRCUIT_BREAKER = "0x6019CB557978296BA3C08a7B73225C0975DFB2F7";
const CIRCUIT_BREAKER_COMMITTEE = "0x8772E3a2D86B9347A2688f9bc1808A6d8917760C";
const RESEAL_MANAGER = "0x7914b5a1539b97Bd0bbd155757F25FD79A522d24";
const PREDEPOSIT_GUARANTEE = "0xF4bF42c6D6A0E38825785048124DBAD6c9eaaac3";
const TOP_UP_GATEWAY = "0x3FC2C71579D80790Aaa3fc7Be8B66ac39dC57374";
const CONSOLIDATION_BUS = "0xd907CE33B4Be423823d1CFFe80BD147E8b8554C8";
const CONSOLIDATION_MIGRATOR = "0x9Dc70b5A4f4F5E4AF9058C983D560564F031f1D7";
const OLD_VALIDATOR_EXIT_DELAY_VERIFIER = "0xbDb567672c867DB533119C2dcD4FB9d8b44EC82f";
const OLD_CONSOLIDATION_GATEWAY = "0x17be979344f2c2cC806229a532D92f8742C10462";
const ORACLE_REPORT_SANITY_CHECKER = "0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9";
const ORACLE_DAEMON_CONFIG = "0xbf05A929c3D7885a6aeAd833a992dA6E5ac23b09";

const CSM = "0xdA7dE2ECdDfccC6c3AF10108Db212ACBBf9EA83F";
const CSM_FEE_ORACLE = "0x4D4074628678Bd302921c20573EEa1ed38DdF7FB";
const CSM_COMMITTEE = "0xC52fC3081123073078698F1EAc2f1Dc7Bd71880f";
const OLD_CSM_VERIFIER = "0xfce7aB839e55de77730716D05b3553e45ab3A5Ba";

const CSM0X02 = "0x792Cd25e4aE3578375031FB55e048E163A804F7B";
const CSM0X02_FEE_ORACLE = "0x0fB5EC09Cc975d8E1aF43063e51882798814f311";
const OLD_CSM0X02_VERIFIER = "0x69b4C32a43565e768794D41b4A265F86dE61b861";

const CM_V2 = "0xDa5F930cE326EB5205085D66c72A4E79d60cB8C1";
const CM_V2_FEE_ORACLE = "0x8EeFCdbD984c30E472BcbF545783D051CB5114e5";
const OLD_CM_V2_VERIFIER = "0x8c9C8c8C91D6de09D256264B33E7C54794feb033";
const CM_COMMITTEE = "0x2570e0b22AD904501dfB0d49575991ACB801dD91";

const EASY_TRACK = "0xF0211b7660680B49De1A7E9f25C65660F0a13Fea";
const ADD_MEV_BOOST_RELAYS_FACTORY = "0x00A3D6260f70b1660c8646Ef25D0820EFFd7bE60";
const REMOVE_MEV_BOOST_RELAYS_FACTORY = "0x9721c0f77E3Ea40eD592B9DCf3032DaF269c0306";
const EDIT_MEV_BOOST_RELAY_FACTORY = "0x6b7863f2c7dEE99D3b744fDAEDbEB1aeCC025535";
const RELAY_ALLOWED_LIST = "0xF95f069F9AD107938F6ba802a3da87892298610E";
const EASY_TRACK_EVM_SCRIPT_EXECUTOR = "0xFE5986E06210aC1eCC1aDCafc0cc7f8D63B3F977";
const RELAY_MAINTENANCE_COMMITTEE = "0x98be4a407Bff0c125e25fBE9Eb1165504349c37d";

const ACL = "0x9895F0F17cc1d1891b6f18ee0b483B6f221b37Bb";
const LIDO = "0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84";
const VAULT_HUB = "0x1d201BE093d847f6446530Efb0E8Fb426d176709";
const OPERATOR_GRID = "0xC69685E89Cefc327b43B7234AC646451B27c544d";
const STVAULTS_COMMITTEE = "0x18A1065c81b0Cc356F1b1C843ddd5E14e4AefffF";
const VAULTS_ADAPTER = "0x28F9Ac198C4E0FA6A9Ad2c2f97CB38F1A3120f27";
const SET_LIABILITY_SHARES_TARGET_FACTORY = "0x647DeE7bF33e44829e6430F7A08F63b3319694f0";
const VAULT_FACTORY = "0x02Ca7772FF14a9F6c1a08aF385aA96bb1b34175A";
const NOT_CONNECTED_VAULT = "0x000000000000000000000000000000000000dEaD";

const SET_LIABILITY_SHARES_TARGET_PERMISSION = encodePacked(
  ["address", "bytes4"],
  [VAULTS_ADAPTER, toFunctionSelector("setLiabilitySharesTarget(address,uint256)")],
);

const NEW_RELAY_URI = "https://relay.example.com";
const RELAY_OPERATOR = "Example operator";
const RELAY_DESCRIPTION = "Example relay";
const RELAY_NOT_OWNER_OR_MANAGER_REVERT = solidityError("msg.sender not owner or manager");
const FACTORY_NOT_FOUND_REVERT = solidityError("EVM_SCRIPT_FACTORY_NOT_FOUND");

const DEFAULT_ADMIN_ROLE = "0x0000000000000000000000000000000000000000000000000000000000000000";
const PAUSE_ROLE = keccak256(toHex("PAUSE_ROLE"));
const PREDEPOSIT_GUARANTEE_PAUSE_ROLE = keccak256(toHex("PausableUntilWithRoles.PauseRole"));
const RESUME_ROLE = keccak256(toHex("RESUME_ROLE"));
const ADD_CONSOLIDATION_REQUEST_ROLE = keccak256(toHex("ADD_CONSOLIDATION_REQUEST_ROLE"));
const REPORT_VALIDATOR_EXITING_STATUS_ROLE = keccak256(toHex("REPORT_VALIDATOR_EXITING_STATUS_ROLE"));
const VERIFIER_ROLE = keccak256(toHex("VERIFIER_ROLE"));
const REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE = keccak256(toHex("REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE"));
const MANAGE_CONSENSUS_VERSION_ROLE = keccak256(toHex("MANAGE_CONSENSUS_VERSION_ROLE"));
const EXIT_REQUEST_LIMIT_MANAGER_ROLE = keccak256(toHex("EXIT_REQUEST_LIMIT_MANAGER_ROLE"));
const ALL_LIMITS_MANAGER_ROLE = keccak256(toHex("ALL_LIMITS_MANAGER_ROLE"));
const ALLOW_PAIR_ROLE = keccak256(toHex("ALLOW_PAIR_ROLE"));
const CONSOLIDATION_LIMIT_MANAGER_ROLE = keccak256(toHex("CONSOLIDATION_LIMIT_MANAGER_ROLE"));
const MANAGE_TOP_UP_QUEUE_ROLE = keccak256(toHex("MANAGE_TOP_UP_QUEUE_ROLE"));
const CREATE_NODE_OPERATOR_ROLE = keccak256(toHex("CREATE_NODE_OPERATOR_ROLE"));

const REDEMPTION_MASTER_ROLE = keccak256(toHex("vaults.VaultHub.RedemptionMasterRole"));
const VAULT_MASTER_ROLE = keccak256(toHex("vaults.VaultHub.VaultMasterRole"));
const STAKING_CONTROL_ROLE = keccak256(toHex("STAKING_CONTROL_ROLE"));
const REGISTRY_ROLE = keccak256(toHex("vaults.OperatorsGrid.Registry"));

const ACCOUNTING_ORACLE_CONSENSUS_VERSION = 7n;
const VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION = 6n;
const FEE_ORACLE_CONSENSUS_VERSION = 5n;

// The vote must leave this OracleDaemonConfig key unset: the limit is set on ValidatorsExitBusOracle instead
const MAX_VALIDATOR_EXIT_REQUESTS_PER_REPORT_KEY = "MAX_VALIDATOR_EXIT_REQUESTS_PER_REPORT";
const VEBO_MAX_VALIDATORS_PER_REPORT = 500n;
const EXIT_REQUESTS_AT_LIMIT = 500;
const EXIT_REQUESTS_OVER_LIMIT = 501;
const EXIT_REQUESTS_DATA_FORMAT = 1n;
const EXIT_REQUESTS_MODULE_ID = 1;
const TOO_MANY_EXIT_REQUESTS_REVERT = encodeErrorResult({
  abi: ValidatorsExitBusOracle_ABI,
  errorName: "TooManyExitRequestsInReport",
  args: [BigInt(EXIT_REQUESTS_OVER_LIMIT), BigInt(EXIT_REQUESTS_AT_LIMIT)],
});

const CONSOLIDATION_MAX_REQUESTS_LIMIT = 2_900n;
const CONSOLIDATION_REQUESTS_PER_FRAME = 2n;
const CONSOLIDATION_FRAME_DURATION_IN_SEC = 30n;

const PAUSE_INFINITELY = maxUint256;
const PREVIOUS_CSM0X02_TOP_UP_QUEUE_LIMIT = 32n;
const CSM0X02_TOP_UP_QUEUE_LIMIT = 255n;

const MAX_EXTERNAL_RATIO_BP = 0n;
const DEFAULT_TIER_ID = 0n;
const DEFAULT_TIER_SHARE_LIMIT = 79_228_162_514_264_337_593_543_950_335n; // type(uint96).max
// The vote repeats these values of the default tier: only the share limit changes
const DEFAULT_TIER_UNCHANGED_PARAMS = {
  reserveRatioBP: 5_000,
  forcedRebalanceThresholdBP: 4_975,
  infraFeeBP: 100,
  liquidityFeeBP: 650,
  reservationFeeBP: 0,
};
const PREDEPOSIT_AMOUNT = 10n ** 18n;
const VAULT_CONNECT_DEPOSIT = 10n ** 18n;
const EXTERNAL_BALANCE_LIMIT_REVERT = solidityError("EXTERNAL_BALANCE_LIMIT_EXCEEDED");

const WITHDRAWAL_VAULT_VERSION = 4n;
// Lengths of the PQ material and of the proof of possession in a registration request
const PQ_DATA_LENGTH = 80;
const PQ_SIGNATURE_LENGTH = 2264;
const EXAMPLE_PQ_REGISTRATION_REQUEST = "0x000000000000000000000000000000000000dEaD";

const MAINNET_GLOAS_SLOT = 16_179_200n;
const MAINNET_CAPELLA_SLOT = 6_209_536n;
const MAINNET_ELECTRA_SLOT = 11_649_024n;
const SLOTS_PER_HISTORICAL_ROOT = 8192n;

const TIME_WINDOW_FROM = 14 * 3600;
const TIME_WINDOW_TO = 23 * 3600;
const EXECUTION_DEADLINE = 1_800_399_600; // 2027-01-19 23:00:00 UTC
const EXECUTION_DAY_TIME_INSIDE_WINDOW = 18 * 3600 + 30 * 60;
const EXECUTION_DAY_TIME_BEFORE_WINDOW = 13 * 3600 + 30 * 60;
const EXECUTION_DAY_TIME_AFTER_WINDOW = 23 * 3600 + 30 * 60;
const EXECUTION_DAY_TIME_MAX_DRIFT = 60;
const DAY_SECONDS = 86_400;

const SENDER_NOT_PAUSER_REVERT = encodeErrorResult({ abi: CircuitBreaker_ABI, errorName: "SenderNotPauser" });
const PQ_REGISTRATION_REQUEST_NOT_SET_REVERT = encodeErrorResult({
  abi: WithdrawalVault_ABI,
  errorName: "PQRegistrationRequestNotSet",
});
const NOT_PQ_REGISTRATION_REQUEST_SETTER_REVERT = encodeErrorResult({
  abi: WithdrawalVault_ABI,
  errorName: "NotPQRegistrationRequestSetter",
});
const MODULE_PAUSED_REVERT = encodeErrorResult({ abi: CSModule_ABI, errorName: "ResumedExpected" });
const TOP_UP_QUEUE_FULL_REVERT = encodeErrorResult({ abi: CSModule_ABI, errorName: "TopUpQueueIsFull" });
const DEBT_RECALL_NOT_ALLOWED_REVERT = customError("AccessControlUnauthorizedAccount(address,bytes32)", [
  VAULTS_ADAPTER,
  REDEMPTION_MASTER_ROLE,
]);
const EXECUTION_DEADLINE_PASSED_REVERT = encodeErrorResult({
  abi: TimeConstraints_ABI,
  errorName: "TimestampPassed",
  args: [EXECUTION_DEADLINE],
});
const PREDEPOSIT_GUARANTEE_PAUSED_REVERT = encodeErrorResult({
  abi: PredepositGuarantee_ABI,
  errorName: "ResumedExpected",
});
const COMMITTEE_CANNOT_ALLOW_PAIR_REVERT = customError("AccessControlUnauthorizedAccount(address,bytes32)", [
  CM_COMMITTEE,
  ALLOW_PAIR_ROLE,
]);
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
  requestTimestampMargin: 7_680n,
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
  "function FIRST_SUPPORTED_SLOT() view returns (uint64)",
  "function SLOTS_PER_EPOCH() view returns (uint64)",
  "function WITHDRAWAL_ADDRESS() view returns (address)",
  "function MIN_WITHDRAWAL_RATIO() view returns (uint256)",
  "function LOCATOR() view returns (address)",
  "function GENESIS_TIME() view returns (uint64)",
  "function SECONDS_PER_SLOT() view returns (uint32)",
  "function SHARD_COMMITTEE_PERIOD_IN_SECONDS() view returns (uint32)",
]);

const consolidationMigratorAbi = parseAbi([
  "function allowPair(uint256 sourceOperatorId, uint256 targetOperatorId, address submitter)",
]);

const pqAdapterAbi = parseAbi([
  "function registerPQMaterial(uint256 nodeOperatorId, (uint256 keyIndex, bytes pqData, bytes signature)[] registrations)",
  "function registerPQConsolidations((uint256 sourceNodeOperatorId, uint256 sourceKeyIndex, uint256 targetNodeOperatorId, uint256 targetKeyIndex)[] pqConsolidations)",
]);
const nodeOperatorsAbi = parseAbi([
  "function getNodeOperatorOwner(uint256 nodeOperatorId) view returns (address)",
  "function getNodeOperatorSummary(uint256 nodeOperatorId) view returns (uint256 targetLimitMode, uint256 targetValidatorsCount, uint256 stuckValidatorsCount, uint256 refundedValidatorsCount, uint256 stuckPenaltyEndTimestamp, uint256 totalExitedValidators, uint256 totalDepositedValidators, uint256 depositableValidatorsCount)",
]);

const vaultFactoryAbi = parseAbi([
  "function createVaultWithDashboard(address defaultAdmin, address nodeOperator, address nodeOperatorManager, uint256 nodeOperatorFeeBP, uint256 confirmExpiry, (address account, bytes32 role)[] roleAssignments) payable returns (address vault, address dashboard)",
]);

const ITEM_TITLE =
  "Submit a Dual Governance proposal to upgrade protocol to ensure Ethereum's Glamsterdam compatibility (LIP-43), enable PQ Registration (LIP-46), retire on-chain MEV Boost Relay Allowed List, accelerate CMv1 to CMv2 consolidations, indefinitely pause both CSMs, increase CSM 0x02 top-up queue limit, and wind down stVaults";

const contracts = {
  acl: contract(ACL_ABI, ACL, "ACL"),
  lido: contract(Lido_ABI, LIDO, "Lido"),
  vaultHub: contract(VaultHub_ABI, VAULT_HUB, "VaultHub"),
  operatorGrid: contract(OperatorGrid_ABI, OPERATOR_GRID, "OperatorGrid"),
  easyTrack: contract(EasyTrack_ABI, EASY_TRACK, "EasyTrack"),
  relayAllowedList: contract(MEVBoostRelayAllowedList_ABI, RELAY_ALLOWED_LIST, "MEVBoostRelayAllowedList"),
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
  // PredepositGuarantee emits the same Paused event as CSM, so the CSM event helper takes this handle
  predepositGuaranteePausable: contract(CSModule_ABI, PREDEPOSIT_GUARANTEE, "PredepositGuarantee"),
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
  consolidationMigrator: contract(AccessControl_ABI, CONSOLIDATION_MIGRATOR, "ConsolidationMigrator"),
  csm: contract(CSModule_ABI, CSM, "CSM"),
  csm0x02: contract(CSModule_ABI, CSM0X02, "CSM0x02"),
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
  return sorted(members) as Address[];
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
  assert.isFalse(await isPaused(client, oldVerifier), `Old verifier ${oldVerifier} is paused`);
  assert.equal(
    await client.read(contract(gloasAbi, newVerifier), "FIRST_SUPPORTED_SLOT"),
    MAINNET_ELECTRA_SLOT,
    `FIRST_SUPPORTED_SLOT of ${newVerifier}`,
  );
  for (const getter of [
    "CAPELLA_SLOT",
    "SLOTS_PER_EPOCH",
    "SLOTS_PER_HISTORICAL_ROOT",
    "WITHDRAWAL_ADDRESS",
  ] as const) {
    assert.equal(
      await client.read(contract(gloasAbi, newVerifier), getter),
      await client.read(contract(gloasAbi, oldVerifier), getter),
      `${getter} of ${newVerifier}`,
    );
  }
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
  await checkRoleMembers(client, newVerifier, DEFAULT_ADMIN_ROLE, [AGENT]);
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

async function simulateCreateNodeOperator(client: DevRpcClient, module: Contract<typeof CSModule_ABI>) {
  const [gate] = await readRoleMembers(client, module.address, CREATE_NODE_OPERATOR_ROLE);
  return client.simulate(
    module,
    "createNodeOperator",
    [
      CSM_COMMITTEE,
      { managerAddress: ZERO_ADDRESS, rewardAddress: ZERO_ADDRESS, extendedManagerPermissions: false },
      ZERO_ADDRESS,
    ],
    { from: gate },
  );
}

// Deposits one key more than the top-up queue can hold with the previous limit
async function simulateDepositOverPreviousQueueLimit(client: DevRpcClient) {
  const [, , queueLength] = await client.read(contracts.csm0x02, "getTopUpQueue");
  return client.simulate(
    contracts.csm0x02,
    "obtainDepositData",
    [PREVIOUS_CSM0X02_TOP_UP_QUEUE_LIMIT - queueLength + 1n, "0x"],
    { from: STAKING_ROUTER },
  );
}

async function simulateCommitteeAllowPair(client: DevRpcClient) {
  return client.simulate(
    contract(consolidationMigratorAbi, CONSOLIDATION_MIGRATOR),
    "allowPair",
    [1n, 1n, CM_COMMITTEE],
    { from: CM_COMMITTEE },
  );
}

// Every request passes the adapter, the gateway and WithdrawalVault, and stops at the registration contract that is not set yet
async function checkPQRequestsReachVaultAndRevert(client: DevRpcClient) {
  const pqData = toHex(1, { size: PQ_DATA_LENGTH });
  const signature = toHex(1, { size: PQ_SIGNATURE_LENGTH });
  const nodeOperatorId = 0n;
  for (const [module, adapter] of [
    [CSM, CSM_PQ_REGISTRATION_ADAPTER],
    [CSM0X02, CSM0X02_PQ_REGISTRATION_ADAPTER],
    [CM_V2, CM_V2_PQ_REGISTRATION_ADAPTER],
  ] as const) {
    const nodeOperators = contract(nodeOperatorsAbi, module);
    const totalDepositedValidators = (await client.read(nodeOperators, "getNodeOperatorSummary", [nodeOperatorId]))[6];
    assert.isTrue(totalDepositedValidators > 1n, `Node operator ${nodeOperatorId} of ${module} has no deposited keys`);
    const owner = await client.read(nodeOperators, "getNodeOperatorOwner", [nodeOperatorId]);
    await rejects(
      client.simulate(
        contract(pqAdapterAbi, adapter),
        "registerPQMaterial",
        [nodeOperatorId, [{ keyIndex: 0n, pqData, signature }]],
        { from: owner },
      ),
      (error: unknown) => isRevertedWith(error, PQ_REGISTRATION_REQUEST_NOT_SET_REVERT),
      `registerPQMaterial of ${adapter}`,
    );
  }
  await rejects(
    client.simulate(
      contract(pqAdapterAbi, CM_V2_PQ_CONSOLIDATION_ADAPTER),
      "registerPQConsolidations",
      [
        [
          {
            sourceNodeOperatorId: nodeOperatorId,
            sourceKeyIndex: 0n,
            targetNodeOperatorId: nodeOperatorId,
            targetKeyIndex: 1n,
          },
        ],
      ],
      { from: CM_COMMITTEE },
    ),
    (error: unknown) => isRevertedWith(error, PQ_REGISTRATION_REQUEST_NOT_SET_REVERT),
    `registerPQConsolidations of ${CM_V2_PQ_CONSOLIDATION_ADAPTER}`,
  );
}

async function readConsolidationRequestLimit(
  client: DevRpcClient,
  gateway: typeof contracts.oldConsolidationGateway | typeof contracts.newConsolidationGateway,
) {
  const [maxConsolidationRequestsLimit, consolidationsPerFrame, frameDurationInSec] = await client.read(
    gateway,
    "getConsolidationRequestLimitFullInfo",
  );
  return { maxConsolidationRequestsLimit, consolidationsPerFrame, frameDurationInSec };
}

async function readDefaultTier(client: DevRpcClient) {
  const { shareLimit, reserveRatioBP, forcedRebalanceThresholdBP, infraFeeBP, liquidityFeeBP, reservationFeeBP } =
    await client.read(contracts.operatorGrid, "tier", [DEFAULT_TIER_ID]);
  return {
    shareLimit,
    unchangedParams: { reserveRatioBP, forcedRebalanceThresholdBP, infraFeeBP, liquidityFeeBP, reservationFeeBP },
  };
}

// VaultHub checks the role first and the vault next, so the error tells whether the caller passes the role check
async function checkVaultHubCallsRevertWith(client: DevRpcClient, expected: (account: Address, role: Hex) => Hex) {
  await rejects(
    client.simulate(contracts.vaultHub, "setLiabilitySharesTarget", [NOT_CONNECTED_VAULT, 0n], {
      from: VAULTS_ADAPTER,
    }),
    (error: unknown) => isRevertedWith(error, expected(VAULTS_ADAPTER, REDEMPTION_MASTER_ROLE)),
    "setLiabilitySharesTarget from VaultsAdapter",
  );
  await rejects(
    client.simulate(contracts.vaultHub, "disconnect", [NOT_CONNECTED_VAULT], { from: STVAULTS_COMMITTEE }),
    (error: unknown) => isRevertedWith(error, expected(STVAULTS_COMMITTEE, VAULT_MASTER_ROLE)),
    "disconnect from the stVaults Committee",
  );
}

async function simulateRecallDebtMotion(client: DevRpcClient) {
  return client.simulate(
    contracts.easyTrack,
    "createMotion",
    [
      SET_LIABILITY_SHARES_TARGET_FACTORY,
      encodeAbiParameters(parseAbiParameters("address[], uint256[]"), [[NOT_CONNECTED_VAULT], [0n]]),
    ],
    { from: STVAULTS_COMMITTEE },
  );
}

async function findVaultWithDebt(client: DevRpcClient) {
  const vaultsCount = await client.read(contracts.vaultHub, "vaultsCount");
  for (let index = 1n; index <= vaultsCount; index++) {
    const vault = await client.read(contracts.vaultHub, "vaultByIndex", [index]);
    const { liabilityShares } = await client.read(contracts.vaultHub, "vaultRecord", [vault]);
    if (liabilityShares > 0n && !(await client.read(contracts.vaultHub, "isPendingDisconnect", [vault]))) {
      return { vault, liabilityShares };
    }
  }
  throw new Error("No connected vault has a debt");
}

// The stVaults Committee asks the vault to repay its whole debt
async function enactRecallDebtMotion(client: DevRpcClient, vault: Address) {
  const callData = encodeAbiParameters(parseAbiParameters("address[], uint256[]"), [[vault], [0n]]);
  await client.impersonate(STVAULTS_COMMITTEE, 10n ** 18n);
  try {
    await client.write(contracts.easyTrack, "createMotion", [SET_LIABILITY_SHARES_TARGET_FACTORY, callData], {
      from: STVAULTS_COMMITTEE,
    });
    const motion = (await client.read(contracts.easyTrack, "getMotions")).at(-1);
    assert.isDefined(motion);
    await client.advanceTime(motion.duration + 1n);
    await client.write(contracts.easyTrack, "enactMotion", [motion.id, callData], { from: STVAULTS_COMMITTEE });
  } finally {
    await client.stopImpersonating(STVAULTS_COMMITTEE);
  }
}

async function simulateMintExternalShares(client: DevRpcClient) {
  return client.simulate(contracts.lido, "mintExternalShares", [STVAULTS_COMMITTEE, 1n], { from: VAULT_HUB });
}

async function simulateTopUpNodeOperatorBalance(client: DevRpcClient) {
  return client.viemClient.simulateContract({
    ...contracts.predepositGuarantee,
    functionName: "topUpNodeOperatorBalance",
    args: [AGENT],
    value: PREDEPOSIT_AMOUNT,
    account: AGENT,
  });
}

async function simulateConnectNewVault(client: DevRpcClient) {
  return client.viemClient.simulateContract({
    abi: vaultFactoryAbi,
    address: VAULT_FACTORY,
    functionName: "createVaultWithDashboard",
    args: [AGENT, AGENT, AGENT, 0n, BigInt(DAY_SECONDS), []],
    value: VAULT_CONNECT_DEPOSIT,
    account: AGENT,
  });
}

function encodeRelays(uri: string) {
  return encodeAbiParameters(
    parseAbiParameters("(string uri, string operator, bool is_mandatory, string description)[]"),
    [[{ uri, operator: RELAY_OPERATOR, is_mandatory: false, description: RELAY_DESCRIPTION }]],
  );
}

async function readRelayMotions(client: DevRpcClient) {
  const [{ uri: existingUri }] = await client.read(contracts.relayAllowedList, "get_relays");
  return [
    [ADD_MEV_BOOST_RELAYS_FACTORY, encodeRelays(NEW_RELAY_URI)],
    [REMOVE_MEV_BOOST_RELAYS_FACTORY, encodeAbiParameters(parseAbiParameters("string[]"), [[existingUri]])],
    [EDIT_MEV_BOOST_RELAY_FACTORY, encodeRelays(existingUri)],
  ] as const;
}

async function simulateAddRelay(client: DevRpcClient, from: Address) {
  return client.simulate(
    contracts.relayAllowedList,
    "add_relay",
    [NEW_RELAY_URI, RELAY_OPERATOR, false, RELAY_DESCRIPTION],
    { from },
  );
}

// The max validators per report limits these submissions (Easy Track exit requests), not oracle reports
async function simulateExitRequests(client: DevRpcClient, count: number) {
  const data = concat(
    Array.from({ length: count }, (_, index) =>
      concat([
        toHex(EXIT_REQUESTS_MODULE_ID, { size: 3 }),
        toHex(0, { size: 5 }),
        toHex(index, { size: 8 }),
        toHex(index, { size: 48 }),
      ]),
    ),
  );
  const exitRequestsHash = keccak256(
    encodeAbiParameters(parseAbiParameters("bytes, uint256"), [data, EXIT_REQUESTS_DATA_FORMAT]),
  );

  await client.withSnapshot(async () => {
    await client.impersonate(EASY_TRACK_EVM_SCRIPT_EXECUTOR, 10n ** 18n);
    try {
      await client.write(contracts.validatorsExitBusOracle, "submitExitRequestsHash", [exitRequestsHash], {
        from: EASY_TRACK_EVM_SCRIPT_EXECUTOR,
      });
      await client.simulate(
        contracts.validatorsExitBusOracle,
        "submitExitRequestsData",
        [{ data, dataFormat: EXIT_REQUESTS_DATA_FORMAT }],
        { from: EASY_TRACK_EVM_SCRIPT_EXECUTOR },
      );
    } finally {
      await client.stopImpersonating(EASY_TRACK_EVM_SCRIPT_EXECUTOR);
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

export default Omnibus.create({
  network: "mainnet",
  upgrade: true,

  testVote: async ({ client, deployment, passOmnibus, checks }) => {
    const proposalsCountBefore = await client.read(contracts.timelock, "getProposalsCount");

    await checks.easyTrack.checkFactoryExists(contracts, ADD_MEV_BOOST_RELAYS_FACTORY);
    await checks.easyTrack.checkFactoryExists(contracts, REMOVE_MEV_BOOST_RELAYS_FACTORY);
    await checks.easyTrack.checkFactoryExists(contracts, EDIT_MEV_BOOST_RELAY_FACTORY);
    await checks.easyTrack.checkFactoryNotExists(contracts, SET_LIABILITY_SHARES_TARGET_FACTORY);

    for (const [factory, callData] of await readRelayMotions(client)) {
      await client.simulate(contracts.easyTrack, "createMotion", [factory, callData], {
        from: RELAY_MAINTENANCE_COMMITTEE,
      });
    }

    await checks.easyTrack.checkFactoryNotExists(contracts, SET_LIABILITY_SHARES_TARGET_FACTORY);
    await rejects(simulateRecallDebtMotion(client), (error: unknown) =>
      isRevertedWith(error, FACTORY_NOT_FOUND_REVERT),
    );

    const { voteEvents, voteId, submittedProposalIds } = await passOmnibus();

    voteEvents.item(ITEM_TITLE);
    voteEvents.item(
      `Remove AddMEVBoostRelays EVM script factory ${ADD_MEV_BOOST_RELAYS_FACTORY} from Easy Track`,
      ev.easyTrack.factoryRemoved(contracts.easyTrack, { factory: ADD_MEV_BOOST_RELAYS_FACTORY }),
    );
    voteEvents.item(
      `Remove RemoveMEVBoostRelays EVM script factory ${REMOVE_MEV_BOOST_RELAYS_FACTORY} from Easy Track`,
      ev.easyTrack.factoryRemoved(contracts.easyTrack, { factory: REMOVE_MEV_BOOST_RELAYS_FACTORY }),
    );
    voteEvents.item(
      `Remove EditMEVBoostRelay EVM script factory ${EDIT_MEV_BOOST_RELAY_FACTORY} from Easy Track`,
      ev.easyTrack.factoryRemoved(contracts.easyTrack, { factory: EDIT_MEV_BOOST_RELAY_FACTORY }),
    );
    voteEvents.item(
      `Add SetLiabilitySharesTargetInVaultHub EVM script factory ${SET_LIABILITY_SHARES_TARGET_FACTORY} to Easy Track`,
      ev.easyTrack.factoryAdded(contracts.easyTrack, {
        factory: SET_LIABILITY_SHARES_TARGET_FACTORY,
        permission: SET_LIABILITY_SHARES_TARGET_PERMISSION,
      }),
    );

    await checks.easyTrack.checkFactoryNotExists(contracts, ADD_MEV_BOOST_RELAYS_FACTORY);
    await checks.easyTrack.checkFactoryNotExists(contracts, REMOVE_MEV_BOOST_RELAYS_FACTORY);
    await checks.easyTrack.checkFactoryNotExists(contracts, EDIT_MEV_BOOST_RELAY_FACTORY);
    await checks.easyTrack.checkFactoryExists(contracts, SET_LIABILITY_SHARES_TARGET_FACTORY);

    assert.isTrue(await client.read(deployment.omnibus, "isValidVoteScript", [voteId]));

    assert.equal(await client.read(contracts.timelock, "getProposalsCount"), proposalsCountBefore + 1n);
    assert.deepEqual(submittedProposalIds, [proposalsCountBefore + 1n]);
    const [proposalId] = submittedProposalIds;
    const { executor } = await client.read(contracts.timelock, "getProposalDetails", [proposalId]);
    assert.equal(executor, ADMIN_EXECUTOR);
  },

  testProposal: async ({ client, passProposals, submittedProposalIds, checks }) => {
    const {
      locator,
      locatorProxy,
      stakingRouter,
      circuitBreaker,
      oldConsolidationGateway,
      newConsolidationGateway,
      relayAllowedList,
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
    assert.notEqual(
      (await client.read(contracts.predepositGuaranteeProxy, "proxy__getImplementation")).toLowerCase(),
      NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION.toLowerCase(),
    );
    assert.notEqual(
      (await client.read(contracts.topUpGatewayProxy, "proxy__getImplementation")).toLowerCase(),
      NEW_TOP_UP_GATEWAY_IMPLEMENTATION.toLowerCase(),
    );
    assert.notEqual(
      (await client.read(contracts.consolidationBusProxy, "proxy__getImplementation")).toLowerCase(),
      NEW_CONSOLIDATION_BUS_IMPLEMENTATION.toLowerCase(),
    );
    assert.notEqual(
      (await client.read(contracts.withdrawalVaultProxy, "implementation")).toLowerCase(),
      NEW_WITHDRAWAL_VAULT_IMPLEMENTATION.toLowerCase(),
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

    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, DEFAULT_ADMIN_ROLE, [AGENT]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, PAUSE_ROLE, [CIRCUIT_BREAKER, RESEAL_MANAGER]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, RESUME_ROLE, [RESEAL_MANAGER]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, ADD_CONSOLIDATION_REQUEST_ROLE, [CONSOLIDATION_BUS]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, CONSOLIDATION_LIMIT_MANAGER_ROLE, []);
    await checkRoleMembers(client, CONSOLIDATION_MIGRATOR, ALLOW_PAIR_ROLE, [EASY_TRACK_EVM_SCRIPT_EXECUTOR]);
    await rejects(simulateCommitteeAllowPair(client), (error: unknown) =>
      isRevertedWith(error, COMMITTEE_CANNOT_ALLOW_PAIR_REVERT),
    );
    for (const module of [contracts.csm, contracts.csm0x02]) {
      await checkRoleMembers(client, module.address, PAUSE_ROLE, [CIRCUIT_BREAKER, RESEAL_MANAGER]);
      await checkRoleMembers(client, module.address, RESUME_ROLE, [RESEAL_MANAGER]);
      assert.isTrue(await isPaused(client, module.address), `${module.label} is not paused`);
      assert.isTrue(
        (await client.read(module, "getResumeSinceTimestamp")) < PAUSE_INFINITELY,
        `${module.label} is already paused indefinitely`,
      );
      // Without the vote the module accepts new node operators once its current pause expires
      await client.withSnapshot(async () => {
        await client.setTime(await client.read(module, "getResumeSinceTimestamp"));
        await simulateCreateNodeOperator(client, module);
      });
    }
    await checkRoleMembers(client, CSM0X02, MANAGE_TOP_UP_QUEUE_ROLE, []);
    const [, topUpQueueLimitBefore] = await client.read(contracts.csm0x02, "getTopUpQueue");
    assert.equal(topUpQueueLimitBefore, PREVIOUS_CSM0X02_TOP_UP_QUEUE_LIMIT);
    await rejects(simulateDepositOverPreviousQueueLimit(client), (error: unknown) =>
      isRevertedWith(error, TOP_UP_QUEUE_FULL_REVERT),
    );
    const csm0x02NonceBefore = await client.read(contracts.csm0x02, "getNonce");
    assert.isFalse(await isPaused(client, OLD_CONSOLIDATION_GATEWAY), "Old ConsolidationGateway is paused");
    assert.equal(await getPauser(client, OLD_CONSOLIDATION_GATEWAY), CIRCUIT_BREAKER_COMMITTEE);
    assert.equal(await getPauser(client, NEW_CONSOLIDATION_GATEWAY), ZERO_ADDRESS);

    assert.equal(
      await client.read(contract(WithdrawalVault_ABI, NEW_WITHDRAWAL_VAULT_IMPLEMENTATION), "CONSOLIDATION_GATEWAY"),
      NEW_CONSOLIDATION_GATEWAY,
    );
    assert.equal(await client.read(contracts.withdrawalVault, "getContractVersion"), WITHDRAWAL_VAULT_VERSION - 1n);
    const newWithdrawalVault = contract(WithdrawalVault_ABI, NEW_WITHDRAWAL_VAULT_IMPLEMENTATION);
    for (const getter of [
      "LIDO",
      "TREASURY",
      "TRIGGERABLE_WITHDRAWALS_GATEWAY",
      "WITHDRAWAL_REQUEST",
      "CONSOLIDATION_REQUEST",
    ] as const) {
      assert.equal(
        await client.read(newWithdrawalVault, getter),
        await client.read(contracts.withdrawalVault, getter),
        `${getter} of ${NEW_WITHDRAWAL_VAULT_IMPLEMENTATION}`,
      );
    }
    assert.equal(await client.read(newWithdrawalVault, "PQ_REQUEST_GATEWAY"), PQ_REQUEST_GATEWAY);
    assert.equal(await client.read(newWithdrawalVault, "PQ_REGISTRATION_REQUEST_SETTER"), CM_COMMITTEE);

    assert.equal(
      await client.read(contract(PredepositGuarantee_ABI, NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION), "DEPOSIT_DOMAIN"),
      await client.read(contracts.predepositGuarantee, "DEPOSIT_DOMAIN"),
    );

    const newValidatorExitDelayVerifier = contract(gloasAbi, NEW_VALIDATOR_EXIT_DELAY_VERIFIER);
    assert.equal(await client.read(newValidatorExitDelayVerifier, "CAPELLA_SLOT"), MAINNET_CAPELLA_SLOT);
    assert.equal(await client.read(newValidatorExitDelayVerifier, "FIRST_SUPPORTED_SLOT"), MAINNET_ELECTRA_SLOT);
    assert.equal(
      await client.read(newValidatorExitDelayVerifier, "SLOTS_PER_HISTORICAL_ROOT"),
      SLOTS_PER_HISTORICAL_ROOT,
    );
    const oldValidatorExitDelayVerifier = contract(gloasAbi, OLD_VALIDATOR_EXIT_DELAY_VERIFIER);
    for (const getter of [
      "LOCATOR",
      "GENESIS_TIME",
      "SECONDS_PER_SLOT",
      "SLOTS_PER_EPOCH",
      "SHARD_COMMITTEE_PERIOD_IN_SECONDS",
    ] as const) {
      assert.equal(
        await client.read(newValidatorExitDelayVerifier, getter),
        await client.read(oldValidatorExitDelayVerifier, getter),
        `${getter} of ${NEW_VALIDATOR_EXIT_DELAY_VERIFIER}`,
      );
    }
    const newTopUpGateway = contract(gloasAbi, NEW_TOP_UP_GATEWAY_IMPLEMENTATION);
    for (const getter of ["GENESIS_TIME", "SECONDS_PER_SLOT"] as const) {
      assert.equal(
        await client.read(newTopUpGateway, getter),
        await client.read(oldValidatorExitDelayVerifier, getter),
        `${getter} of ${NEW_TOP_UP_GATEWAY_IMPLEMENTATION}`,
      );
    }
    for (const [oldVerifier, newVerifier] of [
      [OLD_CSM_VERIFIER, NEW_CSM_VERIFIER],
      [OLD_CSM0X02_VERIFIER, NEW_CSM0X02_VERIFIER],
    ] as const) {
      assert.equal(
        await client.read(contract(gloasAbi, newVerifier), "MIN_WITHDRAWAL_RATIO"),
        await client.read(contract(gloasAbi, oldVerifier), "MIN_WITHDRAWAL_RATIO"),
        `MIN_WITHDRAWAL_RATIO of ${newVerifier}`,
      );
    }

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
      `OracleDaemonConfig has ${MAX_VALIDATOR_EXIT_REQUESTS_PER_REPORT_KEY} set`,
    );

    const limitsBefore = await client.read(sanityChecker, "getOracleReportLimits");
    assert.notEqual(limitsBefore.exitedEthAmountPerDayLimit, EXITED_ETH_AMOUNT_PER_DAY_LIMIT);
    assert.notEqual(limitsBefore.consolidationEthAmountPerDayLimit, CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT);
    assert.notEqual(limitsBefore.maxBalanceExitRequestedPerReportInEth, MAX_BALANCE_EXIT_REQUESTED_PER_REPORT_IN_ETH);
    assert.deepEqual(
      {
        ...limitsBefore,
        exitedEthAmountPerDayLimit: EXITED_ETH_AMOUNT_PER_DAY_LIMIT,
        consolidationEthAmountPerDayLimit: CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT,
        maxBalanceExitRequestedPerReportInEth: MAX_BALANCE_EXIT_REQUESTED_PER_REPORT_IN_ETH,
      },
      ORACLE_REPORT_LIMITS,
    );
    assert.equal(await client.read(sanityChecker, "secondOpinionOracle"), SECOND_OPINION_ORACLE);

    assert.deepEqual(
      await readConsolidationRequestLimit(client, newConsolidationGateway),
      await readConsolidationRequestLimit(client, oldConsolidationGateway),
    );

    assert.equal(await client.read(relayAllowedList, "get_owner"), AGENT);
    assert.equal(await client.read(relayAllowedList, "get_manager"), EASY_TRACK_EVM_SCRIPT_EXECUTOR);
    await simulateAddRelay(client, EASY_TRACK_EVM_SCRIPT_EXECUTOR);

    await simulateExitRequests(client, EXIT_REQUESTS_OVER_LIMIT);

    assert.notEqual(await client.read(contracts.lido, "getMaxExternalRatioBP"), MAX_EXTERNAL_RATIO_BP);
    const defaultTierBefore = await readDefaultTier(client);
    assert.notEqual(defaultTierBefore.shareLimit, DEFAULT_TIER_SHARE_LIMIT);
    assert.deepEqual(defaultTierBefore.unchangedParams, DEFAULT_TIER_UNCHANGED_PARAMS);
    await checkRoleMembers(client, VAULT_HUB, REDEMPTION_MASTER_ROLE, []);
    await checkRoleMembers(client, VAULT_HUB, VAULT_MASTER_ROLE, []);
    await checks.accessControl.checkAragonPermissionNotGranted({
      contracts,
      entity: AGENT,
      app: LIDO,
      role: STAKING_CONTROL_ROLE,
    });
    await checkVaultHubCallsRevertWith(client, (account, role) =>
      customError("AccessControlUnauthorizedAccount(address,bytes32)", [account, role]),
    );
    await client.withSnapshot(async () => {
      const { vault } = await findVaultWithDebt(client);
      await rejects(enactRecallDebtMotion(client, vault), (error: unknown) =>
        isRevertedWith(error, DEBT_RECALL_NOT_ALLOWED_REVERT),
      );
    });
    await simulateMintExternalShares(client);
    await simulateConnectNewVault(client);
    assert.isFalse(await isPaused(client, PREDEPOSIT_GUARANTEE));
    await checkRoleMembers(client, PREDEPOSIT_GUARANTEE, PREDEPOSIT_GUARANTEE_PAUSE_ROLE, [
      CIRCUIT_BREAKER,
      RESEAL_MANAGER,
    ]);
    await simulateTopUpNodeOperatorBalance(client);

    for (const [target, role] of [
      [ORACLE_REPORT_SANITY_CHECKER, ALL_LIMITS_MANAGER_ROLE],
      [ACCOUNTING_ORACLE, MANAGE_CONSENSUS_VERSION_ROLE],
      [VALIDATORS_EXIT_BUS_ORACLE, MANAGE_CONSENSUS_VERSION_ROLE],
      [CSM_FEE_ORACLE, MANAGE_CONSENSUS_VERSION_ROLE],
      [CSM0X02_FEE_ORACLE, MANAGE_CONSENSUS_VERSION_ROLE],
      [CM_V2_FEE_ORACLE, MANAGE_CONSENSUS_VERSION_ROLE],
      [OPERATOR_GRID, REGISTRY_ROLE],
    ] as const) {
      await checks.accessControl.checkOzRoleNotGranted({
        contracts: { accessControl: contract(AccessControl_ABI, target) },
        role,
        account: AGENT,
      });
    }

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
    // The pauses of CSM and CSM 0x02 expire after the deadline. Pausing the modules again would make the proposal
    // executable inside a later daily window; only the deadline stops it.
    await client.withSnapshot(async () => {
      const deadlineDayStart = EXECUTION_DEADLINE - (EXECUTION_DEADLINE % DAY_SECONDS);
      const afterScheduleDelay = await client.read(contracts.timelock, "getAfterScheduleDelay", []);
      await client.setTime(deadlineDayStart + 2 * DAY_SECONDS + EXECUTION_DAY_TIME_INSIDE_WINDOW - afterScheduleDelay);
      await client.impersonate(CIRCUIT_BREAKER, 10n ** 18n);
      for (const module of [contracts.csm, contracts.csm0x02]) {
        assert.isFalse(await isPaused(client, module.address), `The current pause of ${module.label} has not expired`);
        await client.write(module, "pauseFor", [PAUSE_INFINITELY], { from: CIRCUIT_BREAKER });
      }
      await rejects(passProposals(), (error: unknown) => isRevertedWith(error, EXECUTION_DEADLINE_PASSED_REVERT));
    });

    await alignProposalExecution(client, proposalId, EXECUTION_DAY_TIME_INSIDE_WINDOW);
    const [proposal] = (await passProposals()).proposalEvents;
    assert.equal(
      (await client.read(contracts.timelock, "getProposalDetails", [proposalId])).status,
      ProposalStatus.Executed,
    );

    proposal.call(0, [
      // 1.1.1
      ev.proxy.upgraded(contracts.locatorProxy, { implementation: NEW_LIDO_LOCATOR_IMPLEMENTATION }),
      // 1.1.2
      ev.proxy.upgraded(contracts.predepositGuaranteeProxy, {
        implementation: NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION,
      }),
      // 1.1.3
      ev.proxy.upgraded(contracts.topUpGatewayProxy, { implementation: NEW_TOP_UP_GATEWAY_IMPLEMENTATION }),
      // 1.1.4
      ev.proxy.upgraded(contracts.consolidationBusProxy, { implementation: NEW_CONSOLIDATION_BUS_IMPLEMENTATION }),
      // 1.1.5
      [
        ...ev.proxy.upgraded(contracts.withdrawalVaultProxy, { implementation: NEW_WITHDRAWAL_VAULT_IMPLEMENTATION }),
        ...ev.proxy.contractVersionSet(contracts.withdrawalVault, { version: WITHDRAWAL_VAULT_VERSION }),
      ],
      // 1.1.6
      ev.accessControl.roleRevoked(stakingRouter, {
        role: REPORT_VALIDATOR_EXITING_STATUS_ROLE,
        from: OLD_VALIDATOR_EXIT_DELAY_VERIFIER,
        sender: AGENT,
      }),
      // 1.1.7
      ev.accessControl.roleGranted(stakingRouter, {
        role: REPORT_VALIDATOR_EXITING_STATUS_ROLE,
        to: NEW_VALIDATOR_EXIT_DELAY_VERIFIER,
        sender: AGENT,
      }),
      // 1.1.8
      ev.circuitBreaker.pauserSet(circuitBreaker, {
        pausable: OLD_CONSOLIDATION_GATEWAY,
        previousPauser: CIRCUIT_BREAKER_COMMITTEE,
        newPauser: ZERO_ADDRESS,
      }),
      // 1.1.9
      [
        ...ev.circuitBreaker.pauserSet(circuitBreaker, {
          pausable: NEW_CONSOLIDATION_GATEWAY,
          previousPauser: ZERO_ADDRESS,
          newPauser: CIRCUIT_BREAKER_COMMITTEE,
        }),
        ...ev.circuitBreaker.heartbeatUpdated(circuitBreaker, { pauser: CIRCUIT_BREAKER_COMMITTEE }),
      ],
      // 1.1.10
      ev.accessControl.roleRevoked(contracts.csm, { role: VERIFIER_ROLE, from: OLD_CSM_VERIFIER, sender: AGENT }),
      // 1.1.11
      ev.accessControl.roleRevoked(contracts.csm, {
        role: REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
        from: OLD_CSM_VERIFIER,
        sender: AGENT,
      }),
      // 1.1.12
      ev.circuitBreaker.pauserSet(circuitBreaker, {
        pausable: OLD_CSM_VERIFIER,
        previousPauser: CSM_COMMITTEE,
        newPauser: ZERO_ADDRESS,
      }),
      // 1.1.13
      ev.accessControl.roleGranted(contracts.csm, { role: VERIFIER_ROLE, to: NEW_CSM_VERIFIER, sender: AGENT }),
      // 1.1.14
      ev.accessControl.roleGranted(contracts.csm, {
        role: REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
        to: NEW_CSM_VERIFIER,
        sender: AGENT,
      }),
      // 1.1.15
      [
        ...ev.circuitBreaker.pauserSet(circuitBreaker, {
          pausable: NEW_CSM_VERIFIER,
          previousPauser: ZERO_ADDRESS,
          newPauser: CSM_COMMITTEE,
        }),
        ...ev.circuitBreaker.heartbeatUpdated(circuitBreaker, { pauser: CSM_COMMITTEE }),
      ],
      // 1.1.16
      ev.accessControl.roleRevoked(contracts.csm0x02, {
        role: VERIFIER_ROLE,
        from: OLD_CSM0X02_VERIFIER,
        sender: AGENT,
      }),
      // 1.1.17
      ev.accessControl.roleRevoked(contracts.csm0x02, {
        role: REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
        from: OLD_CSM0X02_VERIFIER,
        sender: AGENT,
      }),
      // 1.1.18
      ev.circuitBreaker.pauserSet(circuitBreaker, {
        pausable: OLD_CSM0X02_VERIFIER,
        previousPauser: CSM_COMMITTEE,
        newPauser: ZERO_ADDRESS,
      }),
      // 1.1.19
      ev.accessControl.roleGranted(contracts.csm0x02, { role: VERIFIER_ROLE, to: NEW_CSM0X02_VERIFIER, sender: AGENT }),
      // 1.1.20
      ev.accessControl.roleGranted(contracts.csm0x02, {
        role: REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
        to: NEW_CSM0X02_VERIFIER,
        sender: AGENT,
      }),
      // 1.1.21
      [
        ...ev.circuitBreaker.pauserSet(circuitBreaker, {
          pausable: NEW_CSM0X02_VERIFIER,
          previousPauser: ZERO_ADDRESS,
          newPauser: CSM_COMMITTEE,
        }),
        ...ev.circuitBreaker.heartbeatUpdated(circuitBreaker, { pauser: CSM_COMMITTEE }),
      ],
      // 1.1.22
      ev.accessControl.roleRevoked(contracts.cmV2, { role: VERIFIER_ROLE, from: OLD_CM_V2_VERIFIER, sender: AGENT }),
      // 1.1.23
      ev.accessControl.roleRevoked(contracts.cmV2, {
        role: REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
        from: OLD_CM_V2_VERIFIER,
        sender: AGENT,
      }),
      // 1.1.24
      ev.circuitBreaker.pauserSet(circuitBreaker, {
        pausable: OLD_CM_V2_VERIFIER,
        previousPauser: CM_COMMITTEE,
        newPauser: ZERO_ADDRESS,
      }),
      // 1.1.25
      ev.accessControl.roleGranted(contracts.cmV2, { role: VERIFIER_ROLE, to: NEW_CM_V2_VERIFIER, sender: AGENT }),
      // 1.1.26
      ev.accessControl.roleGranted(contracts.cmV2, {
        role: REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
        to: NEW_CM_V2_VERIFIER,
        sender: AGENT,
      }),
      // 1.1.27
      [
        ...ev.circuitBreaker.pauserSet(circuitBreaker, {
          pausable: NEW_CM_V2_VERIFIER,
          previousPauser: ZERO_ADDRESS,
          newPauser: CM_COMMITTEE,
        }),
        ...ev.circuitBreaker.heartbeatUpdated(circuitBreaker, { pauser: CM_COMMITTEE }),
      ],
      // 1.1.28
      ev.accessControl.roleGranted(validatorsExitBusOracle, {
        role: EXIT_REQUEST_LIMIT_MANAGER_ROLE,
        to: AGENT,
        sender: AGENT,
      }),
      // 1.1.29
      ev.validatorsExitBusOracle.maxValidatorsPerReportSet(validatorsExitBusOracle, {
        maxValidatorsPerReport: VEBO_MAX_VALIDATORS_PER_REPORT,
      }),
      // 1.1.30
      ev.accessControl.roleRevoked(validatorsExitBusOracle, {
        role: EXIT_REQUEST_LIMIT_MANAGER_ROLE,
        from: AGENT,
        sender: AGENT,
      }),
      // 1.1.31
      ev.accessControl.roleGranted(sanityChecker, { role: ALL_LIMITS_MANAGER_ROLE, to: AGENT, sender: AGENT }),
      // 1.1.32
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
      // 1.1.33
      ev.accessControl.roleRevoked(sanityChecker, { role: ALL_LIMITS_MANAGER_ROLE, from: AGENT, sender: AGENT }),
      // 1.1.34
      ev.accessControl.roleGranted(accountingOracle, {
        role: MANAGE_CONSENSUS_VERSION_ROLE,
        to: AGENT,
        sender: AGENT,
      }),
      // 1.1.35
      ev.baseOracle.consensusVersionSet(accountingOracle, {
        version: ACCOUNTING_ORACLE_CONSENSUS_VERSION,
        prevVersion: ACCOUNTING_ORACLE_CONSENSUS_VERSION - 1n,
      }),
      // 1.1.36
      ev.accessControl.roleRevoked(accountingOracle, {
        role: MANAGE_CONSENSUS_VERSION_ROLE,
        from: AGENT,
        sender: AGENT,
      }),
      // 1.1.37
      ev.accessControl.roleGranted(validatorsExitBusOracle, {
        role: MANAGE_CONSENSUS_VERSION_ROLE,
        to: AGENT,
        sender: AGENT,
      }),
      // 1.1.38
      ev.baseOracle.consensusVersionSet(validatorsExitBusOracle, {
        version: VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION,
        prevVersion: VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION - 1n,
      }),
      // 1.1.39
      ev.accessControl.roleRevoked(validatorsExitBusOracle, {
        role: MANAGE_CONSENSUS_VERSION_ROLE,
        from: AGENT,
        sender: AGENT,
      }),
      // 1.1.40
      ev.accessControl.roleGranted(csmFeeOracle, { role: MANAGE_CONSENSUS_VERSION_ROLE, to: AGENT, sender: AGENT }),
      // 1.1.41
      ev.baseOracle.consensusVersionSet(csmFeeOracle, {
        version: FEE_ORACLE_CONSENSUS_VERSION,
        prevVersion: FEE_ORACLE_CONSENSUS_VERSION - 1n,
      }),
      // 1.1.42
      ev.accessControl.roleRevoked(csmFeeOracle, { role: MANAGE_CONSENSUS_VERSION_ROLE, from: AGENT, sender: AGENT }),
      // 1.1.43
      ev.accessControl.roleGranted(csm0x02FeeOracle, {
        role: MANAGE_CONSENSUS_VERSION_ROLE,
        to: AGENT,
        sender: AGENT,
      }),
      // 1.1.44
      ev.baseOracle.consensusVersionSet(csm0x02FeeOracle, {
        version: FEE_ORACLE_CONSENSUS_VERSION,
        prevVersion: FEE_ORACLE_CONSENSUS_VERSION - 1n,
      }),
      // 1.1.45
      ev.accessControl.roleRevoked(csm0x02FeeOracle, {
        role: MANAGE_CONSENSUS_VERSION_ROLE,
        from: AGENT,
        sender: AGENT,
      }),
      // 1.1.46
      ev.accessControl.roleGranted(cmV2FeeOracle, { role: MANAGE_CONSENSUS_VERSION_ROLE, to: AGENT, sender: AGENT }),
      // 1.1.47
      ev.baseOracle.consensusVersionSet(cmV2FeeOracle, {
        version: FEE_ORACLE_CONSENSUS_VERSION,
        prevVersion: FEE_ORACLE_CONSENSUS_VERSION - 1n,
      }),
      // 1.1.48
      ev.accessControl.roleRevoked(cmV2FeeOracle, { role: MANAGE_CONSENSUS_VERSION_ROLE, from: AGENT, sender: AGENT }),
      // 1.1.49
      ev.mevBoostRelayAllowedList.managerChanged(relayAllowedList, { newManager: ZERO_ADDRESS }),
    ]);
    proposal.call(1, [
      // 1.2.1
      ev.accessControl.roleGranted(contracts.consolidationMigrator, {
        role: ALLOW_PAIR_ROLE,
        to: CM_COMMITTEE,
        sender: AGENT,
      }),
      // 1.2.2
      ev.accessControl.roleGranted(newConsolidationGateway, {
        role: CONSOLIDATION_LIMIT_MANAGER_ROLE,
        to: AGENT,
        sender: AGENT,
      }),
      // 1.2.3
      ev.consolidationGateway.requestLimitSet(newConsolidationGateway, {
        maxRequests: CONSOLIDATION_MAX_REQUESTS_LIMIT,
        requestsPerFrame: CONSOLIDATION_REQUESTS_PER_FRAME,
        frameDurationInSec: CONSOLIDATION_FRAME_DURATION_IN_SEC,
      }),
      // 1.2.4
      ev.accessControl.roleRevoked(newConsolidationGateway, {
        role: CONSOLIDATION_LIMIT_MANAGER_ROLE,
        from: AGENT,
        sender: AGENT,
      }),
      // 1.2.5
      ev.accessControl.roleGranted(contracts.csm, { role: RESUME_ROLE, to: AGENT, sender: AGENT }),
      // 1.2.6
      ev.csModule.resumed(contracts.csm),
      // 1.2.7
      ev.accessControl.roleRevoked(contracts.csm, { role: RESUME_ROLE, from: AGENT, sender: AGENT }),
      // 1.2.8
      ev.accessControl.roleGranted(contracts.csm, { role: PAUSE_ROLE, to: AGENT, sender: AGENT }),
      // 1.2.9
      ev.csModule.paused(contracts.csm, { duration: PAUSE_INFINITELY }),
      // 1.2.10
      ev.accessControl.roleRevoked(contracts.csm, { role: PAUSE_ROLE, from: AGENT, sender: AGENT }),
      // 1.2.11
      ev.accessControl.roleGranted(contracts.csm0x02, { role: RESUME_ROLE, to: AGENT, sender: AGENT }),
      // 1.2.12
      ev.csModule.resumed(contracts.csm0x02),
      // 1.2.13
      ev.accessControl.roleRevoked(contracts.csm0x02, { role: RESUME_ROLE, from: AGENT, sender: AGENT }),
      // 1.2.14
      ev.accessControl.roleGranted(contracts.csm0x02, { role: PAUSE_ROLE, to: AGENT, sender: AGENT }),
      // 1.2.15
      ev.csModule.paused(contracts.csm0x02, { duration: PAUSE_INFINITELY }),
      // 1.2.16
      ev.accessControl.roleRevoked(contracts.csm0x02, { role: PAUSE_ROLE, from: AGENT, sender: AGENT }),
      // 1.2.17
      ev.accessControl.roleGranted(contracts.csm0x02, { role: MANAGE_TOP_UP_QUEUE_ROLE, to: AGENT, sender: AGENT }),
      // 1.2.18
      ev.csModule.topUpQueueLimitSet(contracts.csm0x02, {
        limit: CSM0X02_TOP_UP_QUEUE_LIMIT,
        nonce: csm0x02NonceBefore + 1n,
      }),
      // 1.2.19
      ev.accessControl.roleRevoked(contracts.csm0x02, { role: MANAGE_TOP_UP_QUEUE_ROLE, from: AGENT, sender: AGENT }),
    ]);
    proposal.call(2, [
      // 1.3.1
      ev.accessControl.roleGranted(contracts.vaultHub, {
        role: REDEMPTION_MASTER_ROLE,
        to: VAULTS_ADAPTER,
        sender: AGENT,
      }),
      // 1.3.2
      ev.accessControl.permissionGranted(contracts.acl, { entity: AGENT, app: LIDO, role: STAKING_CONTROL_ROLE }),
      // 1.3.3
      ev.lido.maxExternalRatioBPSet(contracts.lido, { maxExternalRatioBP: MAX_EXTERNAL_RATIO_BP }),
      // 1.3.4
      ev.accessControl.permissionRevoked(contracts.acl, { entity: AGENT, app: LIDO, role: STAKING_CONTROL_ROLE }),
      // 1.3.5
      ev.accessControl.roleGranted(contracts.vaultHub, {
        role: VAULT_MASTER_ROLE,
        to: STVAULTS_COMMITTEE,
        sender: AGENT,
      }),
      // 1.3.6
      ev.accessControl.roleGranted(contracts.operatorGrid, { role: REGISTRY_ROLE, to: AGENT, sender: AGENT }),
      // 1.3.7
      ev.operatorGrid.tierUpdated(contracts.operatorGrid, {
        tierId: DEFAULT_TIER_ID,
        shareLimit: DEFAULT_TIER_SHARE_LIMIT,
        reserveRatioBP: BigInt(DEFAULT_TIER_UNCHANGED_PARAMS.reserveRatioBP),
        forcedRebalanceThresholdBP: BigInt(DEFAULT_TIER_UNCHANGED_PARAMS.forcedRebalanceThresholdBP),
        infraFeeBP: BigInt(DEFAULT_TIER_UNCHANGED_PARAMS.infraFeeBP),
        liquidityFeeBP: BigInt(DEFAULT_TIER_UNCHANGED_PARAMS.liquidityFeeBP),
        reservationFeeBP: BigInt(DEFAULT_TIER_UNCHANGED_PARAMS.reservationFeeBP),
      }),
      // 1.3.8
      ev.accessControl.roleRevoked(contracts.operatorGrid, { role: REGISTRY_ROLE, from: AGENT, sender: AGENT }),
      // 1.3.9
      ev.accessControl.roleGranted(contracts.predepositGuarantee, {
        role: PREDEPOSIT_GUARANTEE_PAUSE_ROLE,
        to: AGENT,
        sender: AGENT,
      }),
      // 1.3.10
      ev.csModule.paused(contracts.predepositGuaranteePausable, { duration: PAUSE_INFINITELY }),
      // 1.3.11
      ev.accessControl.roleRevoked(contracts.predepositGuarantee, {
        role: PREDEPOSIT_GUARANTEE_PAUSE_ROLE,
        from: AGENT,
        sender: AGENT,
      }),
    ]);
    // 1.4
    proposal.call(
      3,
      ev.timeConstraints.timeWithinDayTimeChecked(contracts.timeConstraints, {
        startDayTime: TIME_WINDOW_FROM,
        endDayTime: TIME_WINDOW_TO,
      }),
    );
    // 1.5
    proposal.call(
      4,
      ev.timeConstraints.timeBeforeTimestampChecked(contracts.timeConstraints, { timestamp: EXECUTION_DEADLINE }),
    );

    await simulateCommitteeAllowPair(client);
    // The previous pause would have expired by then
    await client.withSnapshot(async () => {
      await client.advanceTime(365 * DAY_SECONDS);
      for (const module of [contracts.csm, contracts.csm0x02]) {
        await rejects(simulateCreateNodeOperator(client, module), (error: unknown) =>
          isRevertedWith(error, MODULE_PAUSED_REVERT),
        );
      }
    });
    await simulateDepositOverPreviousQueueLimit(client);
    await client.withSnapshot(async () => {
      const { vault, liabilityShares } = await findVaultWithDebt(client);
      assert.equal((await client.read(contracts.vaultHub, "vaultRecord", [vault])).redemptionShares, 0n);
      await enactRecallDebtMotion(client, vault);
      assert.equal((await client.read(contracts.vaultHub, "vaultRecord", [vault])).redemptionShares, liabilityShares);
    });

    assert.equal(await client.read(relayAllowedList, "get_manager"), ZERO_ADDRESS);
    assert.equal(await client.read(relayAllowedList, "get_owner"), AGENT);

    // The Curated Module committee sets the registration contract once, after the vote
    assert.equal(await client.read(contracts.withdrawalVault, "getPQRegistrationRequest"), ZERO_ADDRESS);
    await checkPQRequestsReachVaultAndRevert(client);
    await client.simulate(contracts.withdrawalVault, "setPQRegistrationRequest", [EXAMPLE_PQ_REGISTRATION_REQUEST], {
      from: CM_COMMITTEE,
    });
    await rejects(
      client.simulate(contracts.withdrawalVault, "setPQRegistrationRequest", [EXAMPLE_PQ_REGISTRATION_REQUEST], {
        from: AGENT,
      }),
      (error: unknown) => isRevertedWith(error, NOT_PQ_REGISTRATION_REQUEST_SETTER_REVERT),
    );
  },

  testFinalState: async ({ client, checks }) => {
    const {
      locator,
      locatorProxy,
      stakingRouter,
      newConsolidationGateway,
      relayAllowedList,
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

    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, DEFAULT_ADMIN_ROLE, [AGENT]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, PAUSE_ROLE, [CIRCUIT_BREAKER, RESEAL_MANAGER]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, RESUME_ROLE, [RESEAL_MANAGER]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, ADD_CONSOLIDATION_REQUEST_ROLE, [CONSOLIDATION_BUS]);
    await checkRoleMembers(client, NEW_CONSOLIDATION_GATEWAY, CONSOLIDATION_LIMIT_MANAGER_ROLE, []);
    await checkRoleMembers(client, CONSOLIDATION_MIGRATOR, ALLOW_PAIR_ROLE, [
      EASY_TRACK_EVM_SCRIPT_EXECUTOR,
      CM_COMMITTEE,
    ]);

    for (const module of [contracts.csm, contracts.csm0x02]) {
      assert.equal(await client.read(module, "getResumeSinceTimestamp"), PAUSE_INFINITELY, `Pause of ${module.label}`);
      await checkRoleMembers(client, module.address, PAUSE_ROLE, [CIRCUIT_BREAKER, RESEAL_MANAGER]);
      await checkRoleMembers(client, module.address, RESUME_ROLE, [RESEAL_MANAGER]);
    }
    const [, topUpQueueLimit] = await client.read(contracts.csm0x02, "getTopUpQueue");
    assert.equal(topUpQueueLimit, CSM0X02_TOP_UP_QUEUE_LIMIT);
    await checkRoleMembers(client, CSM0X02, MANAGE_TOP_UP_QUEUE_ROLE, []);

    assert.equal(await getPauser(client, NEW_CONSOLIDATION_GATEWAY), CIRCUIT_BREAKER_COMMITTEE);
    assert.equal(await getPauser(client, OLD_CONSOLIDATION_GATEWAY), ZERO_ADDRESS);
    await checkCommitteePausesOnlyNewPausable(client, {
      name: "ConsolidationGateway",
      oldPausable: OLD_CONSOLIDATION_GATEWAY,
      newPausable: NEW_CONSOLIDATION_GATEWAY,
      committee: CIRCUIT_BREAKER_COMMITTEE,
    });

    sameAddress(
      await client.read(contracts.withdrawalVault, "CONSOLIDATION_GATEWAY"),
      NEW_CONSOLIDATION_GATEWAY,
      "WithdrawalVault ConsolidationGateway",
    );
    sameAddress(
      await client.read(contracts.withdrawalVault, "PQ_REQUEST_GATEWAY"),
      PQ_REQUEST_GATEWAY,
      "WithdrawalVault PQRequestGateway",
    );
    assert.equal(await client.read(contracts.withdrawalVault, "getContractVersion"), WITHDRAWAL_VAULT_VERSION);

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
        MAINNET_GLOAS_SLOT,
        `GLOAS_SLOT of ${target}`,
      );
    }

    await checkModuleVerifierAfterVote(client, {
      module: CSM,
      oldVerifier: OLD_CSM_VERIFIER,
      newVerifier: NEW_CSM_VERIFIER,
      committee: CSM_COMMITTEE,
    });
    await checkModuleVerifierAfterVote(client, {
      module: CSM0X02,
      oldVerifier: OLD_CSM0X02_VERIFIER,
      newVerifier: NEW_CSM0X02_VERIFIER,
      committee: CSM_COMMITTEE,
    });
    await checkModuleVerifierAfterVote(client, {
      module: CM_V2,
      oldVerifier: OLD_CM_V2_VERIFIER,
      newVerifier: NEW_CM_V2_VERIFIER,
      committee: CM_COMMITTEE,
    });
    await checkCommitteePausesOnlyNewPausable(client, {
      name: "CSM Verifier",
      oldPausable: OLD_CSM_VERIFIER,
      newPausable: NEW_CSM_VERIFIER,
      committee: CSM_COMMITTEE,
    });
    await checkCommitteePausesOnlyNewPausable(client, {
      name: "CSM 0x02 Verifier",
      oldPausable: OLD_CSM0X02_VERIFIER,
      newPausable: NEW_CSM0X02_VERIFIER,
      committee: CSM_COMMITTEE,
    });
    await checkCommitteePausesOnlyNewPausable(client, {
      name: "CM v2 Verifier",
      oldPausable: OLD_CM_V2_VERIFIER,
      newPausable: NEW_CM_V2_VERIFIER,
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
      `OracleDaemonConfig has ${MAX_VALIDATOR_EXIT_REQUESTS_PER_REPORT_KEY} set`,
    );

    assert.deepEqual(await client.read(sanityChecker, "getOracleReportLimits"), ORACLE_REPORT_LIMITS);
    assert.equal(await client.read(sanityChecker, "secondOpinionOracle"), SECOND_OPINION_ORACLE);

    assert.deepEqual(await readConsolidationRequestLimit(client, newConsolidationGateway), {
      maxConsolidationRequestsLimit: CONSOLIDATION_MAX_REQUESTS_LIMIT,
      consolidationsPerFrame: CONSOLIDATION_REQUESTS_PER_FRAME,
      frameDurationInSec: CONSOLIDATION_FRAME_DURATION_IN_SEC,
    });

    await checks.easyTrack.checkFactoryNotExists(contracts, ADD_MEV_BOOST_RELAYS_FACTORY);
    await checks.easyTrack.checkFactoryNotExists(contracts, REMOVE_MEV_BOOST_RELAYS_FACTORY);
    await checks.easyTrack.checkFactoryNotExists(contracts, EDIT_MEV_BOOST_RELAY_FACTORY);

    assert.equal(await client.read(relayAllowedList, "get_manager"), ZERO_ADDRESS);
    assert.equal(await client.read(relayAllowedList, "get_owner"), AGENT);

    for (const [factory, callData] of await readRelayMotions(client)) {
      await rejects(
        client.simulate(contracts.easyTrack, "createMotion", [factory, callData], {
          from: RELAY_MAINTENANCE_COMMITTEE,
        }),
        (error: unknown) => isRevertedWith(error, FACTORY_NOT_FOUND_REVERT),
        `A motion can still be created through ${factory}`,
      );
    }
    await rejects(simulateAddRelay(client, EASY_TRACK_EVM_SCRIPT_EXECUTOR), (error: unknown) =>
      isRevertedWith(error, RELAY_NOT_OWNER_OR_MANAGER_REVERT),
    );
    await simulateAddRelay(client, AGENT);

    await rejects(simulateExitRequests(client, EXIT_REQUESTS_OVER_LIMIT), (error: unknown) =>
      isRevertedWith(error, TOO_MANY_EXIT_REQUESTS_REVERT),
    );
    await simulateExitRequests(client, EXIT_REQUESTS_AT_LIMIT);

    assert.equal(await client.read(contracts.lido, "getMaxExternalRatioBP"), MAX_EXTERNAL_RATIO_BP);
    assert.deepEqual(await readDefaultTier(client), {
      shareLimit: DEFAULT_TIER_SHARE_LIMIT,
      unchangedParams: DEFAULT_TIER_UNCHANGED_PARAMS,
    });
    await checks.easyTrack.checkFactoryExists(contracts, SET_LIABILITY_SHARES_TARGET_FACTORY);
    assert.equal(
      await client.read(contracts.easyTrack, "evmScriptFactoryPermissions", [SET_LIABILITY_SHARES_TARGET_FACTORY]),
      SET_LIABILITY_SHARES_TARGET_PERMISSION,
    );
    await checkRoleMembers(client, VAULT_HUB, REDEMPTION_MASTER_ROLE, [VAULTS_ADAPTER]);
    await checkRoleMembers(client, VAULT_HUB, VAULT_MASTER_ROLE, [STVAULTS_COMMITTEE]);
    await checks.accessControl.checkAragonPermissionNotGranted({
      contracts,
      entity: AGENT,
      app: LIDO,
      role: STAKING_CONTROL_ROLE,
    });
    await checkVaultHubCallsRevertWith(client, () => customError("NotConnectedToHub(address)", [NOT_CONNECTED_VAULT]));
    await rejects(simulateMintExternalShares(client), (error: unknown) =>
      isRevertedWith(error, EXTERNAL_BALANCE_LIMIT_REVERT),
    );
    const maxShareLimit =
      ((await client.read(contracts.lido, "getTotalShares")) *
        (await client.read(contracts.vaultHub, "MAX_RELATIVE_SHARE_LIMIT_BP"))) /
      10_000n;
    await rejects(simulateConnectNewVault(client), (error: unknown) =>
      isRevertedWith(
        error,
        customError("ShareLimitTooHigh(uint256,uint256)", [DEFAULT_TIER_SHARE_LIMIT, maxShareLimit]),
      ),
    );
    assert.equal(await client.read(contracts.predepositGuarantee, "getResumeSinceTimestamp"), PAUSE_INFINITELY);
    await checkRoleMembers(client, PREDEPOSIT_GUARANTEE, PREDEPOSIT_GUARANTEE_PAUSE_ROLE, [
      CIRCUIT_BREAKER,
      RESEAL_MANAGER,
    ]);
    await rejects(simulateTopUpNodeOperatorBalance(client), (error: unknown) =>
      isRevertedWith(error, PREDEPOSIT_GUARANTEE_PAUSED_REVERT),
    );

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
    await checks.accessControl.checkOzRoleNotGranted({
      contracts: { accessControl: contract(AccessControl_ABI, OPERATOR_GRID) },
      role: REGISTRY_ROLE,
      account: AGENT,
    });
  },
});
