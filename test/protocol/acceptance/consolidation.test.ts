import { assert } from "chai";
import { rejects } from "node:assert/strict";
import { encodeErrorResult, keccak256, parseAbi, toHex, zeroHash } from "viem";
import { ConsolidationGatewayGloas_ABI } from "@/abi/ConsolidationGatewayGloas.abi";
import { LidoLocator_ABI } from "@/abi/LidoLocator.abi";
import { OssifiableProxy_ABI } from "@/abi/OssifiableProxy.abi";
import { contract, type Contract } from "@/src/contracts";
import { DevRpcClient } from "@/src/network";
import { isRevertedWith } from "@/test/protocol/helpers/reverts";
import { connectAcceptanceClient, getAcceptanceNetwork } from "@/test/protocol/helpers/client";
import { getGovernanceContracts } from "@/src/omnibuses/governance-contracts";

const accessControl = [
  "function getRoleMemberCount(bytes32 role) view returns (uint256)",
  "function getRoleMember(bytes32 role, uint256 index) view returns (address)",
  "error AccessControlUnauthorizedAccount(address account, bytes32 neededRole)",
  "error InvalidInitialization()",
] as const;
const gatewayAbi = parseAbi([
  ...accessControl,
  "function GI_FIRST_VALIDATOR_PREV() view returns (bytes32)",
  "function GI_FIRST_VALIDATOR_CURR() view returns (bytes32)",
  "function PIVOT_SLOT() view returns (uint64)",
  "function getConsolidationRequestLimitFullInfo() view returns (uint256, uint256, uint256, uint256, uint256)",
  "function isPaused() view returns (bool)",
  "function addConsolidationRequests((bytes[] sourcePubkeys, (bytes32[] proof, bytes pubkey, uint256 validatorIndex, uint64 childBlockTimestamp, uint64 slot, uint64 proposerIndex) targetWitness)[] groups, address refundRecipient) payable",
  "function pauseFor(uint256 duration)",
  "function resume()",
  "function setConsolidationRequestLimit(uint256 maxRequests, uint256 requestsPerFrame, uint256 frameDuration)",
]);
const busAbi = parseAbi([
  ...accessControl,
  "function getConsolidationGateway() view returns (address)",
  "function batchSize() view returns (uint256)",
  "function maxGroupsInBatch() view returns (uint256)",
  "function executionDelay() view returns (uint256)",
  "function initialize(address admin, uint256 batchSize, uint256 maxGroups, uint256 delay)",
  "function addConsolidationRequests((bytes[] sourcePubkeys, bytes targetPubkey)[] groups)",
  "function removeBatches(bytes32[] batchHashes)",
  "function setBatchSize(uint256 limit)",
  "function setMaxGroupsInBatch(uint256 limit)",
  "function setExecutionDelay(uint256 delay)",
]);
const migratorAbi = parseAbi([
  ...accessControl,
  "function getStakingRouter() view returns (address)",
  "function getConsolidationBus() view returns (address)",
  "function sourceModuleId() view returns (uint256)",
  "function targetModuleId() view returns (uint256)",
  "function initialize(address admin)",
  "function allowPair(uint256 sourceOperatorId, uint256 targetOperatorId, address submitter)",
  "function disallowPair(uint256 sourceOperatorId, uint256 targetOperatorId)",
]);

