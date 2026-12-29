import { assert } from "chai";
import { rejects } from "node:assert/strict";
import { encodeErrorResult, keccak256, parseAbi, toHex, zeroHash, type Address } from "viem";
import { contract } from "@/src/contracts";
import { DevRpcClient } from "@/src/network";
import { isRevertedWith } from "@/test/protocol/helpers/reverts";
import { connectAcceptanceClient, getAcceptanceNetwork } from "@/test/protocol/helpers/client";

const vaultAbi = parseAbi([
  "function PQ_REQUEST_GATEWAY() view returns (address)",
  "function PQ_REGISTRATION_REQUEST_SETTER() view returns (address)",
]);
const pqAbi = parseAbi([
  "function LOCATOR() view returns (address)",
  "function PQ_REQUEST_GATEWAY() view returns (address)",
  "function STAKING_MODULE() view returns (address)",
  "function SWEEP_THRESHOLD() view returns (uint16)",
  "function isPaused() view returns (bool)",
  "function isShutdown() view returns (bool)",
  "function getRoleMemberCount(bytes32 role) view returns (uint256)",
  "function getRoleMember(bytes32 role, uint256 index) view returns (address)",
  "function addPQRegistrationRequests(bytes[] blsPubkeys, bytes[] pqData, uint16[] sweepThresholds, bytes[] signatures)",
  "function addPQConsolidationRequests(bytes[] sourceBLSPubkeys, bytes[] targetBLSPubkeys)",
  "function registerPQConsolidations((uint256 sourceNodeOperatorId, uint256 sourceKeyIndex, uint256 targetNodeOperatorId, uint256 targetKeyIndex)[] pqConsolidations)",
  "function shutdown()",
  "error AccessControlUnauthorizedAccount(address account, bytes32 neededRole)",
]);

// The expected wiring and roles are the ones of LIP-46
const mainnet = {
  withdrawalVault: "0xB9D7934878B5FB9610B3fE8A5e441e8fad7E293f",
  locator: "0xC1d0b3DE6792Bf6b4b37EccdcC24e45978Cfd2Eb",
  agent: "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c",
  resealManager: "0x7914b5a1539b97Bd0bbd155757F25FD79A522d24",
  circuitBreaker: "0x6019CB557978296BA3C08a7B73225C0975DFB2F7",
  circuitBreakerCommittee: "0x8772E3a2D86B9347A2688f9bc1808A6d8917760C",
  curatedModuleCommittee: "0x2570e0b22AD904501dfB0d49575991ACB801dD91",
  csm: "0xdA7dE2ECdDfccC6c3AF10108Db212ACBBf9EA83F",
  csm0x02: "0x792Cd25e4aE3578375031FB55e048E163A804F7B",
  curatedModuleV2: "0xDa5F930cE326EB5205085D66c72A4E79d60cB8C1",
  gateway: "0x0000000000000000000000000000000000000000", // TODO: PQ_REQUEST_GATEWAY
  csmRegistrationAdapter: "0x0000000000000000000000000000000000000000", // TODO: CSM_PQ_REGISTRATION_ADAPTER
  csm0x02RegistrationAdapter: "0x0000000000000000000000000000000000000000", // TODO: CSM0X02_PQ_REGISTRATION_ADAPTER
  curatedModuleV2RegistrationAdapter: "0x0000000000000000000000000000000000000000", // TODO: CM_V2_PQ_REGISTRATION_ADAPTER
  curatedModuleV2ConsolidationAdapter: "0x0000000000000000000000000000000000000000", // TODO: CM_V2_PQ_CONSOLIDATION_ADAPTER
} as const;
const registrationAdapters = [
  [mainnet.csmRegistrationAdapter, mainnet.csm, 32],
  [mainnet.csm0x02RegistrationAdapter, mainnet.csm0x02, 2048],
  [mainnet.curatedModuleV2RegistrationAdapter, mainnet.curatedModuleV2, 8192],
] as const;
const stranger = "0x000000000000000000000000000000000000bEEF";

const roleId = (name: string) => (name === "DEFAULT_ADMIN_ROLE" ? zeroHash : keccak256(toHex(name)));
const commonRoles = [
  ["DEFAULT_ADMIN_ROLE", [mainnet.agent]],
  ["PausableUntilWithRoles.PauseRole", [mainnet.circuitBreaker, mainnet.curatedModuleCommittee, mainnet.resealManager]],
  ["PausableUntilWithRoles.ResumeRole", [mainnet.agent, mainnet.resealManager]],
] as const;

function unauthorized(role: string): (error: unknown) => boolean {
  const data = encodeErrorResult({
    abi: pqAbi,
    errorName: "AccessControlUnauthorizedAccount",
    args: [stranger, roleId(role)],
  });
  return (error: unknown) => isRevertedWith(error, data);
}

