import { assert } from "chai";
import { rejects } from "node:assert/strict";
import {
  Address,
  concat,
  encodeAbiParameters,
  getAbiItem,
  Hex,
  isAddressEqual,
  keccak256,
  numberToHex,
  parseAbi,
  toFunctionSelector,
} from "viem";

import { AccessControl_ABI } from "@/abi/AccessControl.abi";
import { CrossChainController_ABI } from "@/abi/CrossChainController.abi";
import { OracleReportSanityChecker_ABI } from "@/abi/OracleReportSanityChecker.abi";
import { TokenRateNotifier_ABI } from "@/abi/TokenRateNotifier.abi";
import { contract } from "@/src/contracts";
import { DevRpcClient } from "@/src/network";
import { event, expectedEvents as ev, Omnibus } from "@/src/omnibuses";

// Vote inputs, copied from 2026_12_16_tech_sync.md
const AGENT = "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c";
const STRANGER = "0x0000000000000000000000000000000000000703";

const TOKEN_RATE_NOTIFIER = "0xbe05d12Fd10919F1881125006523452F6aFF791b";
const OP_STACK_TOKEN_RATE_PUSHER = "0xd54c1c6413caac3477AC14b2a80D5398E3c32FfE";

const ETHEREUM_CROSS_CHAIN_CONTROLLER = "0x93559892D3C7F66DE4570132d68b69BD3c369A7C";
const BNB_CROSS_CHAIN_EXECUTOR = "0x8E5175D17f74d1D512de59b2f5d5A5d8177A123d";
const BNB_CROSS_CHAIN_CONTROLLER = "0x40C4464fCa8caCd550C33B39d674fC257966022F";
const ETHEREUM_CHAIN_ID = 1n;
const BNB_CHAIN_ID = 56n;
const BNB_MESSAGE_GAS_LIMIT = 1_200_000n;
const BNB_REQUIRED_CONFIRMATIONS = 2;
const BNB_BRIDGE_ADAPTERS_COUNT = 4;
const UPDATE_CONFIRMATIONS_SIGNATURE = "updateConfirmations((uint256,uint8)[])";

const ORACLE_REPORT_SANITY_CHECKER = "0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9";
const CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE =
  "0x66104568a23709e40729cd6c0b4b24e296898510ab1a757d8d76d8b7bb8ddcab";
const PREVIOUS_CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT = 93_375n;
const CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT = 148_275n;

const ITEM_TITLE =
  "Submit a Dual Governance proposal to decouple Optimism stETH rate updates from oracle reports, lower BNB Chain a.DI bridge confirmations threshold from 3/4 to 2/4 and raise Accounting Oracle consolidation sanity limit from 93,375 to 148,275 ETH per day";

// Bridge provider contracts that log inside `forwardMessage`. The description does not name them:
// they are the emitters observed in the fork receipt, in the order of the a.DI adapters of BNB.
const LINK_TOKEN = "0x514910771AF9Ca656af840dff83E8264EcF986CA";
const CCIP_ON_RAMP = "0xc3423F3FB30857D9C14717b119884b1B63d250b7";
const LAYER_ZERO_SEND_LIBRARY = "0xbB2Ea70C9E858123480642Cf96acbcCE1372dCe1";
const LAYER_ZERO_ENDPOINT = "0x1a44076050125825900e736c501f859c50fE728c";
const HYPERLANE_MAILBOX = "0xc005dc82818d67AF737725bD4bf75435d065D239";
const HYPERLANE_MERKLE_TREE_HOOK = "0x48e6c30B97748d1e2e03bf3e9FbE3890ca5f8CCA";
const HYPERLANE_GAS_PAYMASTER = "0x9e6B1022bE9BBF5aFd152483DAD9b88911bC8611";
const WORMHOLE_CORE = "0x98f3c9e6E3fAce36bAAd05FE09d375Ef1464288B";
const WORMHOLE_RELAYER = "0x27428DD2d3DD32A4D7f7C497eAaa23130d894911";

