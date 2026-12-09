import "dotenv/config";
import { HardhatUserConfig } from "hardhat/config";

import * as env from "./src/common/env";
import { omnibusTaskBuilders } from "./tasks/omnibuses";
import { keystoreTaskBuilders } from "./tasks/keystores";
import { abiTaskBuilders } from "./tasks/abi";

import { ContractInfoResolver } from "./src/contract-info-resolver/contract-info-resolver";
import { withCliErrorBoundary } from "./src/hardhat/task-errors";

const etherscanToken = env.ETHERSCAN_TOKEN();

if (etherscanToken) {
  ContractInfoResolver.setEtherscanToken(etherscanToken);
} else {
  console.warn(`⚠️  "ETHERSCAN_TOKEN" env variable wasn't set. Some methods may work incorrectly or fail.\n`);
}

const config: HardhatUserConfig = {
  tasks: [...omnibusTaskBuilders, ...keystoreTaskBuilders, ...abiTaskBuilders].map((taskBuilder) =>
    withCliErrorBoundary(taskBuilder.build()),
  ),
  paths: {
    sources: {
      solidity: ["contracts", "omnibuses"],
    },
  },
  solidity: {
    version: "0.8.26",
    settings: {
      viaIR: true,
      optimizer: {
        enabled: true,
        details: {
          yulDetails: {
            optimizerSteps: "u",
          },
        },
      },
    },
  },
  networks: {},
  // Hardhat knows the hardfork history of Ethereum networks only. To execute a call on a fork of another chain
  // (src/network/l2.ts) it needs that chain's history, to pick the EVM rules of the fork block.
  chainDescriptors: {
    // The Ethereum hardforks in BSCChainConfig of bnb-chain/bsc, params/config.go. BNB Smart Chain did not
    // have the Merge; its own hardforks (Kepler, Haber, Pascal, ...) do not change which of these rules apply.
    56: {
      name: "BNB Smart Chain",
      hardforkHistory: {
        muirGlacier: { blockNumber: 0 },
        berlin: { blockNumber: 31302048 },
        london: { blockNumber: 31302048 },
        shanghai: { timestamp: 1705996800 }, // 2024-01-23
        cancun: { timestamp: 1718863500 }, // 2024-06-20
        prague: { timestamp: 1742436600 }, // 2025-03-20
        osaka: { timestamp: 1777343400 }, // 2026-04-28
      },
    },
  },
};

export default config;