describe("PQ registration acceptance", function () {
  const gateway = contract(pqAbi, mainnet.gateway);
  const consolidationAdapter = contract(pqAbi, mainnet.curatedModuleV2ConsolidationAdapter);
  let client: DevRpcClient;

  before(async function () {
    const network = getAcceptanceNetwork(this);
    if (network !== "mainnet") {
      this.skip();
    }
    client = await connectAcceptanceClient(this, network);
  });

  async function checkRoleHolders(target: Address, roles: readonly (readonly [string, readonly Address[]])[]) {
    const accessControl = contract(pqAbi, target);
    for (const [name, members] of roles) {
      const count = await client.read(accessControl, "getRoleMemberCount", [roleId(name)]);
      assert.equal(count, BigInt(members.length), `${name} count on ${target}`);
      const actual = await Promise.all(
        members.map((_, index) => client.read(accessControl, "getRoleMember", [roleId(name), BigInt(index)])),
      );
      assert.sameMembers(
        actual.map((address) => address.toLowerCase()),
        members.map((address) => address.toLowerCase()),
        `${name} on ${target}`,
      );
    }
  }

  it("connects WithdrawalVault to the gateway and to the Curated Module committee", async function () {
    const vault = contract(vaultAbi, mainnet.withdrawalVault);
    assert.equal(await client.read(vault, "PQ_REQUEST_GATEWAY"), mainnet.gateway, "gateway");
    assert.equal(
      await client.read(vault, "PQ_REGISTRATION_REQUEST_SETTER"),
      mainnet.curatedModuleCommittee,
      "registration request setter",
    );
  });

  it("has a gateway that is connected to the locator, resumed and not shut down", async function () {
    assert.equal(await client.read(gateway, "LOCATOR"), mainnet.locator, "locator");
    assert.isFalse(await client.read(gateway, "isPaused"), "paused");
    assert.isFalse(await client.read(gateway, "isShutdown"), "shut down");
  });

  it("has adapters with the expected gateway, staking module and sweep threshold", async function () {
    for (const [address, module, sweepThreshold] of registrationAdapters) {
      const adapter = contract(pqAbi, address);
      assert.equal(await client.read(adapter, "PQ_REQUEST_GATEWAY"), mainnet.gateway, `gateway of ${address}`);
      assert.equal(await client.read(adapter, "STAKING_MODULE"), module, `staking module of ${address}`);
      assert.equal(await client.read(adapter, "SWEEP_THRESHOLD"), sweepThreshold, `sweep threshold of ${address}`);
      assert.isFalse(await client.read(adapter, "isPaused"), `${address} is paused`);
    }
    assert.equal(await client.read(consolidationAdapter, "PQ_REQUEST_GATEWAY"), mainnet.gateway, "gateway");
    assert.equal(await client.read(consolidationAdapter, "STAKING_MODULE"), mainnet.curatedModuleV2, "staking module");
    assert.isFalse(await client.read(consolidationAdapter, "isPaused"), "paused");
  });

  it("has exactly the expected role holders", async function () {
    await checkRoleHolders(mainnet.gateway, [
      ...commonRoles,
      ["SHUTDOWN_ROLE", [mainnet.circuitBreakerCommittee]],
      ["ADD_PQ_REGISTRATION_REQUEST_ROLE", registrationAdapters.map(([address]) => address)],
      ["ADD_PQ_CONSOLIDATION_REQUEST_ROLE", [mainnet.curatedModuleV2ConsolidationAdapter]],
    ]);
    for (const [address] of registrationAdapters) {
      await checkRoleHolders(address, commonRoles);
    }
    await checkRoleHolders(mainnet.curatedModuleV2ConsolidationAdapter, [
      ...commonRoles,
      ["REGISTER_PQ_CONSOLIDATION_ROLE", [mainnet.curatedModuleCommittee]],
    ]);
  });

  it("rejects unauthorized requests and shutdown", async function () {
    await rejects(
      client.simulate(gateway, "addPQRegistrationRequests", [[], [], [], []], { from: stranger }),
      unauthorized("ADD_PQ_REGISTRATION_REQUEST_ROLE"),
    );
    await rejects(
      client.simulate(gateway, "addPQConsolidationRequests", [[], []], { from: stranger }),
      unauthorized("ADD_PQ_CONSOLIDATION_REQUEST_ROLE"),
    );
    await rejects(client.simulate(gateway, "shutdown", [], { from: stranger }), unauthorized("SHUTDOWN_ROLE"));
    await rejects(
      client.simulate(consolidationAdapter, "registerPQConsolidations", [[]], { from: stranger }),
      unauthorized("REGISTER_PQ_CONSOLIDATION_ROLE"),
    );
  });
});