const contracts = {
  tokenRateNotifier: contract(TokenRateNotifier_ABI, TOKEN_RATE_NOTIFIER, "TokenRateNotifier"),
  crossChainController: contract(CrossChainController_ABI, ETHEREUM_CROSS_CHAIN_CONTROLLER, "CrossChainController"),
  sanityChecker: contract(OracleReportSanityChecker_ABI, ORACLE_REPORT_SANITY_CHECKER, "OracleReportSanityChecker"),
  sanityCheckerRoles: contract(AccessControl_ABI, ORACLE_REPORT_SANITY_CHECKER, "OracleReportSanityChecker"),
};

const bridgeProviders = {
  link: contract(
    parseAbi(["event Transfer(address indexed from, address indexed to, uint256 value)"]),
    LINK_TOKEN,
    "LINK",
  ),
  ccipOnRamp: contract(
    parseAbi([
      "struct Receipt { address issuer; uint32 destGasLimit; uint32 destBytesOverhead; uint256 feeTokenAmount; bytes extraArgs; }",
      "event CCIPMessageSent(uint64 indexed destChainSelector, address indexed sender, bytes32 indexed messageId, address feeToken, uint256 tokenAmountBeforeTokenPoolFees, bytes encodedMessage, Receipt[] receipts, bytes[] verifierBlobs)",
    ]),
    CCIP_ON_RAMP,
    "CCIP OnRamp",
  ),
  layerZeroSendLibrary: contract(
    parseAbi([
      "event ExecutorFeePaid(address executor, uint256 fee)",
      "event DVNFeePaid(address[] requiredDVNs, address[] optionalDVNs, uint256[] fees)",
    ]),
    LAYER_ZERO_SEND_LIBRARY,
    "LayerZero SendUln302",
  ),
  layerZeroEndpoint: contract(
    parseAbi(["event PacketSent(bytes encodedPayload, bytes options, address sendLibrary)"]),
    LAYER_ZERO_ENDPOINT,
    "LayerZero EndpointV2",
  ),
  hyperlaneMailbox: contract(
    parseAbi([
      "event Dispatch(address indexed sender, uint32 indexed destination, bytes32 indexed recipient, bytes message)",
      "event DispatchId(bytes32 indexed messageId)",
    ]),
    HYPERLANE_MAILBOX,
    "Hyperlane Mailbox",
  ),
  hyperlaneMerkleTreeHook: contract(
    parseAbi(["event InsertedIntoTree(bytes32 messageId, uint32 index)"]),
    HYPERLANE_MERKLE_TREE_HOOK,
    "Hyperlane MerkleTreeHook",
  ),
  hyperlaneGasPaymaster: contract(
    parseAbi([
      "event GasPayment(bytes32 indexed messageId, uint32 indexed destinationDomain, uint256 gasAmount, uint256 payment)",
    ]),
    HYPERLANE_GAS_PAYMASTER,
    "Hyperlane InterchainGasPaymaster",
  ),
  wormholeCore: contract(
    parseAbi([
      "event LogMessagePublished(address indexed sender, uint64 sequence, uint32 nonce, bytes payload, uint8 consistencyLevel)",
    ]),
    WORMHOLE_CORE,
    "Wormhole Core",
  ),
  wormholeRelayer: contract(
    parseAbi(["event SendEvent(uint64 indexed sequence, uint256 deliveryQuote, uint256 paymentForExtraReceiverValue)"]),
    WORMHOLE_RELAYER,
    "Wormhole Relayer",
  ),
};

// A dev node reports the notifier's custom error by its selector, a decoding client by its name.
const NO_OBSERVER_TO_REMOVE = new RegExp(`ErrorNoObserverToRemove|${toFunctionSelector("ErrorNoObserverToRemove()")}`);
// The controller reverts with the reason string "2" when the caller is not an approved sender
const CALLER_IS_NOT_APPROVED_SENDER = /reason string '2'|execution reverted: 2(?!\d)/;

const envelopeAbi = [
  {
    type: "tuple",
    components: [
      { name: "nonce", type: "uint256" },
      { name: "origin", type: "address" },
      { name: "destination", type: "address" },
      { name: "originChainId", type: "uint256" },
      { name: "destinationChainId", type: "uint256" },
      { name: "message", type: "bytes" },
    ],
  },
] as const;

const transactionAbi = [
  {
    type: "tuple",
    components: [
      { name: "nonce", type: "uint256" },
      { name: "encodedEnvelope", type: "bytes" },
    ],
  },
] as const;

