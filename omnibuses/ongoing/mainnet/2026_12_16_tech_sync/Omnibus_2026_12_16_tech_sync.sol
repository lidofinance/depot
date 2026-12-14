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

// Vote-local fragments for the Base recovery package. The receiver takes a CCIP Any2EVMMessage.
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

interface IWETH {
    function withdraw(uint256 amount) external;
    function deposit() external payable;
    function transfer(address to, uint256 amount) external returns (bool);
}

interface IBasePortal {
    function depositTransaction(
        address to,
        uint256 value,
        uint64 gasLimit,
        bool isCreation,
        bytes calldata data
    ) external payable;
}

interface IBaseMessenger {
    function sendMessage(address target, bytes calldata message, uint32 minGasLimit) external payable;
}

interface IBaseExecutor {
    function receiveFunds() external payable;
    function queue(
        address[] calldata targets,
        uint256[] calldata values,
        string[] calldata signatures,
        bytes[] calldata calldatas,
        bool[] calldata withDelegatecalls
    ) external;
}

contract Omnibus_2026_12_16_tech_sync is OmnibusBase {
    using VoteCallsBuilderUtils for VoteCallsBuilder;
    using DualGovernanceCalls for VoteCallsBuilder;
    using ProposalCallsBuilderUtils for ProposalCallsBuilder;
    using AgentCalls for ProposalCallsBuilder;
    using ForwardedCallsBuilderUtils for ForwardedCallsBuilder;
    using PermissionsCalls for ForwardedCallsBuilder;

    // OmnibusBase reads votes from the mainnet Aragon Voting proxy.
    // https://docs.lido.fi/deployed-contracts/#dao-contracts
    address public constant VOTING = 0x2e59A20f205bB85a89C53f1936454680651E618e;

    // The vote submits both proposals to the mainnet Dual Governance contract.
    // https://docs.lido.fi/deployed-contracts/#dual-governance
    address public constant DUAL_GOVERNANCE = 0xC1db28B3301331277e307FDCfF8DE28242A4486E;

    // The mainnet Aragon Agent forwards item 1 and executes the two privileged calls in item 2.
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

    // The DG Admin Executor receives the recovered WETH and funds the Base deposit.
    // https://docs.lido.fi/deployed-contracts/#dual-governance
    address public constant DG_EXECUTOR = 0x23E0B465633FF5178808F4A75186E2F2F9537021;

    // The Ethereum receiver holds the WETH from the failed CCIP message.
    // https://docs.lido.fi/deployed-contracts/#ethereum-common-ccip-ds
    address public constant RECEIVER = 0x6F357d53d6bE3238180316BA5F8f11467e164588;

    // The original message identifies this Base CustomSenderReferral proxy as its sender.
    // https://docs.lido.fi/deployed-contracts/#ccip-direct-staking-base-l2
    address public constant BASE_SENDER = 0x328de900860816d29D1367F6903a24D8ed40C997;

    // The Base OraclePool receives the recovered WETH.
    // https://docs.lido.fi/deployed-contracts/#ccip-direct-staking-base-l2
    address public constant BASE_ORACLE_POOL = 0xac143bF41BBA4a8014b4Ef5a5F46b39a36AE40A8;

    // The Base Governance Bridge Executor wraps the deposited ETH and transfers the WETH.
    // https://docs.lido.fi/deployed-contracts/#base-part
    address public constant BASE_EXECUTOR = 0x0E37599436974a25dDeEdF795C848d30Af46eaCF;

    // The DG Admin Executor deposits ETH through the Base portal on Ethereum.
    // https://docs.base.org/specifications/reference/base-contracts
    address public constant BASE_PORTAL = 0x49048044D57e1C92A77f79988d21Fa8fAF74E97e;

    // The Agent sends the queue instructions through the Base messenger on Ethereum.
    // https://docs.base.org/specifications/reference/base-contracts
    address public constant BASE_L1_MESSENGER = 0x866E82a600A1414e583f7F13623F1aC5d58b0Afa;

    // The Base executor calls deposit and transfer on the WETH predeploy.
    // https://docs.base.org/specifications/reference/base-contracts
    address public constant BASE_WETH = 0x4200000000000000000000000000000000000006;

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

    // Only the net WETH is recoverable. The DG call value in directCallWithValue is uint96.
    // https://etherscan.io/tx/0xeb9a31b31c4ba5f85db55ddff35c783045587c1bb9d4b84e5fd177bdb332053f
    uint96 public constant RECOVERY_AMOUNT = 8_840_630_263_520_461_915;

    // Item 2.3 sets the Base gas limit for receiveFunds.
    // 2026_12_16_tech_sync.md, item 2.3
    uint64 public constant FUNDING_GAS_LIMIT = 200_000;

    // Item 2.4 sets the minimum gas for the messenger to queue both actions.
    // 2026_12_16_tech_sync.md, item 2.4
    uint32 public constant QUEUE_GAS_LIMIT = 1_000_000;

    uint256 public constant VOTE_ITEMS_COUNT = 2;

    string public constant ITEM_TITLE =
        "Submit a Dual Governance proposal to decouple Optimism stETH rate updates from oracle reports, lower BNB Chain a.DI bridge confirmations threshold from 3/4 to 2/4 and raise Accounting Oracle consolidation sanity limit from 93,375 to 148,275 ETH per day";
    string internal constant PROPOSAL_METADATA =
        "Decouple Optimism stETH rate updates from oracle reports, lower BNB Chain a.DI bridge confirmations threshold from 3/4 to 2/4 and raise Accounting Oracle consolidation sanity limit from 93,375 to 148,275 ETH per day";

    string public constant RECOVERY_TITLE =
        "Submit a Dual Governance proposal to return 8.840630263520461915 WETH to the Base OraclePool via the Base Governance Bridge Executor";
    string internal constant RECOVERY_METADATA =
        "Return 8.840630263520461915 WETH to the Base OraclePool via the Base Governance Bridge Executor";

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
            .submitProposal(RECOVERY_TITLE, RECOVERY_METADATA, DUAL_GOVERNANCE, _baseRecovery())
            .getCalls();
    }

    function _baseRecovery() private pure returns (ProposalCallsBuilder memory) {
        return ProposalCallsBuilderUtils.create(4)
            .executeCall(
                "Recover 8.840630263520461915 WETH from LidoCustomReceiver 0x6F357d53d6bE3238180316BA5F8f11467e164588 to DG Admin Executor 0x23E0B465633FF5178808F4A75186E2F2F9537021 through Aragon Agent 0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c",
                AGENT,
                RECEIVER,
                0,
                abi.encodeCall(IRecoveryReceiver.recoverTokens, (_originalMessage(), DG_EXECUTOR))
            )
            .directCall(
                "Withdraw 8.840630263520461915 WETH from Ethereum WETH 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
                ETHEREUM_WETH,
                abi.encodeCall(IWETH.withdraw, (RECOVERY_AMOUNT))
            )
            .directCallWithValue(
                "Deposit 8.840630263520461915 ETH into Base Governance Bridge Executor 0x0E37599436974a25dDeEdF795C848d30Af46eaCF through Base OptimismPortal 0x49048044D57e1C92A77f79988d21Fa8fAF74E97e",
                BASE_PORTAL,
                RECOVERY_AMOUNT,
                abi.encodeCall(
                    IBasePortal.depositTransaction,
                    (
                        BASE_EXECUTOR,
                        RECOVERY_AMOUNT,
                        FUNDING_GAS_LIMIT,
                        false,
                        abi.encodeCall(IBaseExecutor.receiveFunds, ())
                    )
                )
            )
            .executeCall(
                "Send the wrap and transfer instructions to Base Governance Bridge Executor 0x0E37599436974a25dDeEdF795C848d30Af46eaCF through Aragon Agent 0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c and Base L1Messenger 0x866E82a600A1414e583f7F13623F1aC5d58b0Afa",
                AGENT,
                BASE_L1_MESSENGER,
                0,
                abi.encodeCall(IBaseMessenger.sendMessage, (BASE_EXECUTOR, _baseQueue(), QUEUE_GAS_LIMIT))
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

    function _baseQueue() private pure returns (bytes memory) {
        address[] memory targets = new address[](2);
        targets[0] = BASE_WETH;
        targets[1] = BASE_WETH;
        uint256[] memory values = new uint256[](2);
        values[0] = RECOVERY_AMOUNT;
        bytes[] memory calldatas = new bytes[](2);
        calldatas[0] = abi.encodeCall(IWETH.deposit, ());
        calldatas[1] = abi.encodeCall(IWETH.transfer, (BASE_ORACLE_POOL, RECOVERY_AMOUNT));

        // Both calls carry their selectors, so signatures stay empty. Neither uses delegatecall.
        return abi.encodeCall(IBaseExecutor.queue, (targets, values, new string[](2), calldatas, new bool[](2)));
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
