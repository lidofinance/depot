import { assert } from "chai";
import hre from "hardhat";
import { rejects } from "node:assert/strict";
import { keccak256, parseAbi, parseEther, toHex } from "viem";

import { ACL_ABI } from "@/abi/ACL.abi";
import { Kernel_ABI } from "@/abi/Kernel.abi";
import { contract } from "@/src/contracts";
import { DevRpcClient } from "@/src/network";
import { expectedEvents as ev, Omnibus } from "@/src/omnibuses";

const AGENT = "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c";
const ACL = "0x9895F0F17cc1d1891b6f18ee0b483B6f221b37Bb";
const KERNEL = "0xb8FFC3Cd6e7Cf5a098A1c92F48009765B24088Dc";
const STRANGER = "0x0000000000000000000000000000000000000703";
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const OLD_IMPLEMENTATION = "0x0000000000000000000000000000000000000701";
const NEW_IMPLEMENTATION = "0x0000000000000000000000000000000000000702";
const APP_ID = keccak256(toHex("depot.agent-dg-kernel-example"));
const APP_BASES_NAMESPACE = keccak256(toHex("base"));
const APP_MANAGER_ROLE = keccak256(toHex("APP_MANAGER_ROLE"));
const ITEM_TITLE = "Submit a proposal to upgrade the fixture Kernel app";
const contracts = { acl: contract(ACL_ABI, ACL, "ACL"), kernel: contract(Kernel_ABI, KERNEL, "Kernel") };
const appAbi = parseAbi(["function version() view returns (uint256)"]);

async function checkApp(client: DevRpcClient, upgraded: boolean) {
  const implementation = await client.read(contracts.kernel, "getApp", [APP_BASES_NAMESPACE, APP_ID]);
  assert.equal(implementation.toLowerCase(), (upgraded ? NEW_IMPLEMENTATION : OLD_IMPLEMENTATION).toLowerCase());
  assert.equal(await client.read(contract(appAbi, implementation), "version", []), upgraded ? 2n : 1n);
  assert.isFalse(await client.read(contracts.acl, "hasPermission", [AGENT, KERNEL, APP_MANAGER_ROLE]));
  for (const caller of [AGENT, STRANGER] as const) {
    await rejects(
      client.simulate(contracts.kernel, "setApp", [APP_BASES_NAMESPACE, APP_ID, NEW_IMPLEMENTATION], {
        from: caller,
      }),
      /KERNEL_AUTH_FAILED/,
    );
  }
}

export default Omnibus.create({
  network: "mainnet",
  upgrade: false,
  voteId: undefined,

  testVote: async ({ client, deployment, passOmnibus }) => {
    assert.equal(await client.read(contracts.kernel, "getApp", [APP_BASES_NAMESPACE, APP_ID]), ZERO_ADDRESS);
    assert.equal(
      (await client.read(contracts.acl, "getPermissionManager", [KERNEL, APP_MANAGER_ROLE])).toLowerCase(),
      AGENT.toLowerCase(),
    );
    assert.isFalse(await client.read(contracts.acl, "hasPermission", [AGENT, KERNEL, APP_MANAGER_ROLE]));

    // Hardhat's scoped build emits artifacts only for its root source files.
    await hre.tasks.getTask("build").run({
      files: ["contracts/mocks/MockKernelAppImplementation.sol"],
      noTests: true,
      quiet: true,
    });
    await hre.artifacts.clearCache();

    // Fixture code lives at vote-local addresses; the deployed governance contracts remain intact.
    for (const [name, address] of [
      ["MockKernelAppImplementationV1", OLD_IMPLEMENTATION],
      ["MockKernelAppImplementationV2", NEW_IMPLEMENTATION],
    ] as const) {
      const existing = await client.viemClient.getCode({ address });
      assert.isTrue(existing === undefined || existing === "0x", `Fixture address ${address} is occupied`);
      const artifact = await hre.artifacts.readArtifact(name);
      await client.send("hardhat_setCode", [address, artifact.deployedBytecode]);
    }

    await client.impersonate(AGENT, parseEther("1"));
    try {
      await client.write(contracts.acl, "grantPermission", [AGENT, KERNEL, APP_MANAGER_ROLE], { from: AGENT });
      await client.write(contracts.kernel, "setApp", [APP_BASES_NAMESPACE, APP_ID, OLD_IMPLEMENTATION], {
        from: AGENT,
      });
      await client.write(contracts.acl, "revokePermission", [AGENT, KERNEL, APP_MANAGER_ROLE], { from: AGENT });
    } finally {
      await client.stopImpersonating(AGENT);
    }

    await checkApp(client, false);
    const { voteEvents, voteId } = await passOmnibus();
    voteEvents.item(ITEM_TITLE);
    assert.isTrue(await client.read(deployment.omnibus, "isValidVoteScript", [voteId]));
    await checkApp(client, false);
  },

  testProposal: async ({ client, passProposals }) => {
    await checkApp(client, false);
    const [proposal] = (await passProposals()).proposalEvents;

    proposal.call(
      0,
      ev.accessControl.permissionGranted(contracts.acl, { entity: AGENT, app: KERNEL, role: APP_MANAGER_ROLE }),
    );
    proposal.call(1, [
      ev.kernel.appImplementationUpdated(contracts.kernel, { appId: APP_ID, implementation: NEW_IMPLEMENTATION }),
      ev.accessControl.permissionRevoked(contracts.acl, { entity: AGENT, app: KERNEL, role: APP_MANAGER_ROLE }),
    ]);
    await checkApp(client, true);
  },

  testFinalState: async ({ client }) => {
    await checkApp(client, true);
  },
});
