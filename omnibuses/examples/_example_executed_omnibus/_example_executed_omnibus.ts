// Voting outcome: Voting passed and enacted
// Illustration of a wrapper after deploy, launch, execution and archive: the address and voteId are placeholders, omnibus:test cannot run it
import { assert } from "chai";

import { expectedEvents as ev, Omnibus } from "@/src/omnibuses";
import { contract } from "@/src/contracts";

import { Agent_ABI } from "@/abi/Agent.abi";
import { Finance_ABI } from "@/abi/Finance.abi";
import { MiniMeToken_ABI } from "@/abi/MiniMeToken.abi";

const LDO = "0x5A98FcBEA516Cf06857215779Fd812CA3beF1B32";
const AGENT = "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c";
const FINANCE = "0xB9E5CBB9CA5b0d659238807E84D0176930753d86";
const RECIPIENT = "0x0000000000000000000000000000000000000777";
const PAYMENT_AMOUNT = 10_000n * 10n ** 18n;
const ITEM_TITLE = "Transfer 10,000 LDO to test address";
const PAYMENT_REFERENCE = "Transfer 10,000 LDO to test address";

const contracts = {
  agent: contract(Agent_ABI, AGENT, "Agent"),
  ldo: contract(MiniMeToken_ABI, LDO, "LDO"),
  finance: contract(Finance_ABI, FINANCE, "Finance"),
};

const DEPLOYED_OMNIBUS_ADDRESS = "0x1111111111111111111111111111111111111111";

export default Omnibus.create({
  deployment: {
    omnibus: Omnibus.deployedContract(DEPLOYED_OMNIBUS_ADDRESS),
  },

  network: "mainnet",
  upgrade: false,

  voteId: 999999,

  testVote: async ({ client, checks, passOmnibus }) => {
    const [recipientBalanceBefore, agentBalanceBefore] = await Promise.all([
      client.read(contracts.ldo, "balanceOf", [RECIPIENT]),
      client.read(contracts.ldo, "balanceOf", [contracts.agent.address]),
    ]);

    const { voteEvents } = await passOmnibus();
    voteEvents.item(
      ITEM_TITLE,
      ev.finance.tokenPaid(
        { finance: contracts.finance, vault: contracts.agent, token: contracts.ldo },
        { recipient: RECIPIENT, amount: PAYMENT_AMOUNT, reference: PAYMENT_REFERENCE },
      ),
    );

    await checks.tokens.checkERC20Balance({
      token: contracts.ldo.address,
      account: RECIPIENT,
      expectedBalance: recipientBalanceBefore + PAYMENT_AMOUNT,
    });
    await checks.tokens.checkERC20Balance({
      token: contracts.ldo.address,
      account: contracts.agent.address,
      expectedBalance: agentBalanceBefore - PAYMENT_AMOUNT,
    });
  },

  testFinalState: async ({ client }) => {
    const recipientBalance = await client.read(contracts.ldo, "balanceOf", [RECIPIENT]);
    assert.isTrue(recipientBalance >= PAYMENT_AMOUNT, "Recipient holds less LDO than the vote transferred");
  },
});
