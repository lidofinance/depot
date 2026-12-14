import { assert } from "chai";
import { rejects } from "node:assert/strict";
import {
  Address,
  concat,
  decodeAbiParameters,
  decodeFunctionData,
  encodeAbiParameters,
  encodeFunctionData,
  encodePacked,
  getAbiItem,
  Hex,
  isAddressEqual,
  keccak256,
  Log,
  numberToHex,
  parseAbi,
  parseEventLogs,
  toFunctionSelector,
  TransactionReceipt,
  slice,
} from "viem";

import { AccessControl_ABI } from "@/abi/AccessControl.abi";
import { Agent_ABI } from "@/abi/Agent.abi";
import { CrossChainController_ABI } from "@/abi/CrossChainController.abi";
import { CrossChainExecutor_ABI } from "@/abi/CrossChainExecutor.abi";
import { ERC20_ABI } from "@/abi/ERC20.abi";
import { Executor_ABI } from "@/abi/Executor.abi";
import { Lido_ABI } from "@/abi/Lido.abi";
import { OracleReportSanityChecker_ABI } from "@/abi/OracleReportSanityChecker.abi";
import { StakingRouter_ABI } from "@/abi/StakingRouter.abi";
import { TokenRateNotifier_ABI } from "@/abi/TokenRateNotifier.abi";
import { EvmScriptParser } from "@/src/aragon-votes-tools";
import { contract } from "@/src/contracts";
import { connectL2, DevRpcClient, L2NetworkName, RpcClient, withL2Fork } from "@/src/network";
import {
  event,
  expectedEvents as ev,
  LogCollector,
  Omnibus,
  ProposalEvents,
  readVoteState,
  ReportNotChecked,
} from "@/src/omnibuses";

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
// Gas kept free within that limit for what the gas used on the BNB fork does not show. First, the receive logic
// of a BNB adapter, which the fork does not execute: estimated on BNB at block 138406556, an adapter adds 7,945
// to 9,437 gas to the controller call. Second, the 1/64 of the remaining gas the EVM withholds from a nested
// call: at most about 8,300 at each of the two calls of this delivery, adapter to controller and controller
// to executor.
const BNB_ADAPTER_GAS_RESERVE = 50_000n;
const BNB_REQUIRED_CONFIRMATIONS = 2;
const BNB_PREVIOUS_REQUIRED_CONFIRMATIONS = 3;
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

// ---
// Scenario inputs: what the checks of the changed behaviour act through. The description names none of them.
// ---

// Lido contracts, from https://docs.lido.fi/deployed-contracts/. Accounting is the notifier's TOKEN_RATE_PROVIDER,
// the only caller it accepts a rebase notification from; StakingRevenueSource is the observer that stays.
const LIDO = "0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84";
const ACCOUNTING = "0x23ED611be0e1a820978875C0122F92260804cdDf";
const STAKING_ROUTER = "0xFdDf38947aFB03C621C71b06C9C70bce73f12999";
const STAKING_REVENUE_SOURCE = "0x6220212a33a87Ed7Cc386B67eB2c393974F28C38";
// TokenRateOracle on Optimism, the L2 recipient of a rate push, from the same page
const OPTIMISM_TOKEN_RATE_ORACLE = "0x294ED1f214F4e0ecAE31C3Eae4F04EBB3b36C9d0";
// Optimism contracts on Ethereum that log inside a rate push: the emitters observed in the fork receipt
const OPTIMISM_L1_CROSS_DOMAIN_MESSENGER = "0x25ace71c97B33Cc4729CF772ae268934F7ab5fA1";
const OPTIMISM_PORTAL = "0xbEb5Fc579115071764c7423A4f12eDde41f106Ed";

const ONE_DAY = 86_400n;
const GWEI = 10n ** 9n;
const ETHER = 10n ** 18n;
// A rebase with protocol fees, so that StakingRevenueSource logs its notification; it logs nothing for zero fees.
const REBASE_REWARDS = 100n * ETHER;
const REBASE_FEE_SHARES = 1n * ETHER;

// The checker bounds the validators exited in a day by (exitedEthAmountPerDayLimit + consolidationEthAmountPerDayLimit)
// * 2 ETH, counting 32 ETH for a validator. With exitedEthAmountPerDayLimit of 57,600 that is
// (57,600 + 93,375) * 2 = 301,950 ETH before the proposal and (57,600 + 148,275) * 2 = 411,750 ETH after it.
const PREVIOUS_MAX_EXITED_VALIDATORS_PER_DAY = 9_435n; // 301,920 ETH
const MAX_EXITED_VALIDATORS_PER_DAY = 12_867n; // 411,744 ETH
// The checker bounds the growth of module balances in a day by the consolidation limit plus what activations and
// the annual balance increase limit allow. With no activations the latter is about 2,600 ETH for the 9.6M ETH of
// validators, so the first amount is between the two bounds (about 96,000 and 151,000 ETH) and the second is
// above both.
const CONSOLIDATION_WITHIN_NEW_LIMIT_ONLY = 120_000n * ETHER;
const CONSOLIDATION_ABOVE_NEW_LIMIT = 160_000n * ETHER;

const contracts = {
  lido: contract(Lido_ABI, LIDO, "Lido"),
  stakingRouter: contract(StakingRouter_ABI, STAKING_ROUTER, "StakingRouter"),
  tokenRateNotifier: contract(TokenRateNotifier_ABI, TOKEN_RATE_NOTIFIER, "TokenRateNotifier"),
  crossChainController: contract(CrossChainController_ABI, ETHEREUM_CROSS_CHAIN_CONTROLLER, "CrossChainController"),
  sanityChecker: contract(OracleReportSanityChecker_ABI, ORACLE_REPORT_SANITY_CHECKER, "OracleReportSanityChecker"),
  sanityCheckerRoles: contract(AccessControl_ABI, ORACLE_REPORT_SANITY_CHECKER, "OracleReportSanityChecker"),
};

// The BNB controller runs the same a.DI CrossChainController code as the Ethereum one, so they share the ABI.
// `abi:sync` does not fetch from BNB, so CrossChainExecutor_ABI was generated with `--from-file` from the ABI of
// the verified contract at BNB_CROSS_CHAIN_EXECUTOR, which is not a proxy.
const bnbContracts = {
  crossChainController: contract(CrossChainController_ABI, BNB_CROSS_CHAIN_CONTROLLER, "BNB CrossChainController"),
  crossChainExecutor: contract(CrossChainExecutor_ABI, BNB_CROSS_CHAIN_EXECUTOR, "BNB CrossChainExecutor"),
};

