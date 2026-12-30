// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {OmnibusBase} from "contracts/OmnibusBase.sol";
import {ICircuitBreaker} from "contracts/interfaces/ICircuitBreaker.sol";
import {IConsolidationGatewayGloas} from "contracts/interfaces/IConsolidationGatewayGloas.sol";
import {ICSFeeOracle} from "contracts/interfaces/ICSFeeOracle.sol";
import {ICSModule} from "contracts/interfaces/ICSModule.sol";
import {IAccountingOracle} from "contracts/interfaces/IAccountingOracle.sol";
import {ILido} from "contracts/interfaces/ILido.sol";
import {IMEVBoostRelayAllowedList} from "contracts/interfaces/IMEVBoostRelayAllowedList.sol";
import {IOperatorGrid} from "contracts/interfaces/IOperatorGrid.sol";
import {IOracleReportSanityChecker} from "contracts/interfaces/IOracleReportSanityChecker.sol";
import {IOssifiableProxy} from "contracts/interfaces/IOssifiableProxy.sol";
import {IPredepositGuarantee} from "contracts/interfaces/IPredepositGuarantee.sol";
import {ITimeConstraints} from "contracts/interfaces/ITimeConstraints.sol";
import {IValidatorsExitBusOracle} from "contracts/interfaces/IValidatorsExitBusOracle.sol";
import {IVaultsAdapter} from "contracts/interfaces/IVaultsAdapter.sol";
import {IWithdrawalVault} from "contracts/interfaces/IWithdrawalVault.sol";
import {IWithdrawalsManagerProxy} from "contracts/interfaces/IWithdrawalsManagerProxy.sol";
import {AgentCalls} from "contracts/libraries/Agent.sol";
import {DualGovernanceCalls} from "contracts/libraries/DualGovernance.sol";
import {EasyTrackCalls} from "contracts/libraries/EasyTrack.sol";
import {EasyTrackPermissionsUtils} from "contracts/libraries/EasyTrackPermissions.sol";
import {PermissionsCalls} from "contracts/libraries/Permissions.sol";
import {
    VoteCall,
    VoteCallsBuilder,
    VoteCallsBuilderUtils,
    ProposalCallsBuilder,
    ProposalCallsBuilderUtils,
    ForwardedCallsBuilder,
    ForwardedCallsBuilderUtils
} from "contracts/libraries/CallsBuilder.sol";

