// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {OmnibusBase} from "contracts/OmnibusBase.sol";
import {ICircuitBreaker} from "contracts/interfaces/ICircuitBreaker.sol";
import {IDualGovernance} from "contracts/interfaces/IDualGovernance.sol";
import {IOracleReportSanityChecker} from "contracts/interfaces/IOracleReportSanityChecker.sol";
import {IWithdrawalVaultV5} from "contracts/interfaces/IWithdrawalVaultV5.sol";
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

contract Omnibus_2027_01_11_mainnet_cmc_withdrawals is OmnibusBase {
    using VoteCallsBuilderUtils for VoteCallsBuilder;
    using DualGovernanceCalls for VoteCallsBuilder;
    using ProposalCallsBuilderUtils for ProposalCallsBuilder;
    using AgentCalls for ProposalCallsBuilder;
    using ForwardedCallsBuilderUtils for ForwardedCallsBuilder;
    using PermissionsCalls for ForwardedCallsBuilder;

    address public constant VOTING = 0x2e59A20f205bB85a89C53f1936454680651E618e;
    address public constant DUAL_GOVERNANCE = 0xC1db28B3301331277e307FDCfF8DE28242A4486E;
    address public constant AGENT = 0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c;
    address public constant ZERO_ADDRESS = address(0);

    // TODO: not deployed on mainnet yet
    address public constant NEW_WITHDRAWAL_VAULT_IMPLEMENTATION = address(0);
    address public constant NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY = address(0);

    address public constant WITHDRAWAL_VAULT = 0xB9D7934878B5FB9610B3fE8A5e441e8fad7E293f;
    address public constant OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY = 0xDC00116a0D3E064427dA2600449cfD2566B3037B;
    address public constant CIRCUIT_BREAKER = 0x6019CB557978296BA3C08a7B73225C0975DFB2F7;
    address public constant CIRCUIT_BREAKER_COMMITTEE = 0x8772E3a2D86B9347A2688f9bc1808A6d8917760C;
    address public constant ORACLE_REPORT_SANITY_CHECKER = 0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9;

    bytes32 public constant CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE =
        keccak256("CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE");

    uint256 public constant CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT = 3_500_000;

    uint256 public constant VOTE_ITEMS_COUNT = 1;

    string public constant ITEM_TITLE =
        "Submit the replacement of the TriggerableWithdrawalsGateway for withdrawals by the Curated Module Committee and the consolidation limit for the Izar hard fork to Dual Governance";
    string internal constant DG_PROPOSAL_METADATA =
        "Let the Curated Module Committee request full and partial withdrawals of validators of every staking module, within limits and from the execution of this proposal, so that Lido can withdraw validators after the Izar hard fork: upgrade WithdrawalVault to version 5 with the new TriggerableWithdrawalsGateway instead of the current one, which stops the forced exits through ValidatorsExitBusOracle and the staking module Ejectors; raise the daily consolidation limit of OracleReportSanityChecker to 3,500,000 ETH for the oracle reports at the fork; replace the gateway among the tiebreaker sealable withdrawal blockers of Dual Governance";

    constructor() OmnibusBase(VOTING) {}

    /// @dev finalizeUpgrade_v5 requires version 4, so the proposal reverts until the one of 2027_01_04_mainnet_gloas is
    ///      executed. Only the Dual Governance admin executor may change the tiebreaker blockers, so these two calls do not
    ///      go through Agent.
    function getOmnibusCalls() public pure override returns (VoteCall[] memory) {
        return VoteCallsBuilderUtils.create(VOTE_ITEMS_COUNT)
            .submitProposal(
                ITEM_TITLE,
                DG_PROPOSAL_METADATA,
                DUAL_GOVERNANCE,
                ProposalCallsBuilderUtils.create(3)
                    .forward(
                        "Forward the withdrawals and consolidation limit calls through Aragon Agent",
                        AGENT,
                        ForwardedCallsBuilderUtils.create(6)
                            .directCall(
                                "Upgrade WithdrawalVault implementation and finalize the upgrade to version 5",
                                WITHDRAWAL_VAULT,
                                abi.encodeCall(
                                    IWithdrawalsManagerProxy.proxy_upgradeTo,
                                    (
                                        NEW_WITHDRAWAL_VAULT_IMPLEMENTATION,
                                        abi.encodeCall(IWithdrawalVaultV5.finalizeUpgrade_v5, ())
                                    )
                                )
                            )
                            .directCall(
                                "Register the new TriggerableWithdrawalsGateway on CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(
                                    ICircuitBreaker.registerPauser,
                                    (NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY, CIRCUIT_BREAKER_COMMITTEE)
                                )
                            )
                            .directCall(
                                "Unregister the old TriggerableWithdrawalsGateway from CircuitBreaker",
                                CIRCUIT_BREAKER,
                                abi.encodeCall(
                                    ICircuitBreaker.registerPauser, (OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY, ZERO_ADDRESS)
                                )
                            )
                            .grantRole(
                                "Grant CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE on OracleReportSanityChecker to Aragon Agent",
                                ORACLE_REPORT_SANITY_CHECKER,
                                CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Set the consolidation ETH amount per day limit on OracleReportSanityChecker to 3500000",
                                ORACLE_REPORT_SANITY_CHECKER,
                                abi.encodeCall(
                                    IOracleReportSanityChecker.setConsolidationEthAmountPerDayLimit,
                                    (CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT)
                                )
                            )
                            .revokeRole(
                                "Revoke CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE on OracleReportSanityChecker from Aragon Agent",
                                ORACLE_REPORT_SANITY_CHECKER,
                                CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
                                AGENT
                            )
                    )
                    .directCall(
                        "Remove the old TriggerableWithdrawalsGateway from the Dual Governance tiebreaker sealable withdrawal blockers",
                        DUAL_GOVERNANCE,
                        abi.encodeCall(
                            IDualGovernance.removeTiebreakerSealableWithdrawalBlocker,
                            (OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY)
                        )
                    )
                    .directCall(
                        "Add the new TriggerableWithdrawalsGateway to the Dual Governance tiebreaker sealable withdrawal blockers",
                        DUAL_GOVERNANCE,
                        abi.encodeCall(
                            IDualGovernance.addTiebreakerSealableWithdrawalBlocker,
                            (NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY)
                        )
                    )
            )
            .getCalls();
    }
}
