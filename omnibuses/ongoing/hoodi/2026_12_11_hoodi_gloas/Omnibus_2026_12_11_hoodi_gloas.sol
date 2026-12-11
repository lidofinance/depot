// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {OmnibusBase} from "contracts/OmnibusBase.sol";
import {ICircuitBreaker} from "contracts/interfaces/ICircuitBreaker.sol";
import {ICSFeeOracle} from "contracts/interfaces/ICSFeeOracle.sol";
import {IAccountingOracle} from "contracts/interfaces/IAccountingOracle.sol";
import {IOracleReportSanityChecker} from "contracts/interfaces/IOracleReportSanityChecker.sol";
import {IOssifiableProxy} from "contracts/interfaces/IOssifiableProxy.sol";
import {IStakingRouter} from "contracts/interfaces/IStakingRouter.sol";
import {ITimeConstraints} from "contracts/interfaces/ITimeConstraints.sol";
import {IValidatorsExitBusOracle} from "contracts/interfaces/IValidatorsExitBusOracle.sol";
import {IWithdrawalsManagerProxy} from "contracts/interfaces/IWithdrawalsManagerProxy.sol";
import {AgentCalls} from "contracts/libraries/Agent.sol";
import {DualGovernanceCalls} from "contracts/libraries/DualGovernance.sol";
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