/** The action set the BNB CrossChainExecutor queues; the calldata carries the arguments only. */
const BNB_MESSAGE = encodeAbiParameters(
  [
    { name: "targets", type: "address[]" },
    { name: "values", type: "uint256[]" },
    { name: "signatures", type: "string[]" },
    { name: "calldatas", type: "bytes[]" },
    { name: "withDelegatecalls", type: "bool[]" },
  ],
  [
    [BNB_CROSS_CHAIN_CONTROLLER],
    [0n],
    [UPDATE_CONFIRMATIONS_SIGNATURE],
    [
      encodeAbiParameters(
        [
          {
            type: "tuple[]",
            components: [
              { name: "chainId", type: "uint256" },
              { name: "requiredConfirmations", type: "uint8" },
            ],
          },
        ],
        [[{ chainId: ETHEREUM_CHAIN_ID, requiredConfirmations: BNB_REQUIRED_CONFIRMATIONS }]],
      ),
    ],
    [false],
  ],
);

/** LayerZero type 3 options with a single `lzReceive` executor option of `gas` and no value. */
function layerZeroReceiveOptions(gas: bigint): Hex {
  return concat(["0x0003", "0x01", "0x0011", "0x01", numberToHex(gas, { size: 16 })]);
}

function bnbEnvelope(nonce: bigint) {
  const envelope = {
    nonce,
    origin: AGENT,
    destination: BNB_CROSS_CHAIN_EXECUTOR,
    originChainId: ETHEREUM_CHAIN_ID,
    destinationChainId: BNB_CHAIN_ID,
    message: BNB_MESSAGE,
  } as const;
  const encoded = encodeAbiParameters(envelopeAbi, [envelope]);
  return { envelope, encoded, id: keccak256(encoded) };
}

function bnbTransaction(nonce: bigint, encodedEnvelope: Hex) {
  const encoded = encodeAbiParameters(transactionAbi, [{ nonce, encodedEnvelope }]);
  return { encoded, id: keccak256(encoded) };
}

interface Observer {
  address: Address;
  kind: number;
}

async function readObservers(client: DevRpcClient): Promise<Observer[]> {
  const length = await client.read(contracts.tokenRateNotifier, "observersLength", []);
  const observers = await Promise.all(
    Array.from({ length: Number(length) }, (_, index) =>
      client.read(contracts.tokenRateNotifier, "observers", [BigInt(index)]),
    ),
  );
  return observers.map(([address, kind]) => ({ address, kind }));
}

function isObserver(observers: Observer[], observer: Address): boolean {
  return observers.some(({ address }) => isAddressEqual(address, observer));
}

async function hasLimitManagerRole(client: DevRpcClient, account: Address): Promise<boolean> {
  return client.read(contracts.sanityCheckerRoles, "hasRole", [
    CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
    account,
  ]);
}

/** The state before the Dual Governance proposal is executed. */
async function checkStateBeforeProposal(client: DevRpcClient) {
  assert.isTrue(
    isObserver(await readObservers(client), OP_STACK_TOKEN_RATE_PUSHER),
    "OpStackTokenRatePusher is not an observer of TokenRateNotifier",
  );
  const limits = await client.read(contracts.sanityChecker, "getOracleReportLimits", []);
  assert.equal(limits.consolidationEthAmountPerDayLimit, PREVIOUS_CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT);
  assert.isFalse(await hasLimitManagerRole(client, AGENT), "Agent holds the limit manager role before the proposal");
}

