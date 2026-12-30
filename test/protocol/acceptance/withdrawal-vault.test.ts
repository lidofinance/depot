import { assert } from "chai";
import { rejects } from "node:assert/strict";
import { encodeErrorResult, maxUint256, parseAbi } from "viem";
import { contract, type Contract } from "@/src/contracts";
import { DevRpcClient } from "@/src/network";
import { isRevertedWith } from "@/test/protocol/helpers/reverts";
import { connectAcceptanceClient, getAcceptanceNetwork } from "@/test/protocol/helpers/client";
import { getGovernanceContracts } from "@/src/omnibuses/governance-contracts";
import { isCmcWithdrawalsVoteExecuted } from "@/test/protocol/helpers/cmc-withdrawals";

const vaultAbi = parseAbi([
  "function implementation() view returns (address)",
  "function proxy_getAdmin() view returns (address)",
  "function getContractVersion() view returns (uint256)",
  "function initialize()",
  "function finalizeUpgrade_v3()",
  "function finalizeUpgrade_v4()",
  "function finalizeUpgrade_v5()",
  "function LIDO() view returns (address)",
  "function TREASURY() view returns (address)",
  "function TRIGGERABLE_WITHDRAWALS_GATEWAY() view returns (address)",
  "error UnexpectedContractVersion(uint256 expected, uint256 received)",
]);

const configurations = {
  mainnet: {
    vault: "0xB9D7934878B5FB9610B3fE8A5e441e8fad7E293f",
    implementation: "0x0000000000000000000000000000000000000000", // TODO: NEW_WITHDRAWAL_VAULT_IMPLEMENTATION
    version: 4n,
    finalizer: "finalizeUpgrade_v4",
    admin: "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c",
    lido: "0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84",
    gateway: "0xDC00116a0D3E064427dA2600449cfD2566B3037B",
    locatorGateway: "0xDC00116a0D3E064427dA2600449cfD2566B3037B",
  },
  mainnetAfterCmcWithdrawals: {
    vault: "0xB9D7934878B5FB9610B3fE8A5e441e8fad7E293f",
    implementation: "0x0000000000000000000000000000000000000000", // TODO: NEW_WITHDRAWAL_VAULT_IMPLEMENTATION
    version: 5n,
    finalizer: "finalizeUpgrade_v5",
    admin: "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c",
    lido: "0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84",
    gateway: "0x0000000000000000000000000000000000000000", // TODO: NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY
    // The locator keeps the previous gateway
    locatorGateway: "0xDC00116a0D3E064427dA2600449cfD2566B3037B",
  },
  hoodi: {
    vault: "0x4473dCDDbf77679A643BdB654dbd86D67F8d32f2",
    implementation: "0x21D8A358B400D4b3C92522FE61c576D4905a5146",
    version: 3n,
    finalizer: "finalizeUpgrade_v3",
    admin: "0x0534aA41907c9631fae990960bCC72d75fA7cfeD",
    lido: "0x3508A952176b3c15387C97BE809eaffB1982176a",
    gateway: "0x6679090D92b08a2a686eF8614feECD8cDFE209db",
    locatorGateway: "0x6679090D92b08a2a686eF8614feECD8cDFE209db",
  },
} as const;

describe("WithdrawalVault acceptance", function () {
  let client: DevRpcClient;
  let vault: Contract<typeof vaultAbi>;
  let expected: (typeof configurations)[keyof typeof configurations];
  let governance: ReturnType<typeof getGovernanceContracts>;

  before(async function () {
    const network = getAcceptanceNetwork(this);
    client = await connectAcceptanceClient(this, network);
    expected = (await isCmcWithdrawalsVoteExecuted(client, network))
      ? configurations.mainnetAfterCmcWithdrawals
      : configurations[network];
    governance = getGovernanceContracts(network);
    vault = contract(vaultAbi, expected.vault);
  });

  it("has the expected proxy implementation and admin", async function () {
    assert.equal(
      (await client.read(vault, "implementation")).toLowerCase(),
      expected.implementation.toLowerCase(),
      "implementation",
    );
    assert.equal((await client.read(vault, "proxy_getAdmin")).toLowerCase(), expected.admin.toLowerCase(), "admin");
  });

  it("has the expected contract version", async function () {
    assert.equal(await client.read(vault, "getContractVersion"), expected.version, "contract version");
  });

  it("cannot initialize or finalize the proxy or initialize the petrified implementation again", async function () {
    for (const [target, method, received, required] of [
      [vault, "initialize", expected.version, 0n],
      [vault, expected.finalizer, expected.version, expected.version - 1n],
      [contract(vaultAbi, expected.implementation), "initialize", maxUint256, 0n],
    ] as const) {
      const expectedRevert = encodeErrorResult({
        abi: vaultAbi,
        errorName: "UnexpectedContractVersion",
        args: [received, required],
      });
      await rejects(
        client.simulate(target, method, [], { from: governance.voting.address }),
        (error: unknown) => isRevertedWith(error, expectedRevert),
        `${method} ${target.address}`,
      );
    }
  });

  it("has the expected Lido, treasury and gateway connections", async function () {
    assert.equal((await client.read(vault, "LIDO")).toLowerCase(), expected.lido.toLowerCase(), "Lido");
    assert.equal((await client.read(vault, "TREASURY")).toLowerCase(), expected.admin.toLowerCase(), "treasury");
    assert.equal(
      (await client.read(vault, "LIDO")).toLowerCase(),
      (await client.read(governance.locator, "lido")).toLowerCase(),
      "locator Lido",
    );
    assert.equal(
      (await client.read(vault, "TREASURY")).toLowerCase(),
      (await client.read(governance.locator, "treasury")).toLowerCase(),
      "locator treasury",
    );
    assert.equal(
      (await client.read(vault, "TRIGGERABLE_WITHDRAWALS_GATEWAY")).toLowerCase(),
      expected.gateway.toLowerCase(),
      "triggerable withdrawals gateway",
    );
    assert.equal(
      (await client.read(governance.locator, "triggerableWithdrawalsGateway")).toLowerCase(),
      expected.locatorGateway.toLowerCase(),
      "locator triggerable withdrawals gateway",
    );
  });
});