contract Omnibus_2027_01_04_mainnet_gloas is OmnibusBase {
    using VoteCallsBuilderUtils for VoteCallsBuilder;
    using DualGovernanceCalls for VoteCallsBuilder;
    using EasyTrackCalls for VoteCallsBuilder;
    using ProposalCallsBuilderUtils for ProposalCallsBuilder;
    using AgentCalls for ProposalCallsBuilder;
    using ForwardedCallsBuilderUtils for ForwardedCallsBuilder;
    using PermissionsCalls for ForwardedCallsBuilder;

    address internal constant VOTING = 0x2e59A20f205bB85a89C53f1936454680651E618e;
    address internal constant DUAL_GOVERNANCE = 0xC1db28B3301331277e307FDCfF8DE28242A4486E;
    address internal constant AGENT = 0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c;
    address internal constant TIME_CONSTRAINTS = 0x2a30F5aC03187674553024296bed35Aa49749DDa;
    address internal constant ZERO_ADDRESS = address(0);

    address internal constant NEW_LIDO_LOCATOR_IMPLEMENTATION = 0x9bDF9DaDcB30F603a7AAbc9Da94B00E1274c69D1;
    address internal constant NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION = 0x8F35bE9658D4c1cfa3DcA3FE5A1A4531E82d2bb7;
    address internal constant NEW_TOP_UP_GATEWAY_IMPLEMENTATION = 0xD306d1139ADd7f695C78472b9a6cefd9C09E6840;
    address internal constant NEW_CONSOLIDATION_BUS_IMPLEMENTATION = 0xC614398F65F5e6cB6f2751DEf9070Fc3fda2227F;
    address internal constant NEW_WITHDRAWAL_VAULT_IMPLEMENTATION = address(0); // TODO: not deployed on mainnet yet
    address internal constant NEW_VALIDATOR_EXIT_DELAY_VERIFIER = 0xAd928b8753B35357907C092f21d27aCC0709045E;
    address internal constant NEW_CONSOLIDATION_GATEWAY = 0xD6f4F8877d5166f8E41213D9Bc4fA9de45e3c5ba;
    address internal constant NEW_CSM_VERIFIER = 0x8F54FaEEc3801c20Dc04ab8380E9dfd01f68c96F;
    address internal constant NEW_CSM0X02_VERIFIER = 0x2C76710BF900286623e4FcA9eAE6cA585Bd4CF54;
    address internal constant NEW_CM_V2_VERIFIER = 0x3eBBbab64306dea773d430A2934edeb1B353b203;

    // TODO: not deployed on mainnet yet
    address internal constant PQ_REQUEST_GATEWAY = address(0);
    address internal constant CSM_PQ_REGISTRATION_ADAPTER = address(0);
    address internal constant CSM0X02_PQ_REGISTRATION_ADAPTER = address(0);
    address internal constant CM_V2_PQ_REGISTRATION_ADAPTER = address(0);
    address internal constant CM_V2_PQ_CONSOLIDATION_ADAPTER = address(0);

    address internal constant LIDO_LOCATOR = 0xC1d0b3DE6792Bf6b4b37EccdcC24e45978Cfd2Eb;
    address internal constant STAKING_ROUTER = 0xFdDf38947aFB03C621C71b06C9C70bce73f12999;
    address internal constant WITHDRAWAL_VAULT = 0xB9D7934878B5FB9610B3fE8A5e441e8fad7E293f;
    address internal constant ACCOUNTING_ORACLE = 0x852deD011285fe67063a08005c71a85690503Cee;
    address internal constant VALIDATORS_EXIT_BUS_ORACLE = 0x0De4Ea0184c2ad0BacA7183356Aea5B8d5Bf5c6e;
    address internal constant CIRCUIT_BREAKER = 0x6019CB557978296BA3C08a7B73225C0975DFB2F7;
    address internal constant CIRCUIT_BREAKER_COMMITTEE = 0x8772E3a2D86B9347A2688f9bc1808A6d8917760C;
    address internal constant PREDEPOSIT_GUARANTEE = 0xF4bF42c6D6A0E38825785048124DBAD6c9eaaac3;
    address internal constant TOP_UP_GATEWAY = 0x3FC2C71579D80790Aaa3fc7Be8B66ac39dC57374;
    address internal constant CONSOLIDATION_BUS = 0xd907CE33B4Be423823d1CFFe80BD147E8b8554C8;
    address internal constant CONSOLIDATION_MIGRATOR = 0x9Dc70b5A4f4F5E4AF9058C983D560564F031f1D7;
    address internal constant OLD_VALIDATOR_EXIT_DELAY_VERIFIER = 0xbDb567672c867DB533119C2dcD4FB9d8b44EC82f;
    address internal constant OLD_CONSOLIDATION_GATEWAY = 0x17be979344f2c2cC806229a532D92f8742C10462;
    address internal constant ORACLE_REPORT_SANITY_CHECKER = 0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9;

    address internal constant CSM = 0xdA7dE2ECdDfccC6c3AF10108Db212ACBBf9EA83F;
    address internal constant CSM_FEE_ORACLE = 0x4D4074628678Bd302921c20573EEa1ed38DdF7FB;
    address internal constant CSM_COMMITTEE = 0xC52fC3081123073078698F1EAc2f1Dc7Bd71880f;
    address internal constant OLD_CSM_VERIFIER = 0xfce7aB839e55de77730716D05b3553e45ab3A5Ba;

    address internal constant CSM0X02 = 0x792Cd25e4aE3578375031FB55e048E163A804F7B;
    address internal constant CSM0X02_FEE_ORACLE = 0x0fB5EC09Cc975d8E1aF43063e51882798814f311;
    address internal constant OLD_CSM0X02_VERIFIER = 0x69b4C32a43565e768794D41b4A265F86dE61b861;

    address internal constant CM_V2 = 0xDa5F930cE326EB5205085D66c72A4E79d60cB8C1;
    address internal constant CM_V2_FEE_ORACLE = 0x8EeFCdbD984c30E472BcbF545783D051CB5114e5;
    address internal constant OLD_CM_V2_VERIFIER = 0x8c9C8c8C91D6de09D256264B33E7C54794feb033;
    address internal constant CM_COMMITTEE = 0x2570e0b22AD904501dfB0d49575991ACB801dD91;

    address internal constant EASY_TRACK = 0xF0211b7660680B49De1A7E9f25C65660F0a13Fea;
    address internal constant ADD_MEV_BOOST_RELAYS_FACTORY = 0x00A3D6260f70b1660c8646Ef25D0820EFFd7bE60;
    address internal constant REMOVE_MEV_BOOST_RELAYS_FACTORY = 0x9721c0f77E3Ea40eD592B9DCf3032DaF269c0306;
    address internal constant EDIT_MEV_BOOST_RELAY_FACTORY = 0x6b7863f2c7dEE99D3b744fDAEDbEB1aeCC025535;
    address internal constant RELAY_ALLOWED_LIST = 0xF95f069F9AD107938F6ba802a3da87892298610E;

    address internal constant ACL = 0x9895F0F17cc1d1891b6f18ee0b483B6f221b37Bb;
    address internal constant LIDO = 0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84;
    address internal constant VAULT_HUB = 0x1d201BE093d847f6446530Efb0E8Fb426d176709;
    address internal constant OPERATOR_GRID = 0xC69685E89Cefc327b43B7234AC646451B27c544d;
    address internal constant STVAULTS_COMMITTEE = 0x18A1065c81b0Cc356F1b1C843ddd5E14e4AefffF;
    address internal constant VAULTS_ADAPTER = 0x28F9Ac198C4E0FA6A9Ad2c2f97CB38F1A3120f27;
    address internal constant SET_LIABILITY_SHARES_TARGET_FACTORY = 0x647DeE7bF33e44829e6430F7A08F63b3319694f0;

    bytes32 internal constant REPORT_VALIDATOR_EXITING_STATUS_ROLE = keccak256("REPORT_VALIDATOR_EXITING_STATUS_ROLE");
    bytes32 internal constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");
    bytes32 internal constant REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE =
        keccak256("REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE");
    bytes32 internal constant EXIT_REQUEST_LIMIT_MANAGER_ROLE = keccak256("EXIT_REQUEST_LIMIT_MANAGER_ROLE");
    bytes32 internal constant ALL_LIMITS_MANAGER_ROLE = keccak256("ALL_LIMITS_MANAGER_ROLE");
    bytes32 internal constant MANAGE_CONSENSUS_VERSION_ROLE = keccak256("MANAGE_CONSENSUS_VERSION_ROLE");
    bytes32 internal constant ALLOW_PAIR_ROLE = keccak256("ALLOW_PAIR_ROLE");
    bytes32 internal constant CONSOLIDATION_LIMIT_MANAGER_ROLE = keccak256("CONSOLIDATION_LIMIT_MANAGER_ROLE");
    bytes32 internal constant REDEMPTION_MASTER_ROLE = keccak256("vaults.VaultHub.RedemptionMasterRole");
    bytes32 internal constant VAULT_MASTER_ROLE = keccak256("vaults.VaultHub.VaultMasterRole");
    bytes32 internal constant STAKING_CONTROL_ROLE = keccak256("STAKING_CONTROL_ROLE");
    bytes32 internal constant REGISTRY_ROLE = keccak256("vaults.OperatorsGrid.Registry");
    bytes32 internal constant PAUSE_ROLE = keccak256("PAUSE_ROLE");
    bytes32 internal constant PREDEPOSIT_GUARANTEE_PAUSE_ROLE = keccak256("PausableUntilWithRoles.PauseRole");
    bytes32 internal constant MANAGE_TOP_UP_QUEUE_ROLE = keccak256("MANAGE_TOP_UP_QUEUE_ROLE");

    uint256 internal constant ACCOUNTING_ORACLE_CONSENSUS_VERSION = 7;
    uint256 internal constant VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION = 6;
    uint256 internal constant FEE_ORACLE_CONSENSUS_VERSION = 5;

    uint256 internal constant VEBO_MAX_VALIDATORS_PER_REPORT = 500;

    // Execute only when no oracle has a report in progress: for AccountingOracle, ValidatorsExitBusOracle
    // and the three FeeOracles, the report of the latest reference slot is processed, including all
    // AccountingOracle extra-data chunks. The daily window only checks time.
    uint32 internal constant TIME_WINDOW_FROM = 14 * 3600;
    uint32 internal constant TIME_WINDOW_TO = 23 * 3600;

    uint256 internal constant EXITED_ETH_AMOUNT_PER_DAY_LIMIT = 411_975;
    uint256 internal constant CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT = 205_875;
    uint256 internal constant MAX_BALANCE_EXIT_REQUESTED_PER_REPORT_IN_ETH = 11_520;

    address internal constant SECOND_OPINION_ORACLE = address(0);

    uint256 internal constant CONSOLIDATION_MAX_REQUESTS_LIMIT = 2_900;
    uint256 internal constant CONSOLIDATION_REQUESTS_PER_FRAME = 2;
    uint256 internal constant CONSOLIDATION_FRAME_DURATION_IN_SEC = 30;

    uint256 internal constant PAUSE_INFINITELY = type(uint256).max;
    uint256 internal constant CSM0X02_TOP_UP_QUEUE_LIMIT = 255;

    uint256 internal constant MAX_EXTERNAL_RATIO_BP = 0;

    // VaultHub rejects a connection with a share limit this high; the other values repeat the current ones
    uint256 internal constant DEFAULT_TIER_ID = 0;
    uint256 internal constant DEFAULT_TIER_SHARE_LIMIT = type(uint96).max;
    uint256 internal constant DEFAULT_TIER_RESERVE_RATIO_BP = 5_000;
    uint256 internal constant DEFAULT_TIER_FORCED_REBALANCE_THRESHOLD_BP = 4_975;
    uint256 internal constant DEFAULT_TIER_INFRA_FEE_BP = 100;
    uint256 internal constant DEFAULT_TIER_LIQUIDITY_FEE_BP = 650;
    uint256 internal constant DEFAULT_TIER_RESERVATION_FEE_BP = 0;

    uint256 internal constant VOTE_ITEMS_COUNT = 5;

    string internal constant ITEM_TITLE =
        "Submit the Gloas upgrade, the PQ material registration, the consolidation changes, the CSM pauses, the stVaults sunset and the dismissal of the MEV-Boost Relay Allowed List manager to Dual Governance";
    string internal constant DG_PROPOSAL_METADATA =
        "Upgrade the protocol on mainnet for the Gloas hard fork (LIP-43): fork-aware verifiers, oracle consensus versions and sanity limits; add the PQ material registration for staking modules (LIP-46); pause CSM and CSM 0x02 indefinitely and raise the top-up queue limit of CSM 0x02; double the restore rate of the ConsolidationGateway request limit and let the Curated Module Committee allow consolidation pairs; sunset stVaults: stop new stETH minting and vault connections, pause PredepositGuarantee indefinitely, let the stVaults Committee recall debt through Easy Track and disconnect vaults; dismiss the manager of the MEV-Boost Relay Allowed List";

    constructor() OmnibusBase(VOTING) {}

    function getOmnibusCalls() public pure override returns (VoteCall[] memory) {
        uint256[] memory tierIds = new uint256[](1);
        tierIds[0] = DEFAULT_TIER_ID;
        IOperatorGrid.TierParams[] memory tierParams = new IOperatorGrid.TierParams[](1);
        tierParams[0] = IOperatorGrid.TierParams({
            shareLimit: DEFAULT_TIER_SHARE_LIMIT,
            reserveRatioBP: DEFAULT_TIER_RESERVE_RATIO_BP,
            forcedRebalanceThresholdBP: DEFAULT_TIER_FORCED_REBALANCE_THRESHOLD_BP,
            infraFeeBP: DEFAULT_TIER_INFRA_FEE_BP,
            liquidityFeeBP: DEFAULT_TIER_LIQUIDITY_FEE_BP,
            reservationFeeBP: DEFAULT_TIER_RESERVATION_FEE_BP
        });

        // Two statements: one chain of all vote items nests the compiler output deeper than the dev node can parse
        VoteCallsBuilder memory calls = VoteCallsBuilderUtils.create(VOTE_ITEMS_COUNT)
            .submitProposal(
                ITEM_TITLE,
                DG_PROPOSAL_METADATA,
                DUAL_GOVERNANCE,
                ProposalCallsBuilderUtils.create(4)
                    .forward(
                        "Forward the Gloas upgrade calls through Aragon Agent",
                        AGENT,
                        ForwardedCallsBuilderUtils.create(49)
                            .directCall(
                                "Upgrade LidoLocator implementation",
                                LIDO_LOCATOR,
                                abi.encodeCall(IOssifiableProxy.proxy__upgradeTo, (NEW_LIDO_LOCATOR_IMPLEMENTATION))
                            )
                            .directCall(
                                "Upgrade PredepositGuarantee implementation",
                                PREDEPOSIT_GUARANTEE,
                                abi.encodeCall(
                                    IOssifiableProxy.proxy__upgradeTo, (NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION)
                                )
                            )
                            .directCall(
                                "Upgrade TopUpGateway implementation",
                                TOP_UP_GATEWAY,
                                abi.encodeCall(IOssifiableProxy.proxy__upgradeTo, (NEW_TOP_UP_GATEWAY_IMPLEMENTATION))
                            )
                            .directCall(
                                "Upgrade ConsolidationBus implementation",
                                CONSOLIDATION_BUS,
                                abi.encodeCall(
                                    IOssifiableProxy.proxy__upgradeTo, (NEW_CONSOLIDATION_BUS_IMPLEMENTATION)
                                )
                            )
                            .directCall(
                                "Upgrade WithdrawalVault implementation and finalize the upgrade to version 4",
                                WITHDRAWAL_VAULT,
                                abi.encodeCall(
                                    IWithdrawalsManagerProxy.proxy_upgradeTo,
                                    (
                                        NEW_WITHDRAWAL_VAULT_IMPLEMENTATION,
                                        abi.encodeCall(IWithdrawalVault.finalizeUpgrade_v4, ())
                                    )
                                )
                            )
                            .revokeRole(
                                "Revoke REPORT_VALIDATOR_EXITING_STATUS_ROLE on StakingRouter from the old ValidatorExitDelayVerifier",
                                STAKING_ROUTER,
                                REPORT_VALIDATOR_EXITING_STATUS_ROLE,
                                OLD_VALIDATOR_EXIT_DELAY_VERIFIER
                            )
                            .grantRole(
                                "Grant REPORT_VALIDATOR_EXITING_STATUS_ROLE on StakingRouter to the new ValidatorExitDelayVerifier",
                                STAKING_ROUTER,
                                REPORT_VALIDATOR_EXITING_STATUS_ROLE,
                                NEW_VALIDATOR_EXIT_DELAY_VERIFIER
                            )
                            .directCall(
                                "Unregister the old ConsolidationGateway from CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(
                                    ICircuitBreaker.registerPauser, (OLD_CONSOLIDATION_GATEWAY, ZERO_ADDRESS)
                                )
                            )
                            .directCall(
                                "Register the new ConsolidationGateway on CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(
                                    ICircuitBreaker.registerPauser,
                                    (NEW_CONSOLIDATION_GATEWAY, CIRCUIT_BREAKER_COMMITTEE)
                                )
                            )
                            .revokeRole(
                                "Revoke VERIFIER_ROLE on CSM from the old CSM Verifier",
                                CSM,
                                VERIFIER_ROLE,
                                OLD_CSM_VERIFIER
                            )
                            .revokeRole(
                                "Revoke REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on CSM from the old CSM Verifier",
                                CSM,
                                REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
                                OLD_CSM_VERIFIER
                            )
                            .directCall(
                                "Unregister the old CSM Verifier from CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(ICircuitBreaker.registerPauser, (OLD_CSM_VERIFIER, ZERO_ADDRESS))
                            )
                            .grantRole(
                                "Grant VERIFIER_ROLE on CSM to the new CSM Verifier",
                                CSM,
                                VERIFIER_ROLE,
                                NEW_CSM_VERIFIER
                            )
                            .grantRole(
                                "Grant REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on CSM to the new CSM Verifier",
                                CSM,
                                REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
                                NEW_CSM_VERIFIER
                            )
                            .directCall(
                                "Register the new CSM Verifier on CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(ICircuitBreaker.registerPauser, (NEW_CSM_VERIFIER, CSM_COMMITTEE))
                            )
                            .revokeRole(
                                "Revoke VERIFIER_ROLE on CSM 0x02 from the old CSM 0x02 Verifier",
                                CSM0X02,
                                VERIFIER_ROLE,
                                OLD_CSM0X02_VERIFIER
                            )
                            .revokeRole(
                                "Revoke REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on CSM 0x02 from the old CSM 0x02 Verifier",
                                CSM0X02,
                                REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
                                OLD_CSM0X02_VERIFIER
                            )
                            .directCall(
                                "Unregister the old CSM 0x02 Verifier from CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(ICircuitBreaker.registerPauser, (OLD_CSM0X02_VERIFIER, ZERO_ADDRESS))
                            )
                            .grantRole(
                                "Grant VERIFIER_ROLE on CSM 0x02 to the new CSM 0x02 Verifier",
                                CSM0X02,
                                VERIFIER_ROLE,
                                NEW_CSM0X02_VERIFIER
                            )
                            .grantRole(
                                "Grant REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on CSM 0x02 to the new CSM 0x02 Verifier",
                                CSM0X02,
                                REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
                                NEW_CSM0X02_VERIFIER
                            )
                            .directCall(
                                "Register the new CSM 0x02 Verifier on CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(ICircuitBreaker.registerPauser, (NEW_CSM0X02_VERIFIER, CSM_COMMITTEE))
                            )
                            .revokeRole(
                                "Revoke VERIFIER_ROLE on Curated Module v2 from the old Curated Module v2 Verifier",
                                CM_V2,
                                VERIFIER_ROLE,
                                OLD_CM_V2_VERIFIER
                            )
                            .revokeRole(
                                "Revoke REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on Curated Module v2 from the old Curated Module v2 Verifier",
                                CM_V2,
                                REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
                                OLD_CM_V2_VERIFIER
                            )
                            .directCall(
                                "Unregister the old Curated Module v2 Verifier from CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(ICircuitBreaker.registerPauser, (OLD_CM_V2_VERIFIER, ZERO_ADDRESS))
                            )
                            .grantRole(
                                "Grant VERIFIER_ROLE on Curated Module v2 to the new Curated Module v2 Verifier",
                                CM_V2,
                                VERIFIER_ROLE,
                                NEW_CM_V2_VERIFIER
                            )
                            .grantRole(
                                "Grant REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on Curated Module v2 to the new Curated Module v2 Verifier",
                                CM_V2,
                                REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE,
                                NEW_CM_V2_VERIFIER
                            )
                            .directCall(
                                "Register the new Curated Module v2 Verifier on CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(ICircuitBreaker.registerPauser, (NEW_CM_V2_VERIFIER, CM_COMMITTEE))
                            )
                            .grantRole(
                                "Grant EXIT_REQUEST_LIMIT_MANAGER_ROLE on ValidatorsExitBusOracle to Aragon Agent",
                                VALIDATORS_EXIT_BUS_ORACLE,
                                EXIT_REQUEST_LIMIT_MANAGER_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Set the max validators per report on ValidatorsExitBusOracle to 500",
                                VALIDATORS_EXIT_BUS_ORACLE,
                                abi.encodeCall(
                                    IValidatorsExitBusOracle.setMaxValidatorsPerReport, (VEBO_MAX_VALIDATORS_PER_REPORT)
                                )
                            )
                            .revokeRole(
                                "Revoke EXIT_REQUEST_LIMIT_MANAGER_ROLE on ValidatorsExitBusOracle from Aragon Agent",
                                VALIDATORS_EXIT_BUS_ORACLE,
                                EXIT_REQUEST_LIMIT_MANAGER_ROLE,
                                AGENT
                            )
                            .grantRole(
                                "Grant ALL_LIMITS_MANAGER_ROLE on OracleReportSanityChecker to Aragon Agent",
                                ORACLE_REPORT_SANITY_CHECKER,
                                ALL_LIMITS_MANAGER_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Update OracleReportSanityChecker limits: exited 411975, consolidation 205875, max exit requested 11520",
                                ORACLE_REPORT_SANITY_CHECKER,
                                abi.encodeCall(
                                    IOracleReportSanityChecker.setOracleReportLimits,
                                    (
                                        // The unchanged fields are the current mainnet values
                                        IOracleReportSanityChecker.LimitsList({
                                            exitedEthAmountPerDayLimit: EXITED_ETH_AMOUNT_PER_DAY_LIMIT,
                                            appearedEthAmountPerDayLimit: 57_600,
                                            annualBalanceIncreaseBPLimit: 1_000,
                                            simulatedShareRateDeviationBPLimit: 50,
                                            maxBalanceExitRequestedPerReportInEth: MAX_BALANCE_EXIT_REQUESTED_PER_REPORT_IN_ETH,
                                            maxEffectiveBalanceWeightWCType01: 32,
                                            maxEffectiveBalanceWeightWCType02: 2_048,
                                            maxItemsPerExtraDataTransaction: 8,
                                            maxNodeOperatorsPerExtraDataItem: 24,
                                            requestTimestampMargin: 7_680,
                                            maxPositiveTokenRebase: 750_000,
                                            maxCLBalanceDecreaseBP: 360,
                                            clBalanceOraclesErrorUpperBPLimit: 50,
                                            consolidationEthAmountPerDayLimit: CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT,
                                            exitedValidatorEthAmountLimit: 32,
                                            externalPendingBalanceCapEth: 300
                                        }),
                                        SECOND_OPINION_ORACLE
                                    )
                                )
                            )
                            .revokeRole(
                                "Revoke ALL_LIMITS_MANAGER_ROLE on OracleReportSanityChecker from Aragon Agent",
                                ORACLE_REPORT_SANITY_CHECKER,
                                ALL_LIMITS_MANAGER_ROLE,
                                AGENT
                            )
                            .grantRole(
                                "Grant MANAGE_CONSENSUS_VERSION_ROLE on AccountingOracle to Aragon Agent",
                                ACCOUNTING_ORACLE,
                                MANAGE_CONSENSUS_VERSION_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Set the AccountingOracle consensus version to 7",
                                ACCOUNTING_ORACLE,
                                abi.encodeCall(
                                    IAccountingOracle.setConsensusVersion, (ACCOUNTING_ORACLE_CONSENSUS_VERSION)
                                )
                            )
                            .revokeRole(
                                "Revoke MANAGE_CONSENSUS_VERSION_ROLE on AccountingOracle from Aragon Agent",
                                ACCOUNTING_ORACLE,
                                MANAGE_CONSENSUS_VERSION_ROLE,
                                AGENT
                            )
                            .grantRole(
                                "Grant MANAGE_CONSENSUS_VERSION_ROLE on ValidatorsExitBusOracle to Aragon Agent",
                                VALIDATORS_EXIT_BUS_ORACLE,
                                MANAGE_CONSENSUS_VERSION_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Set the ValidatorsExitBusOracle consensus version to 6",
                                VALIDATORS_EXIT_BUS_ORACLE,
                                abi.encodeCall(
                                    IValidatorsExitBusOracle.setConsensusVersion,
                                    (VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION)
                                )
                            )
                            .revokeRole(
                                "Revoke MANAGE_CONSENSUS_VERSION_ROLE on ValidatorsExitBusOracle from Aragon Agent",
                                VALIDATORS_EXIT_BUS_ORACLE,
                                MANAGE_CONSENSUS_VERSION_ROLE,
                                AGENT
                            )
                            .grantRole(
                                "Grant MANAGE_CONSENSUS_VERSION_ROLE on CSM FeeOracle to Aragon Agent",
                                CSM_FEE_ORACLE,
                                MANAGE_CONSENSUS_VERSION_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Set the CSM FeeOracle consensus version to 5",
                                CSM_FEE_ORACLE,
                                abi.encodeCall(ICSFeeOracle.setConsensusVersion, (FEE_ORACLE_CONSENSUS_VERSION))
                            )
                            .revokeRole(
                                "Revoke MANAGE_CONSENSUS_VERSION_ROLE on CSM FeeOracle from Aragon Agent",
                                CSM_FEE_ORACLE,
                                MANAGE_CONSENSUS_VERSION_ROLE,
                                AGENT
                            )
                            .grantRole(
                                "Grant MANAGE_CONSENSUS_VERSION_ROLE on CSM 0x02 FeeOracle to Aragon Agent",
                                CSM0X02_FEE_ORACLE,
                                MANAGE_CONSENSUS_VERSION_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Set the CSM 0x02 FeeOracle consensus version to 5",
                                CSM0X02_FEE_ORACLE,
                                abi.encodeCall(ICSFeeOracle.setConsensusVersion, (FEE_ORACLE_CONSENSUS_VERSION))
                            )
                            .revokeRole(
                                "Revoke MANAGE_CONSENSUS_VERSION_ROLE on CSM 0x02 FeeOracle from Aragon Agent",
                                CSM0X02_FEE_ORACLE,
                                MANAGE_CONSENSUS_VERSION_ROLE,
                                AGENT
                            )
                            .grantRole(
                                "Grant MANAGE_CONSENSUS_VERSION_ROLE on Curated Module v2 FeeOracle to Aragon Agent",
                                CM_V2_FEE_ORACLE,
                                MANAGE_CONSENSUS_VERSION_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Set the Curated Module v2 FeeOracle consensus version to 5",
                                CM_V2_FEE_ORACLE,
                                abi.encodeCall(ICSFeeOracle.setConsensusVersion, (FEE_ORACLE_CONSENSUS_VERSION))
                            )
                            .revokeRole(
                                "Revoke MANAGE_CONSENSUS_VERSION_ROLE on Curated Module v2 FeeOracle from Aragon Agent",
                                CM_V2_FEE_ORACLE,
                                MANAGE_CONSENSUS_VERSION_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Dismiss the manager of the MEV-Boost Relay Allowed List",
                                RELAY_ALLOWED_LIST,
                                abi.encodeCall(IMEVBoostRelayAllowedList.dismiss_manager, ())
                            )
                    )
                    .forward(
                        "Forward the PQ registration, consolidation and CSM calls through Aragon Agent",
                        AGENT,
                        ForwardedCallsBuilderUtils.create(18)
                            .directCall(
                                "Register PQRequestGateway on CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(
                                    ICircuitBreaker.registerPauser, (PQ_REQUEST_GATEWAY, CIRCUIT_BREAKER_COMMITTEE)
                                )
                            )
                            .directCall(
                                "Register the CSM PQRegistrationAdapter on CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(
                                    ICircuitBreaker.registerPauser,
                                    (CSM_PQ_REGISTRATION_ADAPTER, CIRCUIT_BREAKER_COMMITTEE)
                                )
                            )
                            .directCall(
                                "Register the CSM 0x02 PQRegistrationAdapter on CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(
                                    ICircuitBreaker.registerPauser,
                                    (CSM0X02_PQ_REGISTRATION_ADAPTER, CIRCUIT_BREAKER_COMMITTEE)
                                )
                            )
                            .directCall(
                                "Register the Curated Module v2 PQRegistrationAdapter on CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(
                                    ICircuitBreaker.registerPauser,
                                    (CM_V2_PQ_REGISTRATION_ADAPTER, CIRCUIT_BREAKER_COMMITTEE)
                                )
                            )
                            .directCall(
                                "Register the Curated Module v2 PQConsolidationAdapter on CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(
                                    ICircuitBreaker.registerPauser,
                                    (CM_V2_PQ_CONSOLIDATION_ADAPTER, CIRCUIT_BREAKER_COMMITTEE)
                                )
                            )
                            .grantRole(
                                "Grant ALLOW_PAIR_ROLE on ConsolidationMigrator to the Curated Module Committee",
                                CONSOLIDATION_MIGRATOR,
                                ALLOW_PAIR_ROLE,
                                CM_COMMITTEE
                            )
                            .grantRole(
                                "Grant CONSOLIDATION_LIMIT_MANAGER_ROLE on the new ConsolidationGateway to Aragon Agent",
                                NEW_CONSOLIDATION_GATEWAY,
                                CONSOLIDATION_LIMIT_MANAGER_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Set the request limit on the new ConsolidationGateway: max 2900, 2 per 30 seconds",
                                NEW_CONSOLIDATION_GATEWAY,
                                abi.encodeCall(
                                    IConsolidationGatewayGloas.setConsolidationRequestLimit,
                                    (
                                        CONSOLIDATION_MAX_REQUESTS_LIMIT,
                                        CONSOLIDATION_REQUESTS_PER_FRAME,
                                        CONSOLIDATION_FRAME_DURATION_IN_SEC
                                    )
                                )
                            )
                            .revokeRole(
                                "Revoke CONSOLIDATION_LIMIT_MANAGER_ROLE on the new ConsolidationGateway from Aragon Agent",
                                NEW_CONSOLIDATION_GATEWAY,
                                CONSOLIDATION_LIMIT_MANAGER_ROLE,
                                AGENT
                            )
                            .grantRole("Grant PAUSE_ROLE on CSM to Aragon Agent", CSM, PAUSE_ROLE, AGENT)
                            .directCall(
                                "Pause CSM indefinitely", CSM, abi.encodeCall(ICSModule.pauseFor, (PAUSE_INFINITELY))
                            )
                            .revokeRole("Revoke PAUSE_ROLE on CSM from Aragon Agent", CSM, PAUSE_ROLE, AGENT)
                            .grantRole("Grant PAUSE_ROLE on CSM 0x02 to Aragon Agent", CSM0X02, PAUSE_ROLE, AGENT)
                            .directCall(
                                "Pause CSM 0x02 indefinitely",
                                CSM0X02,
                                abi.encodeCall(ICSModule.pauseFor, (PAUSE_INFINITELY))
                            )
                            .revokeRole("Revoke PAUSE_ROLE on CSM 0x02 from Aragon Agent", CSM0X02, PAUSE_ROLE, AGENT)
                            .grantRole(
                                "Grant MANAGE_TOP_UP_QUEUE_ROLE on CSM 0x02 to Aragon Agent",
                                CSM0X02,
                                MANAGE_TOP_UP_QUEUE_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Set the top-up queue limit on CSM 0x02 to 255",
                                CSM0X02,
                                abi.encodeCall(ICSModule.setTopUpQueueLimit, (CSM0X02_TOP_UP_QUEUE_LIMIT))
                            )
                            .revokeRole(
                                "Revoke MANAGE_TOP_UP_QUEUE_ROLE on CSM 0x02 from Aragon Agent",
                                CSM0X02,
                                MANAGE_TOP_UP_QUEUE_ROLE,
                                AGENT
                            )
                    )
                    .forward(
                        "Forward the stVaults sunset calls through Aragon Agent",
                        AGENT,
                        ForwardedCallsBuilderUtils.create(11)
                            .grantRole(
                                "Grant REDEMPTION_MASTER_ROLE on VaultHub to VaultsAdapter",
                                VAULT_HUB,
                                REDEMPTION_MASTER_ROLE,
                                VAULTS_ADAPTER
                            )
                            .grantPermission(
                                "Grant STAKING_CONTROL_ROLE on Lido to Aragon Agent",
                                ACL,
                                AGENT,
                                LIDO,
                                STAKING_CONTROL_ROLE
                            )
                            .directCall(
                                "Set the max external ratio on Lido to 0",
                                LIDO,
                                abi.encodeCall(ILido.setMaxExternalRatioBP, (MAX_EXTERNAL_RATIO_BP))
                            )
                            .revokePermission(
                                "Revoke STAKING_CONTROL_ROLE on Lido from Aragon Agent",
                                ACL,
                                AGENT,
                                LIDO,
                                STAKING_CONTROL_ROLE
                            )
                            .grantRole(
                                "Grant VAULT_MASTER_ROLE on VaultHub to the stVaults Committee",
                                VAULT_HUB,
                                VAULT_MASTER_ROLE,
                                STVAULTS_COMMITTEE
                            )
                            .grantRole(
                                "Grant REGISTRY_ROLE on OperatorGrid to Aragon Agent",
                                OPERATOR_GRID,
                                REGISTRY_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Set the default tier share limit on OperatorGrid to the uint96 maximum to block new vault connections",
                                OPERATOR_GRID,
                                abi.encodeCall(IOperatorGrid.alterTiers, (tierIds, tierParams))
                            )
                            .revokeRole(
                                "Revoke REGISTRY_ROLE on OperatorGrid from Aragon Agent",
                                OPERATOR_GRID,
                                REGISTRY_ROLE,
                                AGENT
                            )
                            .grantRole(
                                "Grant PAUSE_ROLE on PredepositGuarantee to Aragon Agent",
                                PREDEPOSIT_GUARANTEE,
                                PREDEPOSIT_GUARANTEE_PAUSE_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Pause PredepositGuarantee indefinitely",
                                PREDEPOSIT_GUARANTEE,
                                abi.encodeCall(IPredepositGuarantee.pauseFor, (PAUSE_INFINITELY))
                            )
                            .revokeRole(
                                "Revoke PAUSE_ROLE on PredepositGuarantee from Aragon Agent",
                                PREDEPOSIT_GUARANTEE,
                                PREDEPOSIT_GUARANTEE_PAUSE_ROLE,
                                AGENT
                            )
                    )
                    .directCall(
                        "Set time window constraint (14:00 - 23:00 UTC) for Dual Governance Proposal execution",
                        TIME_CONSTRAINTS,
                        abi.encodeCall(
                            ITimeConstraints.checkTimeWithinDayTimeAndEmit, (TIME_WINDOW_FROM, TIME_WINDOW_TO)
                        )
                    )
            );

        return calls.removeFactory(
                "Remove AddMEVBoostRelays EVM script factory 0x00A3D6260f70b1660c8646Ef25D0820EFFd7bE60 from Easy Track",
                EASY_TRACK,
                ADD_MEV_BOOST_RELAYS_FACTORY
            )
            .removeFactory(
                "Remove RemoveMEVBoostRelays EVM script factory 0x9721c0f77E3Ea40eD592B9DCf3032DaF269c0306 from Easy Track",
                EASY_TRACK,
                REMOVE_MEV_BOOST_RELAYS_FACTORY
            )
            .removeFactory(
                "Remove EditMEVBoostRelay EVM script factory 0x6b7863f2c7dEE99D3b744fDAEDbEB1aeCC025535 from Easy Track",
                EASY_TRACK,
                EDIT_MEV_BOOST_RELAY_FACTORY
            )
            .addFactory(
                "Add SetLiabilitySharesTargetInVaultHub EVM script factory 0x647DeE7bF33e44829e6430F7A08F63b3319694f0 to Easy Track",
                EASY_TRACK,
                SET_LIABILITY_SHARES_TARGET_FACTORY,
                EasyTrackPermissionsUtils.permission(VAULTS_ADAPTER, IVaultsAdapter.setLiabilitySharesTarget.selector)
            )
            .getCalls();
    }
}