/** The state the executed proposal leaves on Ethereum; needs no before-state. */
async function checkFinalState(client: DevRpcClient) {
  assert.isFalse(
    isObserver(await readObservers(client), OP_STACK_TOKEN_RATE_PUSHER),
    "OpStackTokenRatePusher is still an observer of TokenRateNotifier",
  );
  await rejects(
    client.simulate(contracts.tokenRateNotifier, "removeObserver", [OP_STACK_TOKEN_RATE_PUSHER], { from: AGENT }),
    NO_OBSERVER_TO_REMOVE,
  );

  // The envelope id depends on its nonce, so the registered envelope is looked up among the issued nonces.
  const envelopeNonce = await client.read(contracts.crossChainController, "getCurrentEnvelopeNonce", []);
  const registered = await Promise.all(
    Array.from({ length: Number(envelopeNonce) }, (_, nonce) =>
      client.read(contracts.crossChainController, "isEnvelopeRegistered", [bnbEnvelope(BigInt(nonce)).id]),
    ),
  );
  assert.equal(
    registered.filter(Boolean).length,
    1,
    "Expected exactly one registered envelope with the BNB confirmations message",
  );

  const limits = await client.read(contracts.sanityChecker, "getOracleReportLimits", []);
  assert.equal(limits.consolidationEthAmountPerDayLimit, CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT);
  assert.isFalse(await hasLimitManagerRole(client, AGENT), "Agent still holds the limit manager role");
  assert.equal(
    await client.read(contracts.sanityChecker, "getRoleMemberCount", [
      CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
    ]),
    0n,
    "The limit manager role has holders",
  );
  // The role was temporary: neither the Agent nor anyone else can move the limit afterwards.
  for (const caller of [AGENT, STRANGER] as const) {
    await rejects(
      client.simulate(
        contracts.sanityChecker,
        "setConsolidationEthAmountPerDayLimit",
        [PREVIOUS_CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT],
        { from: caller },
      ),
      new RegExp(
        `AccessControl: account ${caller.toLowerCase()} is missing role ${CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE}`,
      ),
    );
  }
}

