import { rejects } from "node:assert/strict";
import { assert } from "chai";
import { Address, Hex, parseEther } from "viem";

import { ACL_ABI } from "@/abi/ACL.abi";
import { NodeOperatorsRegistry_ABI } from "@/abi/NodeOperatorsRegistry.abi";
import { StakingRouter_ABI } from "@/abi/StakingRouter.abi";
import { contract } from "@/src/contracts";
import { aclParam, AclOp, expectedEvents as ev, Omnibus } from "@/src/omnibuses";

const ACL = "0x9895F0F17cc1d1891b6f18ee0b483B6f221b37Bb";
const AGENT = "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c";
const NODE_OPERATORS_REGISTRY = "0x55032650b14df07b85bF18A3a3eC8E0Af2e028d5";
const STAKING_ROUTER = "0xFdDf38947aFB03C621C71b06C9C70bce73f12999";
const KEYS_MANAGER: Address = "0xF45C77EadD434612fCD93db978B3E36B0D58eC99";
const MANAGE_SIGNING_KEYS: Hex = "0x75abc64490e17b40ea1e66691c3eb493647b24430b358bd87ec3e5127f1621ee";
const NODE_OPERATOR_ID = 21n;
const STAKING_MODULE_ID = 1n;
const NEW_NAME = "Consensys (Depot test)";
const NEW_REWARD_ADDRESS = AGENT;
const TARGET_LIMIT_MODE = 1n;
const TARGET_VALIDATORS_COUNT = 0n;
const ITEM_TITLE = "Renew the Consensys key permission and update its operator settings";

const contracts = {
  acl: contract(ACL_ABI, ACL, "ACL"),
  registry: contract(NodeOperatorsRegistry_ABI, NODE_OPERATORS_REGISTRY, "NodeOperatorsRegistry"),
  router: contract(StakingRouter_ABI, STAKING_ROUTER, "StakingRouter"),
};

