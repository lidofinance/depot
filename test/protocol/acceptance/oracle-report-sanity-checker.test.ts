import { assert } from "chai";
import { contract, type Contract } from "@/src/contracts";
import { DevRpcClient } from "@/src/network";
import { connectAcceptanceClient, getAcceptanceNetwork } from "@/test/protocol/helpers/client";
import { getGovernanceContracts } from "@/src/omnibuses/governance-contracts";
import { isCmcWithdrawalsVoteExecuted } from "@/test/protocol/helpers/cmc-withdrawals";
import { type Address, zeroAddress } from "viem";
import { OracleReportSanityChecker_ABI } from "@/abi/OracleReportSanityChecker.abi";

const configurations = {
  mainnet: {
    checker: "0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9",
    limits: {
      annualBalanceIncreaseBPLimit: 1000n,
      simulatedShareRateDeviationBPLimit: 50n,
      maxItemsPerExtraDataTransaction: 8n,
      maxNodeOperatorsPerExtraDataItem: 24n,
      requestTimestampMargin: 7680n,
      maxPositiveTokenRebase: 750000n,
      clBalanceOraclesErrorUpperBPLimit: 50n,
      exitedEthAmountPerDayLimit: 411975n,
      appearedEthAmountPerDayLimit: 57600n,
      maxEffectiveBalanceWeightWCType01: 32n,
      maxEffectiveBalanceWeightWCType02: 2048n,
      maxBalanceExitRequestedPerReportInEth: 11520n,
      externalPendingBalanceCapEth: 300n,
      consolidationEthAmountPerDayLimit: 205875n,
      exitedValidatorEthAmountLimit: 32n,
      maxCLBalanceDecreaseBP: 360n,
    },
  },
  hoodi: {
    checker: "0xD0261b0032A00a7449ee7fbE14d3f98702996441",
    limits: {
      annualBalanceIncreaseBPLimit: 1000n,
      simulatedShareRateDeviationBPLimit: 50n,
      maxItemsPerExtraDataTransaction: 8n,
      maxNodeOperatorsPerExtraDataItem: 24n,
      requestTimestampMargin: 128n,
      maxPositiveTokenRebase: 750000n,
      clBalanceOraclesErrorUpperBPLimit: 50n,
      exitedEthAmountPerDayLimit: 411975n,
      appearedEthAmountPerDayLimit: 57600n,
      maxEffectiveBalanceWeightWCType01: 32n,
      maxEffectiveBalanceWeightWCType02: 2048n,
      maxBalanceExitRequestedPerReportInEth: 11520n,
      externalPendingBalanceCapEth: 300n,
      consolidationEthAmountPerDayLimit: 205875n,
      exitedValidatorEthAmountLimit: 32n,
      maxCLBalanceDecreaseBP: 360n,
    },
  },
} as const;

// Covers the consolidations and exits that one report carries at the Izar hard fork
const CONSOLIDATION_LIMIT_AFTER_CMC_WITHDRAWALS = 3500000n;

describe("OracleReportSanityChecker acceptance", function () {
  let client: DevRpcClient;
  let checker: Contract<typeof OracleReportSanityChecker_ABI>;
  let expected: { checker: Address; limits: Record<string, bigint> };
  let governance: ReturnType<typeof getGovernanceContracts>;

  before(async function () {
    const network = getAcceptanceNetwork(this);
    client = await connectAcceptanceClient(this, network);
    expected = configurations[network];
    if (await isCmcWithdrawalsVoteExecuted(client, network)) {
      const limits = {
        ...expected.limits,
        consolidationEthAmountPerDayLimit: CONSOLIDATION_LIMIT_AFTER_CMC_WITHDRAWALS,
      };
      expected = { ...expected, limits };
    }
    governance = getGovernanceContracts(network);
    checker = contract(OracleReportSanityChecker_ABI, expected.checker);
  });

  it("has the expected locator", async function () {
    assert.equal(
      (await client.read(checker, "getLidoLocator")).toLowerCase(),
      governance.locator.address.toLowerCase(),
      "locator",
    );
  });

  it("has all sixteen expected limits and the standalone positive rebase limit", async function () {
    assert.equal(
      await client.read(checker, "getMaxPositiveTokenRebase"),
      expected.limits.maxPositiveTokenRebase,
      "max positive token rebase",
    );
    assert.deepEqual(await client.read(checker, "getOracleReportLimits"), expected.limits, "oracle report limits");
  });

  it("has no second opinion oracle", async function () {
    assert.equal(await client.read(checker, "secondOpinionOracle"), zeroAddress, "second opinion oracle");
  });
});
