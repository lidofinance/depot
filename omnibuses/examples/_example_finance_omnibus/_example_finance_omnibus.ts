import { assert } from "chai";

import { Agent_ABI } from "@/abi/Agent.abi";
import { Finance_ABI } from "@/abi/Finance.abi";
import { Lido_ABI } from "@/abi/Lido.abi";
import { contract } from "@/src/contracts";
import { expectedEvents as ev, Omnibus } from "@/src/omnibuses";

const FINANCE = "0xB9E5CBB9CA5b0d659238807E84D0176930753d86";
const AGENT = "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c";
const STETH = "0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84";
const RECIPIENT = "0x95B521B4F55a447DB89f6a27f951713fC2035f3F";
const PAYMENT_AMOUNT = 2500n * 10n ** 18n;
const PAYMENT_REFERENCE = "Transfer 2500 stETH from Aragon Agent to Lido Labs Foundation operational multisig";
const ITEM_TITLE =
  "Transfer 2500 stETH 0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84 from Aragon Agent 0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c to Lido Labs Foundation operational multisig 0x95B521B4F55a447DB89f6a27f951713fC2035f3F";
const SOURCE_VOTE_ID = 200n;

const contracts = {
  finance: contract(Finance_ABI, FINANCE, "Finance"),
  vault: contract(Agent_ABI, AGENT, "Vault"),
  steth: contract(Lido_ABI, STETH, "Steth"),
};

export default Omnibus.create({
  network: "mainnet",
  upgrade: false,
  voteId: undefined,

  testVote: async ({ client, checks, passOmnibus, deployment }) => {
    assert.strictEqual(
      await client.read(deployment.omnibus, "isValidVoteScript", [SOURCE_VOTE_ID]),
      true,
      "EVM script differs from mainnet vote #200",
    );

    const { finance, vault, steth } = contracts;
    assert.equal((await client.read(finance, "vault", [])).toLowerCase(), vault.address.toLowerCase());

    const [vaultBalance, recipientBalance, vaultShares, recipientShares, shares] = await Promise.all([
      client.read(steth, "balanceOf", [vault.address]),
      client.read(steth, "balanceOf", [RECIPIENT]),
      client.read(steth, "sharesOf", [vault.address]),
      client.read(steth, "sharesOf", [RECIPIENT]),
      client.read(steth, "getSharesByPooledEth", [PAYMENT_AMOUNT]),
    ]);
    assert.isTrue(vaultBalance >= PAYMENT_AMOUNT, "Aragon Agent has insufficient stETH for the payment");

    const { voteEvents } = await passOmnibus();
    voteEvents.item(
      ITEM_TITLE,
      ev.finance.stethPaid(contracts, {
        recipient: RECIPIENT,
        amount: PAYMENT_AMOUNT,
        reference: PAYMENT_REFERENCE,
        shares,
      }),
    );

    await Promise.all([
      checks.tokens.checkERC20Balance({
        token: steth.address,
        account: vault.address,
        expectedBalance: vaultBalance - PAYMENT_AMOUNT,
        epsilon: 2,
      }),
      checks.tokens.checkERC20Balance({
        token: steth.address,
        account: RECIPIENT,
        expectedBalance: recipientBalance + PAYMENT_AMOUNT,
        epsilon: 2,
      }),
    ]);
    assert.equal(await client.read(steth, "sharesOf", [vault.address]), vaultShares - shares);
    assert.equal(await client.read(steth, "sharesOf", [RECIPIENT]), recipientShares + shares);
  },

  testFinalState: async ({ client }) => {
    const recipientBalance = await client.read(contracts.steth, "balanceOf", [RECIPIENT]);
    // stETH balances round down by up to 2 wei
    assert.isTrue(recipientBalance >= PAYMENT_AMOUNT - 2n, "Recipient holds less stETH than the vote transferred");
  },
});
