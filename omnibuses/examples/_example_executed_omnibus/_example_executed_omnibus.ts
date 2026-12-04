// Voting outcome: Voting passed and enacted
// Illustration of a wrapper after deploy, launch, execution and archive: the address and voteId are placeholders, omnibus:test cannot run it
import { assert } from "chai";
import { parseAbi } from "viem";

import { expectedEvents as ev, Omnibus } from "@/src/omnibuses";
import { contract } from "@/src/contracts";

import { Agent_ABI } from "@/abi/Agent.abi";
import { Finance_ABI } from "@/abi/Finance.abi";
import { MiniMeToken_ABI } from "@/abi/MiniMeToken.abi";

const LDO = "0x5A98FcBEA516Cf06857215779Fd812CA3beF1B32";
const AGENT = "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c";
const FINANCE = "0xB9E5CBB9CA5b0d659238807E84D0176930753d86";

const contracts = {
  agent: contract(Agent_ABI, AGENT, "Agent"),
  ldo: contract(MiniMeToken_ABI, LDO, "LDO"),
  finance: contract(Finance_ABI, FINANCE, "Finance"),
};

const voteConstantsAbi = parseAbi([
  "function PAYMENT_AMOUNT() view returns (uint256)",
  "function RECIPIENT() view returns (address)",
  "function ITEM_TITLE() view returns (string)",
]);

const DEPLOYED_OMNIBUS_ADDRESS = "0x1111111111111111111111111111111111111111";

export default Omnibus.create({
  deployment: {
    omnibus: Omnibus.deployedContract(DEPLOYED_OMNIBUS_ADDRESS),
  },

  network: "mainnet",
  upgrade: false,

  voteId: 999999,

  testVote: async ({ client, checks, passOmnibus, deployment }) => {
    const voteConstants = contract(voteConstantsAbi, deployment.omnibus.address);
    const [amount, recipient, title] = await Promise.all([
      client.read(voteConstants, "PAYMENT_AMOUNT", []),
      client.read(voteConstants, "RECIPIENT", []),
      client.read(voteConstants, "ITEM_TITLE", []),
    ]);
    const [recipientBalanceBefore, agentBalanceBefore] = await Promise.all([
      client.read(contracts.ldo, "balanceOf", [recipient]),
      client.read(contracts.ldo, "balanceOf", [contracts.agent.address]),
    ]);

    const { voteEvents } = await passOmnibus();
    voteEvents.item(
      title,
      ev.finance.tokenPaid(
        { finance: contracts.finance, vault: contracts.agent, token: contracts.ldo },
        { recipient, amount, reference: title },
      ),
    );

    await checks.tokens.checkERC20Balance({
      token: contracts.ldo.address,
      account: recipient,
      expectedBalance: recipientBalanceBefore + amount,
    });
    await checks.tokens.checkERC20Balance({
      token: contracts.ldo.address,
      account: contracts.agent.address,
      expectedBalance: agentBalanceBefore - amount,
    });
  },

  testFinalState: async ({ client, deployment }) => {
    const voteConstants = contract(voteConstantsAbi, deployment.omnibus.address);
    const [amount, recipient] = await Promise.all([
      client.read(voteConstants, "PAYMENT_AMOUNT", []),
      client.read(voteConstants, "RECIPIENT", []),
    ]);
    const recipientBalance = await client.read(contracts.ldo, "balanceOf", [recipient]);
    assert.isTrue(recipientBalance >= amount, "Recipient holds less LDO than the vote transferred");
  },
});