// No ABI of these is checked in; the fragments cover what the scenarios call and match. The pusher function is
// the one the notifier calls on a NoArgs observer; the event signatures hash to the topics of the fork receipt.
const rateObservers = {
  opStackTokenRatePusher: contract(
    parseAbi(["function pushTokenRate()"]),
    OP_STACK_TOKEN_RATE_PUSHER,
    "OpStackTokenRatePusher",
  ),
  stakingRevenueSource: contract(
    parseAbi(["event RevenueAccumulatedInStEth(uint256 stEthAmount, uint256 pendingRevenueStEth)"]),
    STAKING_REVENUE_SOURCE,
    "StakingRevenueSource",
  ),
  optimismMessenger: contract(
    parseAbi([
      "event SentMessage(address indexed target, address sender, bytes message, uint256 messageNonce, uint256 gasLimit)",
      "event SentMessageExtension1(address indexed sender, uint256 value)",
    ]),
    OPTIMISM_L1_CROSS_DOMAIN_MESSENGER,
    "Optimism L1CrossDomainMessenger",
  ),
  optimismPortal: contract(
    parseAbi([
      "event TransactionDeposited(address indexed from, address indexed to, uint256 indexed version, bytes opaqueData)",
    ]),
    OPTIMISM_PORTAL,
    "OptimismPortal",
  ),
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
const EXITED_ETH_AMOUNT_PER_DAY_LIMIT_EXCEEDED = new RegExp(
  `ExitedEthAmountPerDayLimitExceeded|${toFunctionSelector("ExitedEthAmountPerDayLimitExceeded(uint256,uint256)")}`,
);
const INCORRECT_TOTAL_MODULE_VALIDATORS_BALANCE_INCREASE = new RegExp(
  `IncorrectTotalModuleValidatorsBalanceIncrease|${toFunctionSelector("IncorrectTotalModuleValidatorsBalanceIncrease(uint256,uint256)")}`,
);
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

/** An action that sets the confirmations required on BNB for Ethereum; the calldata carries the arguments only. */
function confirmationsUpdate(requiredConfirmations: number) {
  return {
    target: BNB_CROSS_CHAIN_CONTROLLER,
    value: 0n,
    signature: UPDATE_CONFIRMATIONS_SIGNATURE,
    calldata: encodeAbiParameters(
      [
        {
          type: "tuple[]",
          components: [
            { name: "chainId", type: "uint256" },
            { name: "requiredConfirmations", type: "uint8" },
          ],
        },
      ],
      [[{ chainId: ETHEREUM_CHAIN_ID, requiredConfirmations }]],
    ),
    withDelegatecall: false,
  } as const;
}

type BnbAction = ReturnType<typeof confirmationsUpdate>;

/** The message the BNB CrossChainExecutor queues as an action set of the single `action`. */
function actionsSetMessage(action: BnbAction): Hex {
  return encodeAbiParameters(
    [
      { name: "targets", type: "address[]" },
      { name: "values", type: "uint256[]" },
      { name: "signatures", type: "string[]" },
      { name: "calldatas", type: "bytes[]" },
      { name: "withDelegatecalls", type: "bool[]" },
    ],
    [[action.target], [action.value], [action.signature], [action.calldata], [action.withDelegatecall]],
  );
}

/** The single action of the BNB action set and the message that carries it. */
const BNB_ACTION = confirmationsUpdate(BNB_REQUIRED_CONFIRMATIONS);
const BNB_MESSAGE = actionsSetMessage(BNB_ACTION);

// A message the Agent could send after this vote, used to see how BNB treats a message under the new threshold.
// Its action differs from the vote's, which `readBnbDelivery` recognises by content; it is queued inside a
// snapshot and never executed.
const BNB_LATER_ACTION = confirmationsUpdate(BNB_PREVIOUS_REQUIRED_CONFIRMATIONS);
const BNB_LATER_MESSAGE = actionsSetMessage(BNB_LATER_ACTION);

/** LayerZero type 3 options with a single `lzReceive` executor option of `gas` and no value. */
function layerZeroReceiveOptions(gas: bigint): Hex {
  return concat(["0x0003", "0x01", "0x0011", "0x01", numberToHex(gas, { size: 16 })]);
}

function bnbEnvelope(nonce: bigint, message: Hex = BNB_MESSAGE) {
  const envelope = {
    nonce,
    origin: AGENT,
    destination: BNB_CROSS_CHAIN_EXECUTOR,
    originChainId: ETHEREUM_CHAIN_ID,
    destinationChainId: BNB_CHAIN_ID,
    message,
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

// ---
// Scenarios: what the changed settings do, beyond the state they leave
// ---

/** The logs of one rate push: the pusher's message to the Optimism TokenRateOracle through the L1 messenger. */
function optimismRatePush() {
  const { optimismMessenger, optimismPortal } = rateObservers;
  return [
    event(optimismPortal, "TransactionDeposited", [null, null, null, null]),
    event(optimismMessenger, "SentMessage", [OPTIMISM_TOKEN_RATE_ORACLE, OP_STACK_TOKEN_RATE_PUSHER, null, null, null]),
    event(optimismMessenger, "SentMessageExtension1", [OP_STACK_TOKEN_RATE_PUSHER, 0n]),
  ];
}

/** The log of the observer that stays; a failed observer would leave the notifier's PushTokenRateFailed instead. */
function revenueSourceNotified() {
  return event(rateObservers.stakingRevenueSource, "RevenueAccumulatedInStEth", [null, null]);
}

/**
 * Notifies TokenRateNotifier of a token rebase the way Accounting does at the end of an oracle report and returns
 * the logs. The notification is rolled back. It covers the notifier and its observers; the report that leads to
 * the call is not run.
 */
async function notifyOfTokenRebase(client: DevRpcClient): Promise<Log[]> {
  assert.isTrue(
    isAddressEqual(await client.read(contracts.tokenRateNotifier, "TOKEN_RATE_PROVIDER", []), ACCOUNTING),
    "Accounting is not the token rate provider of TokenRateNotifier",
  );
  return client.withSnapshot(async () => {
    const [totalShares, totalPooledEther, timestamp] = await Promise.all([
      client.read(contracts.lido, "getTotalShares", []),
      client.read(contracts.lido, "getTotalPooledEther", []),
      client.getChainTime(),
    ]);
    await client.impersonate(ACCOUNTING, ETHER);
    const receipt = await client.write(
      contracts.tokenRateNotifier,
      "handlePostTokenRebase",
      [
        BigInt(timestamp),
        ONE_DAY,
        totalShares,
        totalPooledEther,
        totalShares + REBASE_FEE_SHARES,
        totalPooledEther + REBASE_REWARDS,
        REBASE_FEE_SHARES,
      ],
      { from: ACCOUNTING },
    );
    await client.stopImpersonating(ACCOUNTING);
    return receipt.logs;
  });
}

/** Runs the checker's exited validators check, as the oracle report does, for a report covering one day. */
async function checkExitedValidators(client: DevRpcClient, count: bigint) {
  await client.read(contracts.sanityChecker, "checkExitedValidatorsCount", [count, ONE_DAY]);
}

/**
 * Runs the checker's validator balances check, as the oracle report does, for a report covering one day in which
 * `amount` moved from the largest staking module to the next one and nothing else changed: the same total, no
 * deposits, nothing pending. The balances are the ones the last report stored.
 */
async function checkConsolidationAcrossModules(client: DevRpcClient, amount: bigint) {
  // Until the first report after the migration the checker skips the modules' part of the check.
  assert.isTrue(await client.read(contracts.sanityChecker, "isPostMigrationFirstReportDone", []));
  const moduleIds = await client.read(contracts.stakingRouter, "getStakingModuleIds", []);
  const balances = await Promise.all(
    moduleIds.map(async (id) => {
      const [validatorsBalanceGwei] = await client.read(contracts.stakingRouter, "getStakingModuleStateAccounting", [
        id,
      ]);
      return validatorsBalanceGwei * GWEI;
    }),
  );
  const [from, to] = balances
    .map((_, index) => index)
    .sort((a, b) => (balances[a] === balances[b] ? 0 : balances[a] > balances[b] ? -1 : 1));
  // The checker counts the growth of a module only against a balance stored for it.
  assert.isTrue(balances[from] >= amount && balances[to] > 0n, "Staking modules cannot stage the consolidation");
  const total = balances.reduce((sum, balance) => sum + balance, 0n);
  const reported = balances.map((balance, index) => {
    return index === from ? balance - amount : index === to ? balance + amount : balance;
  });
  await client.read(contracts.sanityChecker, "checkModuleAndCLBalancesChangeRates", [
    moduleIds,
    reported,
    total,
    0n,
    total,
    0n,
    0n,
    ONE_DAY,
  ]);
}

/** What the settings the proposal changes do before it is executed. */
async function checkBehaviourBeforeProposal(client: DevRpcClient) {
  // 1.1.1: a rebase notification pushes the rate to Optimism, within the report transaction.
  const rebaseLogs = new LogCollector(await notifyOfTokenRebase(client));
  rebaseLogs.assertEvents([...optimismRatePush(), revenueSourceNotified()]);
  rebaseLogs.assertNothingLeft();

  // 1.1.4: the checks of a report bind at the previous limit.
  await checkExitedValidators(client, PREVIOUS_MAX_EXITED_VALIDATORS_PER_DAY);
  await rejects(
    checkExitedValidators(client, PREVIOUS_MAX_EXITED_VALIDATORS_PER_DAY + 1n),
    EXITED_ETH_AMOUNT_PER_DAY_LIMIT_EXCEEDED,
  );
  for (const amount of [CONSOLIDATION_WITHIN_NEW_LIMIT_ONLY, CONSOLIDATION_ABOVE_NEW_LIMIT]) {
    await rejects(checkConsolidationAcrossModules(client, amount), INCORRECT_TOTAL_MODULE_VALIDATORS_BALANCE_INCREASE);
  }
}

/** What the settings the proposal changed do after it is executed; needs no before-state. */
async function checkBehaviourAfterProposal(client: DevRpcClient) {
  // 1.1.1: a rebase notification no longer reaches Optimism, and the remaining observer is still notified.
  const rebaseLogs = new LogCollector(await notifyOfTokenRebase(client));
  rebaseLogs.assertEvents([revenueSourceNotified()]);
  rebaseLogs.assertNothingLeft();
  // The rate now reaches Optimism by a push of its own, which anyone can send.
  const pushLogs = new LogCollector(
    await client.withSnapshot(async () => {
      await client.impersonate(STRANGER, ETHER);
      const receipt = await client.write(rateObservers.opStackTokenRatePusher, "pushTokenRate", [], {
        from: STRANGER,
      });
      await client.stopImpersonating(STRANGER);
      return receipt.logs;
    }),
  );
  pushLogs.assertEvents(optimismRatePush());
  pushLogs.assertNothingLeft();

  // 1.1.4: the checks of a report bind at the new limit: what the previous one stopped passes, up to the new bound.
  await checkExitedValidators(client, PREVIOUS_MAX_EXITED_VALIDATORS_PER_DAY + 1n);
  await checkExitedValidators(client, MAX_EXITED_VALIDATORS_PER_DAY);
  await rejects(
    checkExitedValidators(client, MAX_EXITED_VALIDATORS_PER_DAY + 1n),
    EXITED_ETH_AMOUNT_PER_DAY_LIMIT_EXCEEDED,
  );
  await checkConsolidationAcrossModules(client, CONSOLIDATION_WITHIN_NEW_LIMIT_ONLY);
  await rejects(
    checkConsolidationAcrossModules(client, CONSOLIDATION_ABOVE_NEW_LIMIT),
    INCORRECT_TOTAL_MODULE_VALIDATORS_BALANCE_INCREASE,
  );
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

/**
 * The state the executed proposal leaves on Ethereum; needs no before-state.
 * Returns the id of the envelope with the BNB message, for the checks of its delivery.
 */
async function checkFinalState(client: DevRpcClient): Promise<{ bnbEnvelopeId: Hex }> {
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
  const envelopeIds = Array.from({ length: Number(envelopeNonce) }, (_, nonce) => bnbEnvelope(BigInt(nonce)).id);
  const registered = await Promise.all(
    envelopeIds.map((id) => client.read(contracts.crossChainController, "isEnvelopeRegistered", [id])),
  );
  const registeredIds = envelopeIds.filter((_, index) => registered[index]);
  assert.lengthOf(registeredIds, 1, "Expected exactly one registered envelope with the BNB confirmations message");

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

  await checkBehaviourAfterProposal(client);
  return { bnbEnvelopeId: registeredIds[0] };
}

// ---
// BNB: what the forwarded message does after the bridges deliver it
// ---

// IExecutorBase.ActionsSetState and ICrossChainReceiver.EnvelopeState
const ACTIONS_SET_STATE = { Queued: 0, Executed: 1, Canceled: 2, Expired: 3 } as const;
const ENVELOPE_STATE = { None: 0, Confirmed: 1, Delivered: 2 } as const;

interface ForwardedTransaction {
  transactionId: Hex;
  envelopeId: Hex;
  encodedTransaction: Hex;
  /** The BNB adapter each Ethereum forwarder addressed, in the forwarding order. */
  destinationAdapters: Address[];
}

/**
 * The transaction the Ethereum controller handed to every BNB adapter, read from the proposal receipt.
 * The BNB check delivers these emitted bytes, not a copy rebuilt from the description: rebuilt bytes would
 * only test the description against itself.
 */
function readForwardedTransaction(receipt: TransactionReceipt): ForwardedTransaction {
  const forwarded = parseEventLogs({
    abi: CrossChainController_ABI,
    eventName: "TransactionForwardingAttempted",
    logs: receipt.logs,
  }).filter(({ address, args }) => {
    return isAddressEqual(address, ETHEREUM_CROSS_CHAIN_CONTROLLER) && args.destinationChainId === BNB_CHAIN_ID;
  });
  assert.lengthOf(forwarded, BNB_BRIDGE_ADAPTERS_COUNT, "Forwarding attempts to BNB");
  const [{ args }] = forwarded;
  for (const { args: other } of forwarded) {
    assert.equal(other.encodedTransaction, args.encodedTransaction, "Every BNB adapter got the same transaction");
  }
  return {
    transactionId: args.transactionId,
    envelopeId: args.envelopeId,
    encodedTransaction: args.encodedTransaction,
    destinationAdapters: forwarded.map(({ args: { destinationBridgeAdapter } }) => destinationBridgeAdapter),
  };
}

/**
 * Delivers the forwarded transaction on a BNB fork, as each receiver adapter would after its bridge relays it,
 * and executes the queued action set. Covers the BNB controller and executor; the bridges are assumed to relay
 * the bytes unchanged and are not simulated.
 */
async function checkBnbDeliveryOnFork(forwarded: ForwardedTransaction, notChecked: ReportNotChecked) {
  await withL2Fork("bnb", "BNB delivery and execution of the confirmations update", notChecked, (client) =>
    deliverAndExecuteOnBnb(client, forwarded),
  );
}

async function deliverAndExecuteOnBnb(
  client: DevRpcClient<L2NetworkName>,
  { transactionId, envelopeId, encodedTransaction, destinationAdapters }: ForwardedTransaction,
) {
  const { crossChainController, crossChainExecutor } = bnbContracts;
  const receivers = await client.read(crossChainController, "getReceiverBridgeAdaptersByChain", [ETHEREUM_CHAIN_ID]);
  // A bridge delivers to the adapter its Ethereum forwarder addresses, and the BNB controller counts a confirmation
  // only from its own receiver adapters. Unless the two sets are the same, the fork would confirm from adapters
  // the real bridges never reach. The transaction is then delivered from the addressed adapters.
  assert.sameMembers(
    destinationAdapters.map((adapter) => adapter.toLowerCase()),
    receivers.map((adapter) => adapter.toLowerCase()),
    "The BNB adapters the Ethereum forwarders address are not the BNB controller's receiver adapters for Ethereum",
  );
  const configBefore = await client.read(crossChainController, "getConfigurationByChain", [ETHEREUM_CHAIN_ID]);
  assert.equal(configBefore.requiredConfirmation, BNB_PREVIOUS_REQUIRED_CONFIRMATIONS);
  const actionsSetId = await client.read(crossChainExecutor, "getActionsSetCount", []);
  // The fork reads the delivery status the way the live check does, at each of its stages.
  assert.deepEqual(await readBnbDelivery(client, envelopeId), { status: "not delivered" });

  for (const [index, adapter] of destinationAdapters.entries()) {
    const confirmations = index + 1;
    const receipt = await receiveOnBnb(client, adapter, encodedTransaction);

    const expectedEvents = [
      event(crossChainController, "TransactionReceived", [
        transactionId,
        envelopeId,
        ETHEREUM_CHAIN_ID,
        null,
        adapter,
        confirmations,
      ]),
    ];
    // The threshold the message lowers still applies to the message itself.
    const delivers = confirmations === BNB_PREVIOUS_REQUIRED_CONFIRMATIONS;
    if (delivers) {
      expectedEvents.push(
        event(crossChainExecutor, "MessageReceived", [AGENT, ETHEREUM_CHAIN_ID, BNB_MESSAGE]),
        event(crossChainExecutor, "ActionsSetQueued", [
          actionsSetId,
          [BNB_ACTION.target],
          [BNB_ACTION.value],
          [BNB_ACTION.signature],
          [BNB_ACTION.calldata],
          [BNB_ACTION.withDelegatecall],
          null,
        ]),
        // the controller catches a failed delivery and reports it here instead of reverting
        event(crossChainController, "EnvelopeDeliveryAttempted", [envelopeId, null, true]),
      );
      // A bridge runs its adapter's receive logic and this controller call within BNB_MESSAGE_GAS_LIMIT. The
      // adapter's part is not executed here, so the check keeps BNB_ADAPTER_GAS_RESERVE free for it. It asks
      // only that the limit is enough, not for a safety factor on top. The measured gas also counts the cost
      // of a top-level transaction (about 30,000), which a bridge does not pay within the limit.
      assert.isTrue(
        receipt.gasUsed + BNB_ADAPTER_GAS_RESERVE <= BNB_MESSAGE_GAS_LIMIT,
        `Delivery used ${receipt.gasUsed} gas, which leaves less than ${BNB_ADAPTER_GAS_RESERVE} of the ` +
          `${BNB_MESSAGE_GAS_LIMIT} gas limit for the adapter`,
      );
    }
    const logs = new LogCollector(receipt.logs);
    logs.assertEvents(expectedEvents);
    logs.assertNothingLeft();

    assert.equal(
      await client.read(crossChainController, "getEnvelopeState", [envelopeId]),
      confirmations < BNB_PREVIOUS_REQUIRED_CONFIRMATIONS ? ENVELOPE_STATE.None : ENVELOPE_STATE.Delivered,
      `Envelope state after ${confirmations} confirmations`,
    );
    assert.equal(
      await client.read(crossChainExecutor, "getActionsSetCount", []),
      confirmations < BNB_PREVIOUS_REQUIRED_CONFIRMATIONS ? actionsSetId : actionsSetId + 1n,
      `Action sets after ${confirmations} confirmations`,
    );
  }

  assert.deepInclude(await readBnbDelivery(client, envelopeId), { status: "queued", actionsSetId });
  const { executionTime } = await client.read(crossChainExecutor, "getActionsSetById", [actionsSetId]);
  if (executionTime > BigInt(await client.getChainTime())) {
    await client.setTime(executionTime);
  }
  // Anyone can execute a queued action set.
  await client.impersonate(STRANGER, 10n ** 18n);
  const receipt = await client.write(crossChainExecutor, "execute", [actionsSetId], { from: STRANGER });
  await client.stopImpersonating(STRANGER);
  const logs = new LogCollector(receipt.logs);
  logs.assertEvents([
    event(crossChainController, "ConfirmationsUpdated", [BNB_REQUIRED_CONFIRMATIONS, ETHEREUM_CHAIN_ID]),
    event(crossChainExecutor, "ActionsSetExecuted", [actionsSetId, STRANGER, null]),
  ]);
  logs.assertNothingLeft();

  assert.deepEqual(await readBnbDelivery(client, envelopeId), { status: "executed", actionsSetId });
  assert.deepEqual(await client.read(crossChainController, "getConfigurationByChain", [ETHEREUM_CHAIN_ID]), {
    ...configBefore,
    requiredConfirmation: BNB_REQUIRED_CONFIRMATIONS,
  });
  assert.deepEqual(
    await client.read(crossChainController, "getReceiverBridgeAdaptersByChain", [ETHEREUM_CHAIN_ID]),
    receivers,
    "BNB receiver adapters changed",
  );

  await checkDeliveryByTwoConfirmations(client, destinationAdapters, encodedTransaction);
}

/** Hands the transaction to the BNB controller as the receiver `adapter` does once its bridge has relayed it. */
async function receiveOnBnb(client: DevRpcClient<L2NetworkName>, adapter: Address, encodedTransaction: Hex) {
  await client.impersonate(adapter, ETHER);
  const receipt = await client.write(
    bnbContracts.crossChainController,
    "receiveCrossChainMessage",
    [encodedTransaction, ETHEREUM_CHAIN_ID],
    { from: adapter },
  );
  await client.stopImpersonating(adapter);
  return receipt;
}

/**
 * What the lowered threshold does to the next message from Ethereum: any two of the adapters deliver it, one
 * adapter does not, and the adapters that come later change nothing. Each case is rolled back.
 */
async function checkDeliveryByTwoConfirmations(
  client: DevRpcClient<L2NetworkName>,
  adapters: Address[],
  voteTransaction: Hex,
) {
  const { crossChainController, crossChainExecutor } = bnbContracts;
  // The later message takes the nonces that follow the vote's transaction and envelope.
  const [{ nonce: transactionNonce, encodedEnvelope }] = decodeAbiParameters(transactionAbi, voteTransaction);
  const [{ nonce: envelopeNonce }] = decodeAbiParameters(envelopeAbi, encodedEnvelope);
  const envelope = bnbEnvelope(envelopeNonce + 1n, BNB_LATER_MESSAGE);
  const transaction = bnbTransaction(transactionNonce + 1n, envelope.encoded);
  const actionsSetId = await client.read(crossChainExecutor, "getActionsSetCount", []);

  const received = (adapter: Address, confirmations: number) =>
    event(crossChainController, "TransactionReceived", [
      transaction.id,
      envelope.id,
      ETHEREUM_CHAIN_ID,
      null,
      adapter,
      confirmations,
    ]);
  const assertDelivery = async (delivered: boolean, stage: string) => {
    assert.equal(
      await client.read(crossChainController, "getEnvelopeState", [envelope.id]),
      delivered ? ENVELOPE_STATE.Delivered : ENVELOPE_STATE.None,
      `Envelope state ${stage}`,
    );
    assert.equal(
      await client.read(crossChainExecutor, "getActionsSetCount", []),
      delivered ? actionsSetId + 1n : actionsSetId,
      `Action sets ${stage}`,
    );
  };
  const receive = async (adapter: Address, expectedEvents: ReturnType<typeof event>[]) => {
    const logs = new LogCollector((await receiveOnBnb(client, adapter, transaction.encoded)).logs);
    logs.assertEvents(expectedEvents);
    logs.assertNothingLeft();
  };

  const pairs = adapters.flatMap((first, index) => adapters.slice(index + 1).map((second) => [first, second] as const));
  assert.lengthOf(pairs, 6, "Pairs of the BNB adapters");
  for (const [pairIndex, [first, second]] of pairs.entries()) {
    await client.withSnapshot(async () => {
      const pair = `adapters ${first} and ${second}`;
      await assertDelivery(false, `before ${pair}`);

      await receive(first, [received(first, 1)]);
      await assertDelivery(false, `after the first of ${pair}`);
      if (pairIndex === 0) {
        // A confirmation counts once for an adapter: its repeat logs nothing and delivers nothing.
        await receive(first, []);
        await assertDelivery(false, `after the repeat by the first of ${pair}`);
      }

      await receive(second, [
        received(second, BNB_REQUIRED_CONFIRMATIONS),
        event(crossChainExecutor, "MessageReceived", [AGENT, ETHEREUM_CHAIN_ID, BNB_LATER_MESSAGE]),
        event(crossChainExecutor, "ActionsSetQueued", [
          actionsSetId,
          [BNB_LATER_ACTION.target],
          [BNB_LATER_ACTION.value],
          [BNB_LATER_ACTION.signature],
          [BNB_LATER_ACTION.calldata],
          [BNB_LATER_ACTION.withDelegatecall],
          null,
        ]),
        event(crossChainController, "EnvelopeDeliveryAttempted", [envelope.id, null, true]),
      ]);
      await assertDelivery(true, `after ${pair}`);

      if (pairIndex === 0) {
        // The adapters that come after the delivery are counted and queue nothing more.
        const late = adapters.filter((adapter) => adapter !== first && adapter !== second);
        for (const [lateIndex, adapter] of late.entries()) {
          await receive(adapter, [received(adapter, BNB_REQUIRED_CONFIRMATIONS + 1 + lateIndex)]);
          await assertDelivery(true, `after late adapter ${adapter}`);
        }
      }
    });
  }
}

type BnbDelivery =
  | { status: "not delivered" }
  | { status: "queued"; actionsSetId: bigint; executableUntil: bigint }
  | { status: "executed"; actionsSetId: bigint };

/**
 * Where the delivery of the envelope stands on BNB. Fails for a failed delivery, for an expired or cancelled
 * action set and for an executed one that left another confirmations threshold.
 */
async function readBnbDelivery(client: RpcClient<L2NetworkName>, envelopeId: Hex): Promise<BnbDelivery> {
  const { crossChainController, crossChainExecutor } = bnbContracts;
  const envelopeState = await client.read(crossChainController, "getEnvelopeState", [envelopeId]);
  if (envelopeState === ENVELOPE_STATE.None) {
    return { status: "not delivered" };
  }
  // The controller catches a failed delivery and leaves the envelope confirmed, which queues nothing.
  assert.equal(
    envelopeState,
    ENVELOPE_STATE.Delivered,
    `The BNB delivery of envelope ${envelopeId} failed; anyone can retry it with deliverEnvelope`,
  );

  // The executor does not record which envelope queued an action set, so the set is recognised by its content.
  // A second set with the same content would make that ambiguous and fails the check.
  const count = await client.read(crossChainExecutor, "getActionsSetCount", []);
  const actionsSetIds = Array.from({ length: Number(count) }, (_, id) => BigInt(id));
  const actionsSets = await Promise.all(
    actionsSetIds.map((id) => client.read(crossChainExecutor, "getActionsSetById", [id])),
  );
  const matching = actionsSetIds.filter((id) => isConfirmationsUpdate(actionsSets[Number(id)]));
  assert.lengthOf(matching, 1, "BNB action sets with the confirmations update of the delivered envelope");
  const [actionsSetId] = matching;

  const state = await client.read(crossChainExecutor, "getCurrentState", [actionsSetId]);
  if (state === ACTIONS_SET_STATE.Queued) {
    const gracePeriod = await client.read(crossChainExecutor, "getGracePeriod", []);
    return {
      status: "queued",
      actionsSetId,
      executableUntil: actionsSets[Number(actionsSetId)].executionTime + gracePeriod,
    };
  }
  assert.equal(state, ACTIONS_SET_STATE.Executed, `BNB action set ${actionsSetId} is expired or cancelled`);
  const config = await client.read(crossChainController, "getConfigurationByChain", [ETHEREUM_CHAIN_ID]);
  assert.equal(config.requiredConfirmation, BNB_REQUIRED_CONFIRMATIONS);
  return { status: "executed", actionsSetId };
}

/**
 * The live BNB chain after the vote is enacted, followed by the envelope the Ethereum controller registered.
 * Delivery is asynchronous: until the message is delivered and its action set executed, BNB has no final state
 * to check, and the check is reported as not run.
 */
async function checkBnbLiveState(envelopeId: Hex, notChecked: ReportNotChecked) {
  const check = "the confirmations update on the live BNB chain";
  const client = await connectL2("bnb", check, notChecked);
  if (client === null) {
    return;
  }
  const delivery = await readBnbDelivery(client, envelopeId);
  if (delivery.status === "not delivered") {
    notChecked(check, "The message is not delivered to BNB yet: rerun once the bridges have delivered it.");
  }
  if (delivery.status === "queued") {
    const until = new Date(Number(delivery.executableUntil) * 1000).toISOString();
    notChecked(
      check,
      `Action set ${delivery.actionsSetId} is queued and anyone can execute it until ${until}: rerun once it is executed.`,
    );
  }
}

interface ActionsSet {
  targets: readonly Address[];
  values: readonly bigint[];
  signatures: readonly string[];
  calldatas: readonly Hex[];
  withDelegatecalls: readonly boolean[];
}

function isConfirmationsUpdate(actionsSet: ActionsSet): boolean {
  return (
    actionsSet.targets.length === 1 &&
    isAddressEqual(actionsSet.targets[0], BNB_ACTION.target) &&
    actionsSet.values[0] === BNB_ACTION.value &&
    actionsSet.signatures[0] === BNB_ACTION.signature &&
    actionsSet.calldatas[0].toLowerCase() === BNB_ACTION.calldata.toLowerCase() &&
    actionsSet.withDelegatecalls[0] === BNB_ACTION.withDelegatecall
  );
}

// Item 2. The calldata hash includes the complete failed CCIP message, all four values and the DG metadata.
const RECOVERY_TITLE =
  "Submit a Dual Governance proposal to return 8.840630263520461915 WETH to the Base OraclePool via the Base Governance Bridge Executor";
const RECOVERY_CALLDATA_HASH = "0x79cf292133e95ee69255300ae444c9a24450361d933f55c5ff81f12f15333303";
const MESSAGE_ID = "0x190921b5f374b37a7b19fb7826c31969780ef42cd3922f14b285d4a45a364727";
const FAILED_MESSAGE_HASH = "0x63b94c1d40b101116985e7765891aab744b9f51e734b376581d36004c26c73cc";
const CLEARED_MESSAGE_HASH = "0x0000000000000000000000000000000000000000000000000000000000000000";
// MessageFailed, log 230 of https://etherscan.io/tx/0xeb9a31b31c4ba5f85db55ddff35c783045587c1bb9d4b84e5fd177bdb332053f
const FAILED_MESSAGE_BLOCK = 26_610_074n;
const RECOVERY_AMOUNT = 8_840_630_263_520_461_915n;
const DG_EXECUTOR = "0x23E0B465633FF5178808F4A75186E2F2F9537021";
const RECEIVER = "0x6F357d53d6bE3238180316BA5F8f11467e164588";
const ETHEREUM_WETH = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2";
const BASE_PORTAL = "0x49048044D57e1C92A77f79988d21Fa8fAF74E97e";
const BASE_L1_MESSENGER = "0x866E82a600A1414e583f7F13623F1aC5d58b0Afa";
// https://docs.base.org/specifications/reference/base-contracts
const BASE_L2_MESSENGER = "0x4200000000000000000000000000000000000007";
const BASE_EXECUTOR = "0x0E37599436974a25dDeEdF795C848d30Af46eaCF";
const BASE_WETH = "0x4200000000000000000000000000000000000006";
const BASE_ORACLE_POOL = "0xac143bF41BBA4a8014b4Ef5a5F46b39a36AE40A8";
const FUNDING_GAS_LIMIT = 200_000n;
const QUEUE_GAS_LIMIT = 1_000_000;

const BASE_SENDER = "0x328de900860816d29D1367F6903a24D8ed40C997";
// https://docs.lido.fi/deployed-contracts/#base-part
const BASE_WSTETH = "0xc1CBa3fCea344f92D9239c08C0568f6F2F0ee452";
// https://docs.lido.fi/deployed-contracts/#ccip-direct-staking-base-l2
const BASE_CRE_RECEIVER = "0x09BdB4E8BA68d245DCb1c6fbEb1e4f13b57cc69A";
const BASE_SYNC_TRIGGER = "0x871a5cddE9813627Ff37A2895A0c9B117A664622";

// CCIPDefensiveReceiverUpgradeable and the Base bridge interfaces used by the recovery package.
const recovery = {
  agent: contract(Agent_ABI, AGENT, "Agent"),
  executor: contract(Executor_ABI, DG_EXECUTOR, "AdminExecutor"),
  receiver: contract(
    parseAbi([
      "function getFailedMessageHash(bytes32 messageId) view returns (bytes32)",
      "event TokensRecovered(bytes32 indexed messageId)",
    ]),
    RECEIVER,
    "LidoCustomReceiver",
  ),
  weth: contract(
    [...ERC20_ABI, ...parseAbi(["event Withdrawal(address indexed src, uint256 wad)"])],
    ETHEREUM_WETH,
    "WETH",
  ),
  portal: contract(rateObservers.optimismPortal.abi, BASE_PORTAL, "Base OptimismPortal"),
  messenger: contract(
    [
      ...rateObservers.optimismMessenger.abi,
      ...parseAbi([
        "function PORTAL() view returns (address)",
        "function OTHER_MESSENGER() view returns (address)",
        "function messageNonce() view returns (uint256)",
        "function baseGas(bytes message, uint32 minGasLimit) view returns (uint64)",
        "function sendMessage(address target, bytes message, uint32 minGasLimit) payable",
      ]),
    ],
    BASE_L1_MESSENGER,
    "Base L1CrossDomainMessenger",
  ),
};

// Both executors implement IExecutorBase. Base's OptimismBridgeExecutor also exposes queue directly.
const baseExecutorAbi = [
  ...CrossChainExecutor_ABI,
  ...parseAbi(["function queue(address[], uint256[], string[], bytes[], bool[])"]),
] as const;
const baseWethAbi = [
  ...ERC20_ABI,
  ...parseAbi(["function deposit() payable", "event Deposit(address indexed dst, uint256 wad)"]),
] as const;
const baseActions = [
  [BASE_WETH, BASE_WETH],
  [RECOVERY_AMOUNT, 0n],
  ["", ""],
  [
    encodeFunctionData({ abi: baseWethAbi, functionName: "deposit" }),
    encodeFunctionData({ abi: baseWethAbi, functionName: "transfer", args: [BASE_ORACLE_POOL, RECOVERY_AMOUNT] }),
  ],
  [false, false],
] as const;
const baseQueue = encodeFunctionData({ abi: baseExecutorAbi, functionName: "queue", args: baseActions });

const baseContracts = {
  executor: contract(baseExecutorAbi, BASE_EXECUTOR, "Base Governance Bridge Executor"),
  messenger: contract(
    parseAbi([
      "event RelayedMessage(bytes32 indexed msgHash)",
      "function OTHER_MESSENGER() view returns (address)",
      "function successfulMessages(bytes32) view returns (bool)",
      "function failedMessages(bytes32) view returns (bool)",
    ]),
    BASE_L2_MESSENGER,
    "Base L2CrossDomainMessenger",
  ),
  weth: contract(baseWethAbi, BASE_WETH, "Base WETH"),
  wsteth: contract(ERC20_ABI, BASE_WSTETH, "Base wstETH"),
  sender: contract(parseAbi(["function getOraclePool() view returns (address)"]), BASE_SENDER, "Base CustomSender"),
  pool: contract(parseAbi(["function TOKEN_IN() view returns (address)"]), BASE_ORACLE_POOL, "Base OraclePool"),
  cre: contract(
    parseAbi(["function isCallAllowed(address,bytes4) view returns (bool)"]),
    BASE_CRE_RECEIVER,
    "Base CRE Receiver",
  ),
  trigger: contract(
    parseAbi([
      "function getForwarder() view returns (address)",
      "function getDelay() view returns (uint48)",
      "function getAmounts() view returns (uint128,uint128)",
      "function getLastExecution() view returns (uint48)",
    ]),
    BASE_SYNC_TRIGGER,
    "Base SyncTrigger",
  ),
};

async function recoveryState(client: DevRpcClient) {
  const [failedHash, receiverWeth, executorWeth, executorEth, wethBacking, nonce] = await Promise.all([
    client.read(recovery.receiver, "getFailedMessageHash", [MESSAGE_ID]),
    client.read(recovery.weth, "balanceOf", [RECEIVER]),
    client.read(recovery.weth, "balanceOf", [DG_EXECUTOR]),
    client.getBalance(DG_EXECUTOR),
    // Check the ETH released by WETH. The portal can hold the deposit itself or forward it to a lockbox.
    client.getBalance(ETHEREUM_WETH),
    client.read(recovery.messenger, "messageNonce", []),
  ]);
  return { failedHash, receiverWeth, executorWeth, executorEth, wethBacking, nonce };
}

// The portal aliases L1 contract senders and packs mint, value, gas limit, creation flag and input.
function baseAlias(sender: Address) {
  const offset = 0x1111000000000000000000000000000000001111n;
  return numberToHex(BigInt.asUintN(160, BigInt(sender) + offset), { size: 20 });
}

function depositData(amount: bigint, gas: bigint, data: Hex) {
  return encodePacked(["uint256", "uint256", "uint64", "bool", "bytes"], [amount, amount, gas, false, data]);
}

// The receiver keys the recovery by the hash of the complete tuple, including the original gross amount.
function checkRecoveryData(data: Hex) {
  const abi = parseAbi(["function recoverTokens((bytes32,uint64,bytes,bytes,(address,uint256)[]),address)"]);
  const {
    args: [message, recipient],
  } = decodeFunctionData({ abi, data });
  assert.equal(recipient, DG_EXECUTOR);
  assert.equal(keccak256(encodeAbiParameters([abi[0].inputs[0]], [message])), FAILED_MESSAGE_HASH);
}

async function checkRecovery(
  client: DevRpcClient,
  proposal: ProposalEvents,
  before: Awaited<ReturnType<typeof recoveryState>>,
) {
  const { agent, executor, receiver, weth, portal, messenger } = recovery;
  assert.equal(await client.read(messenger, "PORTAL", []), BASE_PORTAL);
  assert.equal(await client.read(messenger, "OTHER_MESSENGER", []), BASE_L2_MESSENGER);
  const { nonce } = before;
  const funding = encodeFunctionData({ abi: baseExecutorAbi, functionName: "receiveFunds" });
  const send = encodeFunctionData({
    abi: messenger.abi,
    functionName: "sendMessage",
    args: [BASE_EXECUTOR, baseQueue, QUEUE_GAS_LIMIT],
  });
  const relay = encodeFunctionData({
    abi: parseAbi(["function relayMessage(uint256,address,address,uint256,uint256,bytes) payable"]),
    functionName: "relayMessage",
    args: [nonce, AGENT, BASE_EXECUTOR, 0n, BigInt(QUEUE_GAS_LIMIT), baseQueue],
  });
  const relayGas = await client.read(messenger, "baseGas", [baseQueue, QUEUE_GAS_LIMIT]);
  proposal.call(0, [
    event(weth, "Transfer", [RECEIVER, DG_EXECUTOR, RECOVERY_AMOUNT]),
    event(receiver, "TokensRecovered", [MESSAGE_ID]),
    event(agent, "Execute", [DG_EXECUTOR, RECEIVER, 0n, checkRecoveryData]),
  ]);
  proposal.call(1, [
    event(executor, "ETHReceived", [ETHEREUM_WETH, RECOVERY_AMOUNT]),
    event(weth, "Withdrawal", [DG_EXECUTOR, RECOVERY_AMOUNT]),
  ]);
  proposal.call(2, [
    event(portal, "TransactionDeposited", [
      baseAlias(DG_EXECUTOR),
      BASE_EXECUTOR,
      0n,
      depositData(RECOVERY_AMOUNT, FUNDING_GAS_LIMIT, funding),
    ]),
  ]);
  proposal.call(3, [
    event(portal, "TransactionDeposited", [
      baseAlias(BASE_L1_MESSENGER),
      BASE_L2_MESSENGER,
      0n,
      depositData(0n, relayGas, relay),
    ]),
    event(messenger, "SentMessage", [BASE_EXECUTOR, AGENT, baseQueue, nonce, BigInt(QUEUE_GAS_LIMIT)]),
    event(messenger, "SentMessageExtension1", [AGENT, 0n]),
    event(agent, "Execute", [DG_EXECUTOR, BASE_L1_MESSENGER, 0n, send]),
  ]);

  assert.deepEqual(await recoveryState(client), {
    ...before,
    failedHash: CLEARED_MESSAGE_HASH,
    receiverWeth: before.receiverWeth - RECOVERY_AMOUNT,
    wethBacking: before.wethBacking - RECOVERY_AMOUNT,
    nonce: nonce + 1n,
  });
}

// OP deposits pack mint, value, gas, creation flag and calldata. Replay the actual portal logs in order.
function baseDeposits(receipt: TransactionReceipt) {
  const deposits = parseEventLogs({
    abi: recovery.portal.abi,
    eventName: "TransactionDeposited",
    logs: receipt.logs,
  }).filter(({ address }) => isAddressEqual(address, BASE_PORTAL));
  assert.lengthOf(deposits, 2, "Funding and relay deposits");
  return deposits.map(({ args: { from, to, version, opaqueData } }, i) => {
    assert.equal(version, 0n);
    assert.isTrue(isAddressEqual(from, baseAlias(i === 0 ? DG_EXECUTOR : BASE_L1_MESSENGER)));
    assert.isTrue(isAddressEqual(to, i === 0 ? BASE_EXECUTOR : BASE_L2_MESSENGER));
    const mint = BigInt(slice(opaqueData, 0, 32));
    const value = BigInt(slice(opaqueData, 32, 64));
    assert.equal(mint, i === 0 ? RECOVERY_AMOUNT : 0n);
    assert.equal(value, mint);
    assert.equal(slice(opaqueData, 72, 73), "0x00");
    return { from, to, value, gas: BigInt(slice(opaqueData, 64, 72)), data: slice(opaqueData, 73) };
  });
}

async function deliverDeposit(client: DevRpcClient<L2NetworkName>, deposit: ReturnType<typeof baseDeposits>[number]) {
  const { from, ...transaction } = deposit;
  // Stand in for the L1 alias credited with the mint. Extra ETH pays local transaction fees.
  await client.impersonate(from, deposit.value + ETHER);
  try {
    const hash = await client.viemClient.sendTransaction({
      account: from,
      chain: client.viemClient.chain,
      ...transaction,
    });
    const receipt = await client.getTransactionReceipt({ hash });
    assert.equal(receipt.status, "success");
    return receipt;
  } finally {
    await client.stopImpersonating(from);
  }
}

async function baseRecoveryState(client: RpcClient<L2NetworkName>) {
  const { weth, wsteth, trigger, cre } = baseContracts;
  const [
    executorEth,
    executorWeth,
    messengerEth,
    poolWeth,
    poolWsteth,
    allowed,
    forwarder,
    delay,
    amounts,
    lastExecution,
  ] = await Promise.all([
    client.getBalance(BASE_EXECUTOR),
    client.read(weth, "balanceOf", [BASE_EXECUTOR]),
    client.getBalance(BASE_L2_MESSENGER),
    client.read(weth, "balanceOf", [BASE_ORACLE_POOL]),
    client.read(wsteth, "balanceOf", [BASE_ORACLE_POOL]),
    client.read(cre, "isCallAllowed", [BASE_SYNC_TRIGGER, toFunctionSelector("triggerSync()")]),
    client.read(trigger, "getForwarder", []),
    client.read(trigger, "getDelay", []),
    client.read(trigger, "getAmounts", []),
    client.read(trigger, "getLastExecution", []),
  ]);
  return {
    executorEth,
    executorWeth,
    messengerEth,
    poolWeth,
    poolWsteth,
    allowed,
    forwarder,
    delay,
    amounts,
    lastExecution,
  };
}

// The executor records actions independently of the messenger. Match the full queue calldata.
// On live Base the pool can spend its WETH again after execution.
async function readBaseDelivery(client: RpcClient<L2NetworkName>, relayHash: Hex) {
  const { executor, messenger } = baseContracts;
  if (!(await client.read(messenger, "successfulMessages", [relayHash]))) {
    assert.isFalse(await client.read(messenger, "failedMessages", [relayHash]), "Base queue relay failed");
    return { status: "not delivered" } as const;
  }
  const count = await client.read(executor, "getActionsSetCount", []);
  const sets = await Promise.all(
    Array.from({ length: Number(count) }, async (_, i) => {
      const id = BigInt(i);
      const { targets, values, signatures, calldatas, withDelegatecalls, executionTime } = await client.read(
        executor,
        "getActionsSetById",
        [id],
      );
      const data = encodeFunctionData({
        abi: baseExecutorAbi,
        functionName: "queue",
        args: [targets, values, signatures, calldatas, withDelegatecalls],
      });
      return { id, data, executionTime };
    }),
  );
  const matches = sets.filter(({ data }) => data === baseQueue);
  assert.lengthOf(matches, 1, "Base action sets for the OraclePool recovery");
  const [{ id, executionTime }] = matches;
  const state = await client.read(executor, "getCurrentState", [id]);
  if (state === ACTIONS_SET_STATE.Queued) {
    const gracePeriod = await client.read(executor, "getGracePeriod", []);
    return { status: "queued", id, executableUntil: executionTime + gracePeriod } as const;
  }
  assert.equal(state, ACTIONS_SET_STATE.Executed, `Base action set ${id} is expired or cancelled`);
  return { status: "executed", id } as const;
}

// Recover the exact relay hash, including its nonce, even when later messages have been sent.
async function recoveryRelayHash(ethereum: RpcClient, fromBlock: bigint) {
  const [recovered] = await ethereum.getLogsInWindows(
    {
      address: RECEIVER,
      event: getAbiItem({ abi: recovery.receiver.abi, name: "TokensRecovered" }),
      args: { messageId: MESSAGE_ID },
      fromBlock,
    },
    true,
  );
  assert.isDefined(recovered, "Missing TokensRecovered for the failed Base sync");
  const [, relay] = baseDeposits(await ethereum.getTransactionReceipt({ hash: recovered.transactionHash }));
  return keccak256(relay.data);
}

async function checkBaseLiveState(ethereum: DevRpcClient, notChecked: ReportNotChecked) {
  const check = "OraclePool recovery on live Base";
  const client = await connectL2("base", check, notChecked);
  if (client === null) {
    return;
  }
  const delivery = await readBaseDelivery(client, await recoveryRelayHash(ethereum, FAILED_MESSAGE_BLOCK));
  if (delivery.status === "not delivered") {
    notChecked(check, "Rerun once the recovery message has reached Base.");
  } else if (delivery.status === "queued") {
    const until = new Date(Number(delivery.executableUntil) * 1000).toISOString();
    const funded = (await client.getBalance(BASE_EXECUTOR)) >= RECOVERY_AMOUNT;
    notChecked(
      check,
      `Base action set ${delivery.id} is queued until ${until}. ${funded ? "Rerun after execution." : "Executor funding is missing."}`,
    );
  }
}

async function deliverAndExecuteOnBase(client: DevRpcClient<L2NetworkName>, receipt: TransactionReceipt) {
  const { executor, messenger, weth, sender, pool } = baseContracts;
  const [funding, relay] = baseDeposits(receipt);
  const relayHash = keccak256(relay.data);
  assert.equal(await client.read(messenger, "OTHER_MESSENGER", []), BASE_L1_MESSENGER);
  assert.equal(await client.read(sender, "getOraclePool", []), BASE_ORACLE_POOL);
  assert.equal(await client.read(pool, "TOKEN_IN", []), BASE_WETH);
  assert.equal(await client.read(executor, "getEthereumGovernanceExecutor", []), AGENT);
  assert.equal(await client.read(executor, "getDelay", []), 0n);
  assert.equal(await client.read(executor, "getGracePeriod", []), ONE_DAY);
  assert.deepEqual(await readBaseDelivery(client, relayHash), { status: "not delivered" });
  const before = await baseRecoveryState(client);
  const count = await client.read(executor, "getActionsSetCount", []);
  const funded = { ...before, executorEth: before.executorEth + RECOVERY_AMOUNT };
  const fundingReceipt = await deliverDeposit(client, funding);
  assert.isEmpty(fundingReceipt.logs);
  assert.deepEqual(await baseRecoveryState(client), funded);
  assert.equal(await client.read(executor, "getActionsSetCount", []), count);

  const queued = await deliverDeposit(client, relay);
  const queuedEvents = parseEventLogs({ abi: executor.abi, eventName: "ActionsSetQueued", logs: queued.logs }).filter(
    ({ address }) => isAddressEqual(address, BASE_EXECUTOR),
  );
  assert.lengthOf(queuedEvents, 1, "Expected one queued recovery action set");
  const { id } = queuedEvents[0].args;
  assert.equal(id, count);
  const executionTime = BigInt(await client.getChainTime());
  const queueLogs = new LogCollector(queued.logs);
  queueLogs.assertEvents([
    event(executor, "ActionsSetQueued", [id, ...baseActions, executionTime]),
    event(messenger, "RelayedMessage", [relayHash]),
  ]);
  queueLogs.assertNothingLeft();
  assert.deepEqual(await baseRecoveryState(client), funded);
  assert.deepEqual(await readBaseDelivery(client, relayHash), {
    status: "queued",
    id,
    executableUntil: executionTime + ONE_DAY,
  });

  const onlyQueued = new RegExp(`OnlyQueuedActions|${toFunctionSelector("OnlyQueuedActions()")}`);
  const cannotExecute = () => rejects(client.simulate(executor, "execute", [id], { from: STRANGER }), onlyQueued);
  // Cover the caller's gas for both simulations and execution. The call itself carries zero ETH.
  await client.impersonate(STRANGER, ETHER);
  try {
    await client.withSnapshot(async () => {
      await client.setTime(executionTime + ONE_DAY + 1n);
      assert.equal(await client.read(executor, "getCurrentState", [id]), ACTIONS_SET_STATE.Expired);
      await cannotExecute();
    });

    const executed = await client.write(executor, "execute", [id], { from: STRANGER });
    const logs = new LogCollector(executed.logs);
    logs.assertEvents([
      event(weth, "Deposit", [BASE_EXECUTOR, RECOVERY_AMOUNT]),
      event(weth, "Transfer", [BASE_EXECUTOR, BASE_ORACLE_POOL, RECOVERY_AMOUNT]),
      event(executor, "ActionsSetExecuted", [id, STRANGER, ["0x", encodeAbiParameters([{ type: "bool" }], [true])]]),
    ]);
    logs.assertNothingLeft();
    await cannotExecute();
  } finally {
    await client.stopImpersonating(STRANGER);
  }
  assert.deepEqual(await readBaseDelivery(client, relayHash), { status: "executed", id });
  assert.deepEqual(await baseRecoveryState(client), { ...before, poolWeth: before.poolWeth + RECOVERY_AMOUNT });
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

    const before = await recoveryState(client);
    assert.equal(before.failedHash, FAILED_MESSAGE_HASH);
    assert.isTrue(before.receiverWeth >= RECOVERY_AMOUNT);
    const { voteEvents, voteId } = await passOmnibus();
    voteEvents.item(ITEM_TITLE);
    voteEvents.item(RECOVERY_TITLE);
    const { script } = await readVoteState(client, voteId);
    const { calls } = EvmScriptParser.decode(script);
    assert.lengthOf(calls, 2);
    assert.equal(keccak256(calls[1].calldata), RECOVERY_CALLDATA_HASH);
    assert.isTrue(await client.read(deployment.omnibus, "isValidVoteScript", [voteId]));

    // Voting submits both proposals without consuming the failed message or moving funds.
    assert.deepEqual(await recoveryState(client), before);
    await checkStateBeforeProposal(client);
  },

  testProposal: async ({ client, passProposals, notChecked }) => {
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

    await checkBehaviourBeforeProposal(client);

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

    const beforeRecovery = await recoveryState(client);
    assert.equal(beforeRecovery.failedHash, FAILED_MESSAGE_HASH);
    const {
      proposalEvents: [proposal, recoveryProposal],
      executeReceipts: [proposalReceipt, recoveryReceipt],
    } = await passProposals();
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

    await checkRecovery(client, recoveryProposal, beforeRecovery);
    // Exercise the historical lookup used once the vote is live, starting at the local execution block.
    const [, relay] = baseDeposits(recoveryReceipt);
    assert.equal(await recoveryRelayHash(client, recoveryReceipt.blockNumber), keccak256(relay.data));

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

    await checkBnbDeliveryOnFork(readForwardedTransaction(proposalReceipt), notChecked);
    await withL2Fork("base", "Base delivery and execution of the OraclePool recovery", notChecked, (base) =>
      deliverAndExecuteOnBase(base, recoveryReceipt),
    );
  },

  testFinalState: async ({ client, stage, notChecked }) => {
    const { bnbEnvelopeId } = await checkFinalState(client);
    assert.equal(await client.read(recovery.receiver, "getFailedMessageHash", [MESSAGE_ID]), CLEARED_MESSAGE_HASH);
    // Until the vote is enacted its message exists on the fork only, where testProposal delivers it.
    if (stage === "executed") {
      await checkBnbLiveState(bnbEnvelopeId, notChecked);
      await checkBaseLiveState(client, notChecked);
    }
  },
});
