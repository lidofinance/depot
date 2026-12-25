# 👷🏼 Depot

Depot builds, tests and launches Lido governance omnibuses. The Solidity vote contract defines the calls and Aragon EVM script; its TypeScript wrapper verifies state and events and handles custom deployment when needed.

## Install

Requirements: Node 22 (`.nvmrc`), Foundry nightly, Docker (`omnibus:multi-test` only).

### macOS and Linux

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
curl -L https://foundry.paradigm.xyz | bash
# restart the shell
foundryup --install nightly
```

Docker:

- Docker Desktop: Memory ≥ 12 GB (the core suite is killed at 8 GB).
- Apple Silicon: set `IMAGE_PLATFORM_CORE=linux/amd64` and `IMAGE_PLATFORM_STAKING_MODULES=linux/amd64` in `.env`.
- Docker Engine on Linux, without Docker Desktop: add `ETH_LOCAL_RPC_BIND_IP=0.0.0.0` to `.env`. Depot starts the fork node on `127.0.0.1:8545` and test containers reach it through `host.docker.internal`; Docker Desktop forwards this address to the node, Docker Engine does not, so the node must listen on all interfaces.

### Windows (WSL2)

Follow the section above inside Ubuntu, then:

1. WSL memory: create `%UserProfile%\.wslconfig`, then run `wsl --shutdown` in PowerShell. WSL gets half of the host RAM by default; the core suite is killed at 8 GB.
   ```ini
   [wsl2]
   memory=12GB
   ```
   Optional: add `swap=8GB` as a safety net if the host has less than 16 GB RAM.
2. Keep the repository under `~`, not `/mnt/c`.

### Setup

```bash
git submodule update --init
nvm install
npm ci
cp .env.example .env # set ETH_MAINNET_RPC_URL (archive node), ETH_HOODI_RPC_URL for Hoodi, BNB_RPC_URL for votes with BNB checks
```

### Verify the installation

```bash
npx hardhat compile
npm run types && npm test && npm run test:sol
npm run omnibus:test -- _example_tiny_omnibus                     # needs ETH_MAINNET_RPC_URL
npm run omnibus:multi-test -- _example_tiny_omnibus --repo stonks # needs ETH_MAINNET_RPC_URL and Docker
```

The last two commands run the example on a fresh mainnet fork: if they start and then fail in a check, the cause may be the current chain state rather than the installation.

Exit 137 or SIGKILL in Docker suites: raise Docker or WSL memory.

## Write an omnibus

Start with [the writing guide](docs/omnibuses/WRITING_OMNIBUS.md) and [examples catalogue](docs/omnibuses/README.md).

1. Run `npm run omnibus:create`: choose the network, enter the omnibus name `<name>` (`yyyy_mm_dd` or `yyyy_mm_dd_suffix`, e.g. `2026_12_01`) and whether the vote upgrades the protocol. It creates `omnibuses/ongoing/<network>/<name>/` with four files:

   | File                 | Content                                                                                                  |
   | -------------------- | -------------------------------------------------------------------------------------------------------- |
   | `<name>.md`          | Vote items in execution order with exact addresses and amounts; DG proposal descriptions. Not published. |
   | `<name>.ipfs.md`     | Public vote text. `omnibus:launch` uploads it to IPFS as is; it cannot change after the launch.          |
   | `Omnibus_<name>.sol` | Vote contract: the calls of every item from `<name>.md`.                                                 |
   | `<name>.ts`          | Test wrapper: network, `voteId` after the launch, state and event checks.                                |

   The tooling adds the rest: `omnibus:test` and `omnibus:launch` write `<name>.evm-script.hex`; in `<name>.ts`, `omnibus:deploy --broadcast` records `deployment` (a custom `deploy` prints it to paste), `omnibus:launch --broadcast` records `voteId` and `omnibus:archive` records the `Voting outcome` comment. The [executed example](omnibuses/examples/_example_executed_omnibus) shows the result.

2. Fill `<name>.md` and `<name>.ipfs.md`.
3. Implement `Omnibus_<name>.sol` and `<name>.ts`, by hand or with the agent prompt below.
4. Build with `npm run omnibus:build -- <name>` and [test](#test-an-omnibus) before deployment or launch. No command checks the addresses: a reviewer other than the author confirms each one against an official source ([Addresses and titles](docs/omnibuses/WRITING_OMNIBUS.md#addresses-and-titles)).

For agent-assisted work with the [omnibus-writer-sol](.agents/skills/omnibus-writer-sol/SKILL.md) skill, give the agent this prompt after step 2, replacing `<network>` and `<name>`:

```text
Use the omnibus-writer-sol skill to implement the omnibus <name> from omnibuses/ongoing/<network>/<name>/<name>.md: write the Solidity contract and the TypeScript test, then build it and run omnibus:test. Ask me about anything the description does not specify; do not deploy or launch.
```

Use `npm run abi:sync -- <ContractName>` (e.g. `StakingRouter`) when a required ABI/interface is missing or stale; it generates the TypeScript ABI and Solidity interface for that contract. Follow [ABI sync](docs/ABI_SYNC.md) for source selection, proxy handling, filtering and verification. Confirm the intended deployment/version first.

## Test an omnibus

```bash
npm run omnibus:test -- <name>       # vote, DG proposals and checks on a local fork
npm run omnibus:multi-test -- <name> # regression suites of other repositories after the vote
npx hardhat omnibus:trace <name>     # call trace of the vote execution
```

- `<name>`: the omnibus name given to `omnibus:create`.
- `omnibus:trace` starts its own Anvil fork at the latest block on a free local port and stops it when tracing finishes. It ignores `ETH_LOCAL_RPC_PORT` and requires Foundry's `anvil` on `PATH`.
- For votes or DG proposals already executed on-chain, the upstream RPC must support `debug_traceTransaction` with `callTracer` and logs. Archive state alone is insufficient.
- `omnibus:test` reuses a local node on `ETH_LOCAL_RPC_PORT` (default `8545`) when available or starts an in-process Hardhat fork. To replay an executed vote, use `--fork-block <block>` with `omnibus:test` or `omnibus:multi-test` and choose a block before execution.
- `--repo core|scripts|dual-governance|staking-modules|stonks` limits multi-test to one repository.
- `omnibus:multi-test` is required before deployment and launch, and `omnibus:test` does not run it: the author starts it once the vote items are final ([Cross-repository checks](docs/omnibuses/WRITING_OMNIBUS.md#cross-repository-checks)).

Details: [writing guide](docs/omnibuses/WRITING_OMNIBUS.md); Depot's own tests: [CONTRIBUTING.md](CONTRIBUTING.md).

## Deployment and launch

Use `npx hardhat omnibus:deploy <name>` and `npx hardhat omnibus:launch <name>` for local rehearsals on a local dev node, without unlocking the key or uploading to IPFS. Public transactions require `--broadcast`, typing the network name to confirm, and are performed only by a human. Follow the [deployment runbook](docs/omnibuses/WRITING_OMNIBUS.md#7-rehearse-deployment-and-launch) before running either path.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for TypeScript, ESM, testing and formatting conventions. Agents start with [AGENTS.md](AGENTS.md). To inspect available task arguments, run `npx hardhat --help` or `npx hardhat <task-name> --help`.
