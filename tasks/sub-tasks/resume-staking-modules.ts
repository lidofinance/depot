import { keccak256, maxUint256, toHex } from "viem";

import { CSModule_ABI } from "@/abi/CSModule.abi";
import { contract } from "@/src/contracts";
import type { DevRpcClient } from "@/src/network";

const AGENT = "0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c";
const CSM = "0xdA7dE2ECdDfccC6c3AF10108Db212ACBBf9EA83F";
const CSM0X02 = "0x792Cd25e4aE3578375031FB55e048E163A804F7B";

const RESUME_ROLE = keccak256(toHex("RESUME_ROLE"));
const GAS_BALANCE = 10n ** 18n;

/**
 * Resumes CSM and CSM 0x02 on a mainnet fork. The CSM committee paused both modules on 2026-12-30 until
 * 2027-01-20 12:16 UTC, and the proposal of 2027_01_04_mainnet_gloas reverts on a paused module. On mainnet it must be
 * executed after the pause ends; a fork made earlier reaches the execution too early.
 * The endless pause that this proposal sets is kept. Remove this step when 2027_01_04_mainnet_gloas is archived.
 */
export async function resumeStakingModules(client: DevRpcClient): Promise<void> {
  if (client.getNetworkName() !== "mainnet") {
    return;
  }
  for (const [name, address] of [
    ["CSM", CSM],
    ["CSM 0x02", CSM0X02],
  ] as const) {
    const module = contract(CSModule_ABI, address, name);
    const resumeSince = await client.read(module, "getResumeSinceTimestamp");
    if (resumeSince === maxUint256 || resumeSince <= BigInt(await client.getChainTime())) {
      continue;
    }

    const agentBalance = await client.viemClient.getBalance({ address: AGENT });
    await client.impersonate(AGENT, agentBalance + GAS_BALANCE);
    try {
      await client.write(module, "grantRole", [RESUME_ROLE, AGENT], { from: AGENT });
      await client.write(module, "resume", [], { from: AGENT });
      await client.write(module, "revokeRole", [RESUME_ROLE, AGENT], { from: AGENT });
    } finally {
      await client.stopImpersonating(AGENT, agentBalance);
    }
    const until = new Date(Number(resumeSince) * 1000).toISOString();
    console.log(`⚠ ${name} is paused on mainnet until ${until}: resumed on the fork only`);
  }
}
