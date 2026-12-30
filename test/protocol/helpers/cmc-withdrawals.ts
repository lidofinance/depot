import { parseAbi } from "viem";
import { contract } from "@/src/contracts";
import { DevRpcClient } from "@/src/network";

const MAINNET_WITHDRAWAL_VAULT = "0xB9D7934878B5FB9610B3fE8A5e441e8fad7E293f";

/**
 * Tells whether the mainnet vote 2027_01_11_mainnet_cmc_withdrawals is executed: it moves WithdrawalVault to version 5.
 * CI tests the vote 2027_01_04_mainnet_gloas before it with the same suites, so the expectations have both states.
 * Remove this helper with the older expectations when 2027_01_11_mainnet_cmc_withdrawals is archived.
 */
export async function isCmcWithdrawalsVoteExecuted(client: DevRpcClient, network: string): Promise<boolean> {
  if (network !== "mainnet") {
    return false;
  }
  const vault = contract(parseAbi(["function getContractVersion() view returns (uint256)"]), MAINNET_WITHDRAWAL_VAULT);
  return (await client.read(vault, "getContractVersion")) >= 5n;
}
