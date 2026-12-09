// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {OmnibusBase} from "contracts/OmnibusBase.sol";
import {ICrossChainController} from "contracts/interfaces/ICrossChainController.sol";
import {IOracleReportSanityChecker} from "contracts/interfaces/IOracleReportSanityChecker.sol";
import {ITokenRateNotifier} from "contracts/interfaces/ITokenRateNotifier.sol";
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

contract Omnibus_2026_12_16_tech_sync is OmnibusBase {
    using VoteCallsBuilderUtils for VoteCallsBuilder;
    using DualGovernanceCalls for VoteCallsBuilder;
    using AgentCalls for ProposalCallsBuilder;
    using ForwardedCallsBuilderUtils for ForwardedCallsBuilder;
    using PermissionsCalls for ForwardedCallsBuilder;

    address public constant VOTING = 0x2e59A20f205bB85a89C53f1936454680651E618e;
    address public constant DUAL_GOVERNANCE = 0xC1db28B3301331277e307FDCfF8DE28242A4486E;
    address public constant AGENT = 0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c;

    address public constant TOKEN_RATE_NOTIFIER = 0xbe05d12Fd10919F1881125006523452F6aFF791b;
    address public constant OP_STACK_TOKEN_RATE_PUSHER = 0xd54c1c6413caac3477AC14b2a80D5398E3c32FfE;

    address public constant ETHEREUM_CROSS_CHAIN_CONTROLLER = 0x93559892D3C7F66DE4570132d68b69BD3c369A7C;
    address public constant BNB_CROSS_CHAIN_EXECUTOR = 0x8E5175D17f74d1D512de59b2f5d5A5d8177A123d;
    address public constant BNB_CROSS_CHAIN_CONTROLLER = 0x40C4464fCa8caCd550C33B39d674fC257966022F;
    uint256 public constant ETHEREUM_CHAIN_ID = 1;
    uint256 public constant BNB_CHAIN_ID = 56;
    uint256 public constant BNB_MESSAGE_GAS_LIMIT = 1_200_000;
    uint8 public constant BNB_REQUIRED_CONFIRMATIONS = 2;
    /// @dev The BNB CrossChainExecutor resolves the selector from this string, so it is spelled out
    ///      as the description gives it; the wrapper checks it against `updateConfirmations`.
    string public constant UPDATE_CONFIRMATIONS_SIGNATURE = "updateConfirmations((uint256,uint8)[])";

    address public constant ORACLE_REPORT_SANITY_CHECKER = 0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9;
    bytes32 public constant CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE =
        0x66104568a23709e40729cd6c0b4b24e296898510ab1a757d8d76d8b7bb8ddcab;
    uint256 public constant CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT = 148_275;

    uint256 public constant VOTE_ITEMS_COUNT = 1;

    string public constant ITEM_TITLE =
        "Submit a Dual Governance proposal to decouple Optimism stETH rate updates from oracle reports, lower BNB Chain a.DI bridge confirmations threshold from 3/4 to 2/4 and raise Accounting Oracle consolidation sanity limit from 93,375 to 148,275 ETH per day";
    string internal constant PROPOSAL_METADATA =
        "Decouple Optimism stETH rate updates from oracle reports, lower BNB Chain a.DI bridge confirmations threshold from 3/4 to 2/4 and raise Accounting Oracle consolidation sanity limit from 93,375 to 148,275 ETH per day";

    constructor() OmnibusBase(VOTING) {}

    function getOmnibusCalls() public pure override returns (VoteCall[] memory) {
        return VoteCallsBuilderUtils.create(VOTE_ITEMS_COUNT)
            .submitProposal(
                ITEM_TITLE,
                PROPOSAL_METADATA,
                DUAL_GOVERNANCE,
                ProposalCallsBuilderUtils.create(1)
                    .forward(
                        "Forward calls on Aragon Agent 0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c",
                        AGENT,
                        ForwardedCallsBuilderUtils.create(5)
                            .directCall(
                                "Remove observer OpStackTokenRatePusher 0xd54c1c6413caac3477AC14b2a80D5398E3c32FfE from TokenRateNotifier 0xbe05d12Fd10919F1881125006523452F6aFF791b",
                                TOKEN_RATE_NOTIFIER,
                                abi.encodeCall(ITokenRateNotifier.removeObserver, (OP_STACK_TOKEN_RATE_PUSHER))
                            )
                            .directCall(
                                "Forward message to BNB (chain ID = 56) a.DI CrossChainExecutor 0x8E5175D17f74d1D512de59b2f5d5A5d8177A123d with gas limit of 1,200,000 from Ethereum a.DI CrossChainController 0x93559892D3C7F66DE4570132d68b69BD3c369A7C: \"set the required confirmations for messages from Ethereum (chain ID = 1) to 2 on BNB a.DI CrossChainController 0x40C4464fCa8caCd550C33B39d674fC257966022F\"",
                                ETHEREUM_CROSS_CHAIN_CONTROLLER,
                                abi.encodeCall(
                                    ICrossChainController.forwardMessage,
                                    (
                                        BNB_CHAIN_ID,
                                        BNB_CROSS_CHAIN_EXECUTOR,
                                        BNB_MESSAGE_GAS_LIMIT,
                                        _updateBnbConfirmationsMessage()
                                    )
                                )
                            )
                            .grantRole(
                                "Temporarily grant CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE 0x66104568a23709e40729cd6c0b4b24e296898510ab1a757d8d76d8b7bb8ddcab to Aragon Agent 0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c on OracleReportSanityChecker 0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9",
                                ORACLE_REPORT_SANITY_CHECKER,
                                CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
                                AGENT
                            )
                            .directCall(
                                "Set ConsolidationEthAmountPerDayLimit to 148275 on OracleReportSanityChecker 0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9",
                                ORACLE_REPORT_SANITY_CHECKER,
                                abi.encodeCall(
                                    IOracleReportSanityChecker.setConsolidationEthAmountPerDayLimit,
                                    (CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT)
                                )
                            )
                            .revokeRole(
                                "Revoke CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE 0x66104568a23709e40729cd6c0b4b24e296898510ab1a757d8d76d8b7bb8ddcab from Aragon Agent 0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c on OracleReportSanityChecker 0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9",
                                ORACLE_REPORT_SANITY_CHECKER,
                                CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
                                AGENT
                            )
                    )
            )
            .getCalls();
    }

    /// @dev One action for the BNB CrossChainExecutor: `(targets, values, signatures, calldatas,
    ///      withDelegatecalls)`. The calldata carries the arguments only.
    function _updateBnbConfirmationsMessage() private pure returns (bytes memory) {
        address[] memory targets = new address[](1);
        targets[0] = BNB_CROSS_CHAIN_CONTROLLER;

        uint256[] memory values = new uint256[](1);
        values[0] = 0;

        string[] memory signatures = new string[](1);
        signatures[0] = UPDATE_CONFIRMATIONS_SIGNATURE;

        ICrossChainController.ConfirmationInput[] memory confirmations =
            new ICrossChainController.ConfirmationInput[](1);
        confirmations[0] = ICrossChainController.ConfirmationInput({
            chainId: ETHEREUM_CHAIN_ID, requiredConfirmations: BNB_REQUIRED_CONFIRMATIONS
        });

        bytes[] memory calldatas = new bytes[](1);
        calldatas[0] = abi.encode(confirmations);

        bool[] memory withDelegatecalls = new bool[](1);
        withDelegatecalls[0] = false;

        return abi.encode(targets, values, signatures, calldatas, withDelegatecalls);
    }
}