export default Omnibus.create({
  network: "mainnet",
  upgrade: false,
  voteId: undefined,

  testVote: async ({ client, checks, passOmnibus, deployment }) => {
    const permission = {
      contracts: { acl: contracts.acl },
      entity: KEYS_MANAGER,
      app: contracts.registry.address,
      role: MANAGE_SIGNING_KEYS,
    };
    assert.equal(
      await client.read(contracts.acl, "getPermissionManager", [contracts.registry.address, MANAGE_SIGNING_KEYS]),
      AGENT,
    );
    assert.equal(
      (await client.read(contracts.router, "getStakingModule", [STAKING_MODULE_ID])).stakingModuleAddress,
      contracts.registry.address,
    );
    await checks.accessControl.checkAragonPermissionParams({
      ...permission,
      params: [aclParam(0, AclOp.EQ, NODE_OPERATOR_ID)],
    });
    await checks.accessControl.checkAragonPermissionGranted({ ...permission, args: [NODE_OPERATOR_ID] });
    await checks.accessControl.checkAragonPermissionNotGranted({
      ...permission,
      args: [NODE_OPERATOR_ID + 1n],
    });
    await checks.stakingRouter.checkNodeOperator({
      stakingModule: contracts.registry,
      operatorId: NODE_OPERATOR_ID,
      active: true,
    });

    const { voteEvents, voteId } = await passOmnibus();
    voteEvents.item(ITEM_TITLE);
    assert.isTrue(await client.read(deployment.omnibus, "isValidVoteScript", [voteId]));
  },

  testProposal: async ({ client, checks, passProposals }) => {
    const permission = { entity: KEYS_MANAGER, app: contracts.registry.address, role: MANAGE_SIGNING_KEYS };
    const [nonce, before, activeCount] = await Promise.all([
      client.read(contracts.registry, "getNonce"),
      client.read(contracts.registry, "getNodeOperator", [NODE_OPERATOR_ID, true]),
      client.read(contracts.registry, "getActiveNodeOperatorsCount"),
    ]);
    assert.notEqual(before[1], NEW_NAME);
    assert.notEqual(before[2], NEW_REWARD_ADDRESS);
    const [proposal] = (await passProposals()).proposalEvents;
    proposal.call(0, ev.accessControl.permissionRevoked(contracts.acl, permission));
    proposal.call(
      1,
      ev.accessControl.permissionGranted(contracts.acl, {
        ...permission,
        params: [aclParam(0, AclOp.EQ, NODE_OPERATOR_ID)],
      }),
    );
    proposal.call(
      2,
      ev.nodeOperators.nameSet(contracts.registry, { nodeOperatorId: NODE_OPERATOR_ID, name: NEW_NAME }),
    );
    proposal.call(
      3,
      ev.nodeOperators.rewardAddressSet(contracts.registry, {
        nodeOperatorId: NODE_OPERATOR_ID,
        rewardAddress: NEW_REWARD_ADDRESS,
      }),
    );
    proposal.call(
      4,
      ev.nodeOperators.targetValidatorsCountChanged(contracts.registry, {
        nodeOperatorId: NODE_OPERATOR_ID,
        targetLimitMode: TARGET_LIMIT_MODE,
        targetValidatorsCount: TARGET_VALIDATORS_COUNT,
        nonce: nonce + 1n,
      }),
    );
    proposal.call(
      5,
      ev.nodeOperators.activeSet(contracts.registry, {
        nodeOperatorId: NODE_OPERATOR_ID,
        active: false,
        nonce: nonce + 2n,
        vettedSigningKeysCount: before[3] > before[6] ? before[6] : undefined,
      }),
    );

    const permissionCheck = { ...permission, contracts: { acl: contracts.acl } };
    await checks.accessControl.checkAragonPermissionParams({
      ...permissionCheck,
      params: [aclParam(0, AclOp.EQ, NODE_OPERATOR_ID)],
    });
    await checks.accessControl.checkAragonPermissionGranted({ ...permissionCheck, args: [NODE_OPERATOR_ID] });
    await checks.accessControl.checkAragonPermissionNotGranted({
      ...permissionCheck,
      args: [NODE_OPERATOR_ID + 1n],
    });
    await checks.stakingRouter.checkNodeOperator({
      stakingModule: contracts.registry,
      operatorId: NODE_OPERATOR_ID,
      active: false,
      name: NEW_NAME,
      rewardAddress: NEW_REWARD_ADDRESS,
    });
    await checks.stakingRouter.checkNodeOperatorTargetValidatorsCount({
      stakingModule: contracts.registry,
      operatorId: NODE_OPERATOR_ID,
      targetLimitMode: TARGET_LIMIT_MODE,
      targetValidatorsCount: TARGET_VALIDATORS_COUNT,
    });
    assert.equal(await client.read(contracts.registry, "getNonce"), nonce + 2n);
    assert.equal(await client.read(contracts.registry, "getActiveNodeOperatorsCount"), activeCount - 1n);
    assert.equal((await client.read(contracts.registry, "getNodeOperator", [NODE_OPERATOR_ID, true]))[3], before[6]);

    await client.withSnapshot(async () => {
      await client.impersonate(KEYS_MANAGER, parseEther("1"));
      try {
        await rejects(
          client.write(contracts.registry, "removeSigningKeys", [NODE_OPERATOR_ID + 1n, 0n, 1n], {
            from: KEYS_MANAGER,
          }),
          /APP_AUTH_FAILED/,
        );
        const current = await client.read(contracts.registry, "getNodeOperator", [NODE_OPERATOR_ID, true]);
        assert.isTrue(current[5] > current[6], "The operator needs an unused key to exercise its permission");
        await client.write(contracts.registry, "removeSigningKeys", [NODE_OPERATOR_ID, current[6], 1n], {
          from: KEYS_MANAGER,
        });
        assert.equal(
          (await client.read(contracts.registry, "getNodeOperator", [NODE_OPERATOR_ID, true]))[5],
          current[5] - 1n,
        );
      } finally {
        await client.stopImpersonating(KEYS_MANAGER);
      }
    });
  },

  testFinalState: async ({ client, checks }) => {
    const permission = {
      contracts: { acl: contracts.acl },
      entity: KEYS_MANAGER,
      app: contracts.registry.address,
      role: MANAGE_SIGNING_KEYS,
    };
    await checks.accessControl.checkAragonPermissionGranted({ ...permission, args: [NODE_OPERATOR_ID] });
    await checks.accessControl.checkAragonPermissionNotGranted({ ...permission, args: [NODE_OPERATOR_ID + 1n] });
    await checks.stakingRouter.checkNodeOperator({
      stakingModule: contracts.registry,
      operatorId: NODE_OPERATOR_ID,
      active: false,
      name: NEW_NAME,
      rewardAddress: NEW_REWARD_ADDRESS,
    });
    await checks.stakingRouter.checkNodeOperatorTargetValidatorsCount({
      stakingModule: contracts.registry,
      operatorId: NODE_OPERATOR_ID,
      targetLimitMode: TARGET_LIMIT_MODE,
      targetValidatorsCount: TARGET_VALIDATORS_COUNT,
    });
  },
});