const configurations = {
  mainnet: {
    gateway: "0x17be979344f2c2cC806229a532D92f8742C10462",
    bus: "0xd907CE33B4Be423823d1CFFe80BD147E8b8554C8",
    busImplementation: "0xFfDe8Acab9D7037f29198Ad03ad6d05bac8B0a2E",
    migrator: "0x9Dc70b5A4f4F5E4AF9058C983D560564F031f1D7",
    migratorImplementation: "0x6Fb4c152F092373dD71f0C07C83c1E77406599aB",
    publishers: ["0x9Dc70b5A4f4F5E4AF9058C983D560564F031f1D7", "0xc8a7F4917cA03FDCD24a5E11A48Ab448318976e7"],
    agent: "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c",
    locator: "0xC1d0b3DE6792Bf6b4b37EccdcC24e45978Cfd2Eb",
    stakingRouter: "0xFdDf38947aFB03C621C71b06C9C70bce73f12999",
    circuitBreaker: "0x6019CB557978296BA3C08a7B73225C0975DFB2F7",
    resealManager: "0x7914b5a1539b97Bd0bbd155757F25FD79A522d24",
    committee: "0x2570e0b22AD904501dfB0d49575991ACB801dD91",
    easyTrackExecutor: "0xFE5986E06210aC1eCC1aDCafc0cc7f8D63B3F977",
    batchSize: 200n,
    limitManagerRole: "EXIT_LIMIT_MANAGER_ROLE",
  },
  hoodi: {
    gateway: "0x5e0177993d9C11bA62771711e676289d0E9c9E82",
    bus: "0xe09fBcE63826468867eE66Eda491E444829E022A",
    busImplementation: "0xb88fA57065c6e5896C5D75c90E0E937d7e4B9D44",
    migrator: "0x747d357F5b6410B80Eb63406FaC5E2A91131B4f8",
    migratorImplementation: "0x8BF11ead77fFe142AB27BE486Bc5aB22D9baF520",
    publishers: ["0x747d357F5b6410B80Eb63406FaC5E2A91131B4f8", "0xc8a7F4917cA03FDCD24a5E11A48Ab448318976e7"],
    agent: "0x0534aA41907c9631fae990960bCC72d75fA7cfeD",
    locator: "0xe2EF9536DAAAEBFf5b1c130957AB3E80056b06D8",
    stakingRouter: "0xCc820558B39ee15C7C45B59390B503b83fb499A8",
    circuitBreaker: "0x44a5789dFeDa59cD176Ab5709ec2F4829dE4d555",
    resealManager: "0x05172CbCDb7307228F781436b327679e4DAE166B",
    committee: "0x84DffcfB232594975C608DE92544Ff239a24c9E9",
    easyTrackExecutor: "0x79a20FD0FA36453B2F45eAbab19bfef43575Ba9E",
    batchSize: 200n,
    limitManagerRole: "CONSOLIDATION_LIMIT_MANAGER_ROLE",
    gloasSlot: 4_595_712n,
    validatorsGIndex: 358n,
    validatorsGIndexPreGloas: 75n,
  },
} as const;
const mainnetCuratedV2Migrator = {
  proxy: "0xc8a7F4917cA03FDCD24a5E11A48Ab448318976e7",
  implementation: "0x5D2DDD6817180c2135b4652503bD555c2d3Bb392",
  curatedV2ModuleId: 4n,
} as const;

const firstValidator = "0x0000000000000000000000000000000000000000000000000096000000000028";
const limits = { maxRequests: 2900n, perFrame: 1n, frameDuration: 30n, maxGroups: 10n, executionDelay: 86400n };
const stranger = "0x000000000000000000000000000000000000bEEF";

function unauthorized(name: string): (error: unknown) => boolean {
  const data = encodeErrorResult({
    abi: gatewayAbi,
    errorName: "AccessControlUnauthorizedAccount",
    args: [stranger, keccak256(toHex(name))],
  });
  return (error: unknown) => isRevertedWith(error, data);
}