contract Omnibus_2026_12_11_hoodi_gloas is OmnibusBase {
    using VoteCallsBuilderUtils for VoteCallsBuilder;
    using DualGovernanceCalls for VoteCallsBuilder;
    using ProposalCallsBuilderUtils for ProposalCallsBuilder;
    using AgentCalls for ProposalCallsBuilder;
    using ForwardedCallsBuilderUtils for ForwardedCallsBuilder;
    using PermissionsCalls for ForwardedCallsBuilder;

    address public constant VOTING = 0x49B3512c44891bef83F8967d075121Bd1b07a01B;
    address public constant DUAL_GOVERNANCE = 0x9CAaCCc62c66d817CC59c44780D1b722359795bF;
    address public constant AGENT = 0x0534aA41907c9631fae990960bCC72d75fA7cfeD;
    address public constant TIME_CONSTRAINTS = 0xB26Fd3b50280AbC55c572EE73071778A51088408;
    address public constant ZERO_ADDRESS = address(0);

    address public constant NEW_LIDO_LOCATOR_IMPLEMENTATION = 0x021C0627951A5274ec1DaC3452021dF7DA6671d8;
    address public constant NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION = 0x3b5B1FdD4CC03988A31CCD7c3030D305Bd929466;
    address public constant NEW_TOP_UP_GATEWAY_IMPLEMENTATION = 0xABa0cd4f6C83B7EE40D8e4Fd1C078C7292cF42bD;
    address public constant NEW_CONSOLIDATION_BUS_IMPLEMENTATION = 0xb88fA57065c6e5896C5D75c90E0E937d7e4B9D44;
    address public constant NEW_WITHDRAWAL_VAULT_IMPLEMENTATION = 0x21D8A358B400D4b3C92522FE61c576D4905a5146;
    address public constant NEW_VALIDATOR_EXIT_DELAY_VERIFIER = 0x9e8F37faDf77191b77EFc3358e694DAF455EBC4C;
    address public constant NEW_CONSOLIDATION_GATEWAY = 0x5e0177993d9C11bA62771711e676289d0E9c9E82;
    address public constant NEW_CSM_VERIFIER = 0xb1b29141d3D9e30F06980ed594Af06C4D9382A52;
    address public constant NEW_CSM0X02_VERIFIER = 0x589A1ac61633963B9Dd657A5aA9dcada4C9c22b0;
    address public constant NEW_CM_V2_VERIFIER = 0x0D350E8223604896581F58f1d51927911C9818F3;

    address public constant LIDO_LOCATOR = 0xe2EF9536DAAAEBFf5b1c130957AB3E80056b06D8;
    address public constant STAKING_ROUTER = 0xCc820558B39ee15C7C45B59390B503b83fb499A8;
    address public constant WITHDRAWAL_VAULT = 0x4473dCDDbf77679A643BdB654dbd86D67F8d32f2;
    address public constant ACCOUNTING_ORACLE = 0xcb883B1bD0a41512b42D2dB267F2A2cd919FB216;
    address public constant VALIDATORS_EXIT_BUS_ORACLE = 0x8664d394C2B3278F26A1B44B967aEf99707eeAB2;
    address public constant CIRCUIT_BREAKER = 0x44a5789dFeDa59cD176Ab5709ec2F4829dE4d555;
    address public constant CIRCUIT_BREAKER_COMMITTEE = 0x83BCE68B4e8b7071b2a664a26e6D3Bc17eEe3102;
    address public constant PREDEPOSIT_GUARANTEE = 0xa5F55f3402beA2B14AE15Dae1b6811457D43581d;
    address public constant TOP_UP_GATEWAY = 0x10DBEb3367876826d00D21718D1d893e0fbD2956;
    address public constant CONSOLIDATION_BUS = 0xe09fBcE63826468867eE66Eda491E444829E022A;
    address public constant OLD_VALIDATOR_EXIT_DELAY_VERIFIER = 0xa5F5A9360275390fF9728262a29384399f38d2f0;
    address public constant OLD_CONSOLIDATION_GATEWAY = 0xC9991Bb865d025364BCbBd99f36e85889Fb68e69;
    address public constant ORACLE_REPORT_SANITY_CHECKER = 0xD0261b0032A00a7449ee7fbE14d3f98702996441;

    address public constant CSM = 0x79CEf36D84743222f37765204Bec41E92a93E59d;
    address public constant CSM_FEE_ORACLE = 0xe7314f561B2e72f9543F1004e741bab6Fc51028B;
    address public constant CSM_COMMITTEE = 0x4AF43Ee34a6fcD1fEcA1e1F832124C763561dA53;
    address public constant CSM_COMMITTEE_SAFE = 0x39eA5eB5671E8629654659cf5fac094C91CEa8c1;
    address public constant OLD_CSM_VERIFIER = 0xC96406b0eADdAC5708aFCa04DcCA67BAdC9642Fd;

    address public constant CSM0X02 = 0xbb7dd81FAC80f3Effa10eA8b973c15AE65a4CAf9;
    address public constant CSM0X02_FEE_ORACLE = 0x9B8bBA11bbE1a351CC8dD1CFCa6719FF7274A208;
    address public constant OLD_CSM0X02_VERIFIER = 0xFdE0FD9aDa4E898D3b34Dd4EA3433b75f0B6dd30;

    address public constant CM_V2 = 0x87EB69Ae51317405FD285efD2326a4a11f6173b9;
    address public constant CM_V2_FEE_ORACLE = 0x5D2F27000C80f6f7A03015Fd49dB7FEba3fBfa83;
    address public constant OLD_CM_V2_VERIFIER = 0xd82f10880590dc6C67D1e84098357DBbc88058EA;
    address public constant CM_COMMITTEE = 0x84DffcfB232594975C608DE92544Ff239a24c9E9;

    bytes32 public constant REPORT_VALIDATOR_EXITING_STATUS_ROLE = keccak256("REPORT_VALIDATOR_EXITING_STATUS_ROLE");
    bytes32 public constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");
    bytes32 public constant REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE =
        keccak256("REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE");
    bytes32 public constant EXIT_REQUEST_LIMIT_MANAGER_ROLE = keccak256("EXIT_REQUEST_LIMIT_MANAGER_ROLE");
    bytes32 public constant ALL_LIMITS_MANAGER_ROLE = keccak256("ALL_LIMITS_MANAGER_ROLE");
    bytes32 public constant MANAGE_CONSENSUS_VERSION_ROLE = keccak256("MANAGE_CONSENSUS_VERSION_ROLE");

    uint256 public constant ACCOUNTING_ORACLE_CONSENSUS_VERSION = 7;
    uint256 public constant VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION = 6;
    uint256 public constant FEE_ORACLE_CONSENSUS_VERSION = 5;

    uint256 public constant VEBO_MAX_VALIDATORS_PER_REPORT = 500;

    uint256 public constant MAX_TOP_UP_PER_BLOCK_GWEI = 20_000 * 10 ** 9;

    // Execute only after the current AccountingOracle report is fully processed,
    // including all extra-data chunks, and before the next reference slot.
    // This daily window only checks time; report completion must be checked before enactment.
    uint32 public constant TIME_WINDOW_FROM = 14 * 3600;
    uint32 public constant TIME_WINDOW_TO = 23 * 3600;

    uint256 public constant EXITED_ETH_AMOUNT_PER_DAY_LIMIT = 411_975;
    uint256 public constant CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT = 205_875;
    uint256 public constant MAX_BALANCE_EXIT_REQUESTED_PER_REPORT_IN_ETH = 11_520;

    address public constant SECOND_OPINION_ORACLE = address(0);

    uint256 public constant VOTE_ITEMS_COUNT = 1;

    string public constant ITEM_TITLE = "Submit the Gloas upgrade to Dual Governance";
    string internal constant DG_PROPOSAL_METADATA =
        "Upgrade the protocol on Hoodi for the Gloas hard fork (LIP-43): fork-aware verifiers, oracle consensus versions and sanity limits";

    constructor() OmnibusBase(VOTING) {}

    function getOmnibusCalls() public pure override returns (VoteCall[] memory) {
        return VoteCallsBuilderUtils.create(VOTE_ITEMS_COUNT)
            .submitProposal(
                ITEM_TITLE,
                DG_PROPOSAL_METADATA,
                DUAL_GOVERNANCE,
                ProposalCallsBuilderUtils.create(2)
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
                                "Upgrade WithdrawalVault implementation",
                                WITHDRAWAL_VAULT,
                                abi.encodeCall(
                                    IWithdrawalsManagerProxy.proxy_upgradeTo, (NEW_WITHDRAWAL_VAULT_IMPLEMENTATION, "")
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
                                "Set the max top-up per block on StakingRouter to 20000 ETH",
                                STAKING_ROUTER,
                                abi.encodeCall(IStakingRouter.setMaxTopUpPerBlockGwei, (MAX_TOP_UP_PER_BLOCK_GWEI))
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
                                abi.encodeCall(ICircuitBreaker.registerPauser, (NEW_CSM_VERIFIER, CSM_COMMITTEE_SAFE))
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
                                abi.encodeCall(
                                    ICircuitBreaker.registerPauser, (NEW_CSM0X02_VERIFIER, CSM_COMMITTEE_SAFE)
                                )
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
                                        // The unchanged fields are the current Hoodi values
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
                                            requestTimestampMargin: 128,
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
                    )
                    .directCall(
                        "Set time window constraint (14:00 - 23:00 UTC) for Dual Governance Proposal execution",
                        TIME_CONSTRAINTS,
                        abi.encodeCall(
                            ITimeConstraints.checkTimeWithinDayTimeAndEmit, (TIME_WINDOW_FROM, TIME_WINDOW_TO)
                        )
                    )
            )
            .getCalls();
    }
}
