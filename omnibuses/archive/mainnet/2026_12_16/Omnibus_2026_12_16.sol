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

// The Ethereum receiver requires the original CCIP Any2EVMMessage to recover tokens.
interface IRecoveryReceiver {
    struct EVMTokenAmount {
        address token;
        uint256 amount;
    }

    struct Any2EVMMessage {
        bytes32 messageId;
        uint64 sourceChainSelector;
        bytes sender;
        bytes data;
        EVMTokenAmount[] destTokenAmounts;
    }

    function recoverTokens(Any2EVMMessage calldata message, address to) external;
}

contract Omnibus_2026_12_16 is OmnibusBase {
    using VoteCallsBuilderUtils for VoteCallsBuilder;
    using DualGovernanceCalls for VoteCallsBuilder;
    using ProposalCallsBuilderUtils for ProposalCallsBuilder;
    using AgentCalls for ProposalCallsBuilder;
    using ForwardedCallsBuilderUtils for ForwardedCallsBuilder;
    using PermissionsCalls for ForwardedCallsBuilder;

    // OmnibusBase reads votes from the mainnet Aragon Voting proxy.
    // https://docs.lido.fi/deployed-contracts/#dao-contracts
    address public constant VOTING = 0x2e59A20f205bB85a89C53f1936454680651E618e;

    // The vote submits one proposal to the mainnet Dual Governance contract.
    // https://docs.lido.fi/deployed-contracts/#dual-governance
    address public constant DUAL_GOVERNANCE = 0xC1db28B3301331277e307FDCfF8DE28242A4486E;

    // The mainnet Aragon Agent forwards all six calls in item 1.1.
    // https://docs.lido.fi/deployed-contracts/#dao-contracts
    address public constant AGENT = 0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c;

    // The Optimism proposal names this Ethereum notifier as the target of removeObserver.
    // https://research.lido.fi/t/decouple-optimism-steth-rate-updates-from-accounting-oracle-report-execution/12257
    address public constant TOKEN_RATE_NOTIFIER = 0xbe05d12Fd10919F1881125006523452F6aFF791b;

    // The same proposal identifies this Optimism rate pusher as the observer to remove.
    // https://research.lido.fi/t/decouple-optimism-steth-rate-updates-from-accounting-oracle-report-execution/12257
    address public constant OP_STACK_TOKEN_RATE_PUSHER = 0xd54c1c6413caac3477AC14b2a80D5398E3c32FfE;

    // The Agent sends the governance message through the Ethereum a.DI controller proxy.
    // https://docs.lido.fi/deployed-contracts/#adi-governance-forwarding-eth
    address public constant ETHEREUM_CROSS_CHAIN_CONTROLLER = 0x93559892D3C7F66DE4570132d68b69BD3c369A7C;

    // On BNB Chain the executor receives the message and queues its action.
    // https://docs.lido.fi/deployed-contracts/#adi-governance-forwarding-bsc
    address public constant BNB_CROSS_CHAIN_EXECUTOR = 0x8E5175D17f74d1D512de59b2f5d5A5d8177A123d;

    // The queued action updates the inbound quorum on the BNB a.DI controller proxy.
    // https://docs.lido.fi/deployed-contracts/#adi-governance-forwarding-bsc
    address public constant BNB_CROSS_CHAIN_CONTROLLER = 0x40C4464fCa8caCd550C33B39d674fC257966022F;

    // updateConfirmations selects the inbound route by its source chain, Ethereum mainnet (1).
    // https://research.lido.fi/t/reconfigure-bsc-governance-forwarding-after-wormhole-auto-delivery-shutdown/11980/6
    uint256 public constant ETHEREUM_CHAIN_ID = 1;

    // forwardMessage selects the outbound route by its destination chain, BNB Smart Chain (56).
    // https://research.lido.fi/t/reconfigure-bsc-governance-forwarding-after-wormhole-auto-delivery-shutdown/11980
    uint256 public constant BNB_CHAIN_ID = 56;

    // The proposal allocates 1,200,000 gas because the delivery that reaches quorum also queues the action set.
    // https://research.lido.fi/t/reconfigure-bsc-governance-forwarding-after-wormhole-auto-delivery-shutdown/11980
    uint256 public constant BNB_MESSAGE_GAS_LIMIT = 1_200_000;

    // The author's revision keeps all four adapters and requires two confirmations so one automatic bridge can stall.
    // https://research.lido.fi/t/reconfigure-bsc-governance-forwarding-after-wormhole-auto-delivery-shutdown/11980/6
    uint8 public constant BNB_REQUIRED_CONFIRMATIONS = 2;

    /// @dev The executor hashes this canonical signature. The BNB controller ABI defines each
    ///      ConfirmationInput as (uint256 chainId, uint8 requiredConfirmations).
    ///      https://bscscan.com/address/0xB7Ba81dd07885ae7BFD18452B36D3404d7EDD8Ee#code
    string public constant UPDATE_CONFIRMATIONS_SIGNATURE = "updateConfirmations((uint256,uint8)[])";

    // The mainnet OracleReportSanityChecker holds the Accounting Oracle's consolidation limit.
    // https://docs.lido.fi/deployed-contracts/#oracle-contracts
    address public constant ORACLE_REPORT_SANITY_CHECKER = 0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9;

    // The checker gates the setter with this role and defines its ID as the keccak256 hash of its name.
    // https://github.com/lidofinance/core/blob/v4.1.0/contracts/0.8.9/sanity_checks/OracleReportSanityChecker.sol#L196-L197
    bytes32 public constant CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE =
        0x66104568a23709e40729cd6c0b4b24e296898510ab1a757d8d76d8b7bb8ddcab;

    // At 60 million ETH of active stake, (915 - 256) ETH per epoch times 225 epochs gives 148,275 ETH per day.
    // https://research.lido.fi/t/raising-the-consolidation-sanity-limit/12260
    uint256 public constant CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT = 148_275;

    // The proposal returns the net WETH to the Liquidity Observation Lab Committee, which funded the Base pool.
    // https://research.lido.fi/t/misconfiguration-disclosure-ccip-direct-staking-paused-after-a-ccip-fee-change-user-funds-are-safe/12305
    // https://docs.lido.fi/multisigs/committees/
    address public constant LOL_COMMITTEE = 0x87D93d9B2C672bf9c9642d853a8682546a5012B5;

    // The Ethereum receiver holds the WETH from the failed CCIP message.
    // https://docs.lido.fi/deployed-contracts/#ethereum-common-ccip-ds
    address public constant RECEIVER = 0x6F357d53d6bE3238180316BA5F8f11467e164588;

    // The original message identifies this Base CustomSenderReferral proxy as its sender.
    // https://docs.lido.fi/deployed-contracts/#ccip-direct-staking-base-l2
    address public constant BASE_SENDER = 0x328de900860816d29D1367F6903a24D8ed40C997;

    // The failed message embeds the address of the originating Base OraclePool.
    // https://docs.lido.fi/deployed-contracts/#ccip-direct-staking-base-l2
    address public constant BASE_ORACLE_POOL = 0xac143bF41BBA4a8014b4Ef5a5F46b39a36AE40A8;

    // The receiver releases the WETH recorded in destTokenAmounts of MessageFailed (log 230).
    // https://etherscan.io/tx/0xeb9a31b31c4ba5f85db55ddff35c783045587c1bb9d4b84e5fd177bdb332053f
    address public constant ETHEREUM_WETH = 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2;

    // The receiver stores the failed message hash under this ID.
    // https://etherscan.io/tx/0xeb9a31b31c4ba5f85db55ddff35c783045587c1bb9d4b84e5fd177bdb332053f
    bytes32 public constant MESSAGE_ID = 0x190921b5f374b37a7b19fb7826c31969780ef42cd3922f14b285d4a45a364727;

    // CCIP identifies Base as the source chain of the failed sync.
    // https://etherscan.io/tx/0xeb9a31b31c4ba5f85db55ddff35c783045587c1bb9d4b84e5fd177bdb332053f
    uint64 public constant BASE_CHAIN_SELECTOR = 15_971_525_489_660_198_786;

    // The message data preserves the gross amount sent by the pool before fees.
    // https://etherscan.io/tx/0xeb9a31b31c4ba5f85db55ddff35c783045587c1bb9d4b84e5fd177bdb332053f
    uint256 public constant ORIGINAL_AMOUNT = 8_845_052_789_915_419_624;

    // The final 21 bytes of the original message data must match the failed tuple.
    // https://etherscan.io/tx/0xeb9a31b31c4ba5f85db55ddff35c783045587c1bb9d4b84e5fd177bdb332053f
    bytes21 public constant ORIGINAL_DATA_SUFFIX = hex"0000000000000000000000000000000000000186a0";

    // Only the net WETH is recoverable.
    // https://etherscan.io/tx/0xeb9a31b31c4ba5f85db55ddff35c783045587c1bb9d4b84e5fd177bdb332053f
    uint256 public constant RECOVERY_AMOUNT = 8_840_630_263_520_461_915;

    uint256 public constant VOTE_ITEMS_COUNT = 1;

    string public constant ITEM_TITLE =
        "Submit a Dual Governance proposal to decouple Optimism stETH rate updates from oracle reports, lower BNB Chain a.DI bridge confirmations threshold from 3/4 to 2/4, raise Accounting Oracle consolidation sanity limit from 93,375 to 148,275 ETH per day, and recover 8.840630263520461915 WETH to the LOL Committee multisig on Ethereum";
    string internal constant PROPOSAL_METADATA =
        "Decouple Optimism stETH rate updates from oracle reports, lower BNB Chain a.DI bridge confirmations threshold from 3/4 to 2/4, raise Accounting Oracle consolidation sanity limit from 93,375 to 148,275 ETH per day, and recover 8.840630263520461915 WETH to the LOL Committee multisig on Ethereum";

    constructor() OmnibusBase(VOTING) {}

    function getOmnibusCalls() public pure override returns (VoteCall[] memory) {
        return VoteCallsBuilderUtils.create(VOTE_ITEMS_COUNT)
            .submitProposal(ITEM_TITLE, PROPOSAL_METADATA, DUAL_GOVERNANCE, _proposalCalls())
            .getCalls();
    }

    function _proposalCalls() private pure returns (ProposalCallsBuilder memory) {
        return ProposalCallsBuilderUtils.create(1)
            .forward(
                "Forward calls on Aragon Agent 0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c", AGENT, _forwardedCalls()
            );
    }

    function _forwardedCalls() private pure returns (ForwardedCallsBuilder memory) {
        return ForwardedCallsBuilderUtils.create(6)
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
                    (BNB_CHAIN_ID, BNB_CROSS_CHAIN_EXECUTOR, BNB_MESSAGE_GAS_LIMIT, _updateBnbConfirmationsMessage())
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
            .directCall(
                "Recover 8.840630263520461915 WETH from LidoCustomReceiver 0x6F357d53d6bE3238180316BA5F8f11467e164588 to the LOL Committee multisig 0x87D93d9B2C672bf9c9642d853a8682546a5012B5 on Ethereum",
                RECEIVER,
                abi.encodeCall(IRecoveryReceiver.recoverTokens, (_originalMessage(), LOL_COMMITTEE))
            );
    }

    function _originalMessage() private pure returns (IRecoveryReceiver.Any2EVMMessage memory message) {
        message.messageId = MESSAGE_ID;
        message.sourceChainSelector = BASE_CHAIN_SELECTOR;
        message.sender = abi.encode(BASE_SENDER);
        message.data = abi.encodePacked(BASE_ORACLE_POOL, ORIGINAL_AMOUNT, ORIGINAL_DATA_SUFFIX);
        message.destTokenAmounts = new IRecoveryReceiver.EVMTokenAmount[](1);
        message.destTokenAmounts[0] = IRecoveryReceiver.EVMTokenAmount(ETHEREUM_WETH, RECOVERY_AMOUNT);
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