describe("Consolidation acceptance", function () {
  let client: DevRpcClient;
  let gateway: Contract<typeof gatewayAbi>;
  let bus: Contract<typeof busAbi>;
  let migrator: Contract<typeof migratorAbi>;
  let expected: (typeof configurations)[keyof typeof configurations];
  let governance: ReturnType<typeof getGovernanceContracts>;

  before(async function () {
    const network = getAcceptanceNetwork(this);
    client = await connectAcceptanceClient(this, network);
    expected = configurations[network];
    governance = getGovernanceContracts(network);
    gateway = contract(gatewayAbi, expected.gateway);
    bus = contract(busAbi, expected.bus);
    migrator = contract(migratorAbi, expected.migrator);
  });

  describe("gateway", function () {
    it("has the expected locator wiring and immutable beacon parameters", async function () {
      if ("gloasSlot" in expected) {
        this.skip();
      }
      assert.equal(
        (await client.read(contract(LidoLocator_ABI, expected.locator), "consolidationGateway")).toLowerCase(),
        gateway.address.toLowerCase(),
        "locator consolidation gateway",
      );
      assert.equal(await client.read(gateway, "GI_FIRST_VALIDATOR_PREV"), firstValidator, "previous validator gindex");
      assert.equal(await client.read(gateway, "GI_FIRST_VALIDATOR_CURR"), firstValidator, "current validator gindex");
      assert.equal(await client.read(gateway, "PIVOT_SLOT"), 0n, "pivot slot");
    });

    it("has the expected locator wiring and Gloas immutable beacon parameters", async function () {
      if (!("gloasSlot" in expected)) {
        this.skip();
      }
      assert.equal(
        (await client.read(contract(LidoLocator_ABI, expected.locator), "consolidationGateway")).toLowerCase(),
        gateway.address.toLowerCase(),
        "locator consolidation gateway",
      );
      const gloasGateway = contract(ConsolidationGatewayGloas_ABI, expected.gateway);
      assert.equal(await client.read(gloasGateway, "GLOAS_SLOT"), expected.gloasSlot, "gloas slot");
      assert.equal(
        await client.read(gloasGateway, "GI_VALIDATORS_PRE_GLOAS"),
        expected.validatorsGIndexPreGloas,
        "validators gindex before gloas",
      );
      assert.equal(await client.read(gloasGateway, "GI_VALIDATORS"), expected.validatorsGIndex, "validators gindex");
    });

    it("has the expected request limits and is resumed", async function () {
      const [maxRequests, perFrame, frameDuration, , currentLimit] = await client.read(
        gateway,
        "getConsolidationRequestLimitFullInfo",
      );
      assert.equal(maxRequests, limits.maxRequests, "max requests");
      assert.equal(perFrame, limits.perFrame, "requests per frame");
      assert.equal(frameDuration, limits.frameDuration, "frame duration");
      assert.isTrue(currentLimit <= maxRequests, "current request limit");
      assert.isFalse(await client.read(gateway, "isPaused"), "paused");
    });

    it("has exactly the expected role holders", async function () {
      for (const [name, members] of [
        ["DEFAULT_ADMIN_ROLE", [expected.agent]],
        ["PAUSE_ROLE", [expected.circuitBreaker, expected.resealManager]],
        ["RESUME_ROLE", [expected.resealManager]],
        ["ADD_CONSOLIDATION_REQUEST_ROLE", [expected.bus]],
        [expected.limitManagerRole, []],
      ] as const) {
        const role = name === "DEFAULT_ADMIN_ROLE" ? zeroHash : keccak256(toHex(name));
        assert.equal(await client.read(gateway, "getRoleMemberCount", [role]), BigInt(members.length), `${name} count`);
        const actual = await Promise.all(
          members.map((_, index) => client.read(gateway, "getRoleMember", [role, BigInt(index)])),
        );
        assert.sameMembers(
          actual.map((address) => address.toLowerCase()),
          members.map((address) => address.toLowerCase()),
          name,
        );
      }
    });

    it("rejects unauthorized requests, pauses, resumes and limit changes", async function () {
      await rejects(
        client.simulate(gateway, "addConsolidationRequests", [[], stranger], { from: stranger }),
        unauthorized("ADD_CONSOLIDATION_REQUEST_ROLE"),
      );
      await rejects(client.simulate(gateway, "pauseFor", [1n], { from: stranger }), unauthorized("PAUSE_ROLE"));
      await rejects(client.simulate(gateway, "resume", [], { from: stranger }), unauthorized("RESUME_ROLE"));
      await rejects(
        client.simulate(gateway, "setConsolidationRequestLimit", [1n, 1n, 1n], { from: stranger }),
        unauthorized(expected.limitManagerRole),
      );
    });
  });

  describe("bus", function () {
    it("has the expected proxy implementation and admin", async function () {
      const proxy = contract(OssifiableProxy_ABI, bus.address);
      assert.equal(
        (await client.read(proxy, "proxy__getImplementation")).toLowerCase(),
        expected.busImplementation.toLowerCase(),
        "implementation",
      );
      assert.equal((await client.read(proxy, "proxy__getAdmin")).toLowerCase(), expected.agent.toLowerCase(), "admin");
    });

    it("has the expected gateway, batch size, group limit and execution delay", async function () {
      assert.equal(
        (await client.read(bus, "getConsolidationGateway")).toLowerCase(),
        expected.gateway.toLowerCase(),
        "gateway",
      );
      assert.equal(await client.read(bus, "batchSize"), expected.batchSize, "batch size");
      assert.equal(await client.read(bus, "maxGroupsInBatch"), limits.maxGroups, "max groups");
      assert.equal(await client.read(bus, "executionDelay"), limits.executionDelay, "execution delay");
    });

    it("cannot initialize the proxy or petrified implementation again", async function () {
      const data = encodeErrorResult({ abi: busAbi, errorName: "InvalidInitialization" });
      for (const target of [bus, contract(busAbi, expected.busImplementation)]) {
        await rejects(
          client.simulate(
            target,
            "initialize",
            [expected.agent, expected.batchSize, limits.maxGroups, limits.executionDelay],
            { from: governance.voting.address },
          ),
          (error: unknown) => isRevertedWith(error, data),
          `initialize ${target.address}`,
        );
      }
    });

    it("has exactly the expected role holders", async function () {
      for (const [name, members] of [
        ["DEFAULT_ADMIN_ROLE", [expected.agent]],
        ["PUBLISH_ROLE", expected.publishers],
        ["REMOVE_ROLE", [expected.committee]],
        ["MANAGE_ROLE", []],
      ] as const) {
        const role = name === "DEFAULT_ADMIN_ROLE" ? zeroHash : keccak256(toHex(name));
        assert.equal(await client.read(bus, "getRoleMemberCount", [role]), BigInt(members.length), `${name} count`);
        const actual = await Promise.all(
          members.map((_, index) => client.read(bus, "getRoleMember", [role, BigInt(index)])),
        );
        assert.sameMembers(
          actual.map((address) => address.toLowerCase()),
          members.map((address) => address.toLowerCase()),
          name,
        );
      }
    });

    it("rejects unauthorized publishing, removals and configuration changes", async function () {
      await rejects(
        client.simulate(bus, "addConsolidationRequests", [[]], { from: stranger }),
        unauthorized("PUBLISH_ROLE"),
      );
      await rejects(client.simulate(bus, "removeBatches", [[]], { from: stranger }), unauthorized("REMOVE_ROLE"));
      await rejects(client.simulate(bus, "setBatchSize", [1n], { from: stranger }), unauthorized("MANAGE_ROLE"));
      await rejects(client.simulate(bus, "setMaxGroupsInBatch", [1n], { from: stranger }), unauthorized("MANAGE_ROLE"));
      await rejects(client.simulate(bus, "setExecutionDelay", [1n], { from: stranger }), unauthorized("MANAGE_ROLE"));
    });
  });

  describe("migrator", function () {
    it("has the expected proxy implementation and admin", async function () {
      const proxy = contract(OssifiableProxy_ABI, migrator.address);
      assert.equal(
        (await client.read(proxy, "proxy__getImplementation")).toLowerCase(),
        expected.migratorImplementation.toLowerCase(),
        "implementation",
      );
      assert.equal((await client.read(proxy, "proxy__getAdmin")).toLowerCase(), expected.agent.toLowerCase(), "admin");
    });

    it("has the expected router and bus", async function () {
      assert.equal(
        (await client.read(migrator, "getStakingRouter")).toLowerCase(),
        expected.stakingRouter.toLowerCase(),
        "staking router",
      );
      assert.equal(
        (await client.read(migrator, "getConsolidationBus")).toLowerCase(),
        expected.bus.toLowerCase(),
        "bus",
      );
    });

    it("cannot initialize the proxy or petrified implementation again", async function () {
      const data = encodeErrorResult({ abi: migratorAbi, errorName: "InvalidInitialization" });
      for (const target of [migrator, contract(migratorAbi, expected.migratorImplementation)]) {
        await rejects(
          client.simulate(target, "initialize", [expected.agent], { from: governance.voting.address }),
          (error: unknown) => isRevertedWith(error, data),
          `initialize ${target.address}`,
        );
      }
    });

    it("has exactly the expected role holders", async function () {
      for (const [name, members] of [
        ["DEFAULT_ADMIN_ROLE", [expected.agent]],
        ["ALLOW_PAIR_ROLE", [expected.easyTrackExecutor]],
        ["DISALLOW_PAIR_ROLE", [expected.committee]],
      ] as const) {
        const role = name === "DEFAULT_ADMIN_ROLE" ? zeroHash : keccak256(toHex(name));
        assert.equal(
          await client.read(migrator, "getRoleMemberCount", [role]),
          BigInt(members.length),
          `${name} count`,
        );
        const actual = await Promise.all(
          members.map((_, index) => client.read(migrator, "getRoleMember", [role, BigInt(index)])),
        );
        assert.sameMembers(
          actual.map((address) => address.toLowerCase()),
          members.map((address) => address.toLowerCase()),
          name,
        );
      }
    });

    it("rejects unauthorized pair approvals and removals", async function () {
      await rejects(
        client.simulate(migrator, "allowPair", [1n, 1n, stranger], { from: stranger }),
        unauthorized("ALLOW_PAIR_ROLE"),
      );
      await rejects(
        client.simulate(migrator, "disallowPair", [1n, 1n], { from: stranger }),
        unauthorized("DISALLOW_PAIR_ROLE"),
      );
    });
  });

  describe("Curated v2 internal migrator", function () {
    const curatedV2Migrator = contract(migratorAbi, mainnetCuratedV2Migrator.proxy);
    const implementation = contract(migratorAbi, mainnetCuratedV2Migrator.implementation);

    before(function () {
      if (client.getNetworkName() !== "mainnet") {
        this.skip();
      }
    });

    it("has the expected proxy implementation and admin and is not ossified", async function () {
      const proxy = contract(OssifiableProxy_ABI, curatedV2Migrator.address);
      assert.equal(
        (await client.read(proxy, "proxy__getImplementation")).toLowerCase(),
        implementation.address.toLowerCase(),
        "implementation",
      );
      assert.equal((await client.read(proxy, "proxy__getAdmin")).toLowerCase(), expected.agent.toLowerCase(), "admin");
      assert.isFalse(await client.read(proxy, "proxy__getIsOssified"), "ossified");
    });

    it("has the expected router, bus and Curated v2 source and target module IDs", async function () {
      assert.equal(
        (await client.read(curatedV2Migrator, "getStakingRouter")).toLowerCase(),
        expected.stakingRouter.toLowerCase(),
        "staking router",
      );
      assert.equal(
        (await client.read(curatedV2Migrator, "getConsolidationBus")).toLowerCase(),
        expected.bus.toLowerCase(),
        "bus",
      );
      for (const target of [curatedV2Migrator, implementation]) {
        assert.equal(
          await client.read(target, "sourceModuleId"),
          mainnetCuratedV2Migrator.curatedV2ModuleId,
          `source module ${target.address}`,
        );
        assert.equal(
          await client.read(target, "targetModuleId"),
          mainnetCuratedV2Migrator.curatedV2ModuleId,
          `target module ${target.address}`,
        );
      }
    });

    it("cannot initialize the proxy or petrified implementation again", async function () {
      const data = encodeErrorResult({ abi: migratorAbi, errorName: "InvalidInitialization" });
      for (const target of [curatedV2Migrator, implementation]) {
        await rejects(
          client.simulate(target, "initialize", [expected.agent], { from: governance.voting.address }),
          (error: unknown) => isRevertedWith(error, data),
          `initialize ${target.address}`,
        );
      }
    });

    it("has exactly the expected role holders", async function () {
      for (const [name, members] of [
        ["DEFAULT_ADMIN_ROLE", [expected.agent]],
        ["ALLOW_PAIR_ROLE", [expected.committee]],
        ["DISALLOW_PAIR_ROLE", [expected.committee]],
      ] as const) {
        const role = name === "DEFAULT_ADMIN_ROLE" ? zeroHash : keccak256(toHex(name));
        assert.equal(
          await client.read(curatedV2Migrator, "getRoleMemberCount", [role]),
          BigInt(members.length),
          `${name} count`,
        );
        const actual = await Promise.all(
          members.map((_, index) => client.read(curatedV2Migrator, "getRoleMember", [role, BigInt(index)])),
        );
        assert.sameMembers(
          actual.map((address) => address.toLowerCase()),
          members.map((address) => address.toLowerCase()),
          name,
        );
      }
    });

    it("rejects unauthorized pair approvals and removals", async function () {
      await rejects(
        client.simulate(curatedV2Migrator, "allowPair", [1n, 1n, stranger], { from: stranger }),
        unauthorized("ALLOW_PAIR_ROLE"),
      );
      await rejects(
        client.simulate(curatedV2Migrator, "disallowPair", [1n, 1n], { from: stranger }),
        unauthorized("DISALLOW_PAIR_ROLE"),
      );
    });
  });
});