export default Omnibus.create({
  network: "mainnet",
  upgrade: false,

  voteId: undefined,

  testVote: async ({ client, deployment, passOmnibus }) => {
    // The executor resolves the selector from the signature string, which no compiler checks.
    assert.equal(
      toFunctionSelector(UPDATE_CONFIRMATIONS_SIGNATURE),
      toFunctionSelector(getAbiItem({ abi: CrossChainController_ABI, name: "updateConfirmations" })),
    );
    assert.equal(
      await client.read(contracts.sanityChecker, "CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE", []),
      CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
    );
    await checkStateBeforeProposal(client);

    const { voteEvents, voteId } = await passOmnibus();
    voteEvents.item(ITEM_TITLE);
    assert.isTrue(await client.read(deployment.omnibus, "isValidVoteScript", [voteId]));

    // The vote only submits the proposal.
    await checkStateBeforeProposal(client);
  },

  testProposal: async ({ client, passProposals }) => {
    await checkStateBeforeProposal(client);
    const [observersBefore, limitsBefore, envelopeNonceBefore, transactionNonceBefore, bnbAdapters] = await Promise.all(
      [
        readObservers(client),
        client.read(contracts.sanityChecker, "getOracleReportLimits", []),
        client.read(contracts.crossChainController, "getCurrentEnvelopeNonce", []),
        client.read(contracts.crossChainController, "getCurrentTransactionNonce", []),
        client.read(contracts.crossChainController, "getForwarderBridgeAdaptersByChain", [BNB_CHAIN_ID]),
      ],
    );
    // The description does not give the observer kind the notifier logs; it is read before the removal.
    const pusherBefore = observersBefore.find(({ address }) => isAddressEqual(address, OP_STACK_TOKEN_RATE_PUSHER));
    assert.isDefined(pusherBefore, "OpStackTokenRatePusher is not an observer of TokenRateNotifier");
    assert.isTrue(await client.read(contracts.crossChainController, "isSenderApproved", [AGENT]));
    assert.isFalse(await client.read(contracts.crossChainController, "isSenderApproved", [STRANGER]));
    assert.equal(bnbAdapters.length, BNB_BRIDGE_ADAPTERS_COUNT, "BNB bridge adapters count");
    // Only an approved sender can forward a message, so the call has to go through the Agent.
    await rejects(
      client.simulate(
        contracts.crossChainController,
        "forwardMessage",
        [BNB_CHAIN_ID, BNB_CROSS_CHAIN_EXECUTOR, BNB_MESSAGE_GAS_LIMIT, BNB_MESSAGE],
        { from: STRANGER },
      ),
      CALLER_IS_NOT_APPROVED_SENDER,
    );

    const envelope = bnbEnvelope(envelopeNonceBefore);
    const transaction = bnbTransaction(transactionNonceBefore, envelope.encoded);
    const forwardingAttempted = (adapter: (typeof bnbAdapters)[number]) =>
      event(contracts.crossChainController, "TransactionForwardingAttempted", [
        transaction.id,
        envelope.id,
        transaction.encoded,
        BNB_CHAIN_ID,
        adapter.currentChainBridgeAdapter,
        adapter.destinationBridgeAdapter,
        true,
        null,
      ]);
    const [ccipAdapter, layerZeroAdapter, hyperlaneAdapter, wormholeAdapter] = bnbAdapters;

    const [proposal] = (await passProposals()).proposalEvents;
    proposal.call(0, [
      [event(contracts.tokenRateNotifier, "ObserverRemoved", [OP_STACK_TOKEN_RATE_PUSHER, pusherBefore.kind])],
      [
        event(contracts.crossChainController, "EnvelopeRegistered", [envelope.id, envelope.envelope]),
        event(bridgeProviders.link, "Transfer", [ETHEREUM_CROSS_CHAIN_CONTROLLER, CCIP_ON_RAMP, null]),
        event(bridgeProviders.link, "Transfer", [CCIP_ON_RAMP, null, null]),
        event(bridgeProviders.ccipOnRamp, "CCIPMessageSent", [
          null,
          ETHEREUM_CROSS_CHAIN_CONTROLLER,
          null,
          LINK_TOKEN,
          null,
          null,
          null,
          null,
        ]),
        forwardingAttempted(ccipAdapter),
        event(bridgeProviders.layerZeroSendLibrary, "ExecutorFeePaid", [null, null]),
        event(bridgeProviders.layerZeroSendLibrary, "DVNFeePaid", [null, null, null]),
        // the controller events do not carry the gas limit; the LayerZero options do
        event(bridgeProviders.layerZeroEndpoint, "PacketSent", [
          null,
          layerZeroReceiveOptions(BNB_MESSAGE_GAS_LIMIT),
          LAYER_ZERO_SEND_LIBRARY,
        ]),
        forwardingAttempted(layerZeroAdapter),
        event(bridgeProviders.hyperlaneMailbox, "Dispatch", [
          ETHEREUM_CROSS_CHAIN_CONTROLLER,
          Number(BNB_CHAIN_ID),
          null,
          null,
        ]),
        event(bridgeProviders.hyperlaneMailbox, "DispatchId", [null]),
        event(bridgeProviders.hyperlaneMerkleTreeHook, "InsertedIntoTree", [null, null]),
        event(bridgeProviders.hyperlaneGasPaymaster, "GasPayment", [null, Number(BNB_CHAIN_ID), null, null]),
        forwardingAttempted(hyperlaneAdapter),
        event(bridgeProviders.wormholeCore, "LogMessagePublished", [WORMHOLE_RELAYER, null, null, null, null]),
        event(bridgeProviders.wormholeRelayer, "SendEvent", [null, null, null]),
        forwardingAttempted(wormholeAdapter),
      ],
      ev.accessControl.roleGranted(contracts.sanityChecker, {
        role: CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
        to: AGENT,
        sender: AGENT,
      }),
      [
        event(contracts.sanityChecker, "ConsolidationEthAmountPerDayLimitSet", [
          CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT,
        ]),
      ],
      ev.accessControl.roleRevoked(contracts.sanityChecker, {
        role: CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE,
        from: AGENT,
        sender: AGENT,
      }),
    ]);

    // Only the pusher left the observers.
    assert.deepEqual(
      await readObservers(client),
      observersBefore.filter(({ address }) => !isAddressEqual(address, OP_STACK_TOKEN_RATE_PUSHER)),
    );

    assert.equal(
      await client.read(contracts.crossChainController, "getCurrentEnvelopeNonce", []),
      envelopeNonceBefore + 1n,
    );
    assert.equal(
      await client.read(contracts.crossChainController, "getCurrentTransactionNonce", []),
      transactionNonceBefore + 1n,
    );
    assert.isTrue(await client.read(contracts.crossChainController, "isEnvelopeRegistered", [envelope.id]));
    assert.isTrue(await client.read(contracts.crossChainController, "isTransactionForwarded", [transaction.id]));

    // Only the consolidation limit changed among the sanity checker limits.
    assert.deepEqual(await client.read(contracts.sanityChecker, "getOracleReportLimits", []), {
      ...limitsBefore,
      consolidationEthAmountPerDayLimit: CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT,
    });

    await checkFinalState(client);
  },

  testFinalState: async ({ client }) => {
    await checkFinalState(client);
  },
});
