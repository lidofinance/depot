# First vote through Depot: a guide for pilots

Two pilots run a vote. The first writes and tests the vote, deploys its contract and opens a PR. The second re-checks the merged result on a clean checkout and launches the vote. This guide lists their steps in order. For each step it says what to run, what to expect, and what to do when the result differs. The writing guide in the Depot repository (`docs/omnibuses/WRITING_OMNIBUS.md`) covers how a vote is structured and how to write one.

The work is split at the one step that cannot be undone. Everything before `omnibus:launch --broadcast` can be repeated, and a wrong deployment costs only gas. The launch puts the vote script and the link to its text on chain permanently. That step is given to a person who did not write the vote, so the calls get read by someone without the author's assumptions. Before the launch Depot also compares the deployed contract with the source in the repository.

| Pilot  | What they do                                                                        | What the wallet needs |
| ------ | ----------------------------------------------------------------------------------- | --------------------- |
| First  | creates the vote, tests it, reconciles it with the description, deploys, opens a PR | ETH for gas           |
| Second | re-checks on `main`, launches the vote, archives it                                 | ETH for gas and LDO   |

## Both pilots

### 1. Machine setup

Done once, by each pilot on their own machine. Follow the "Install" section of the Depot `README.md`, including "Verify the installation". It covers Node, Foundry, Docker memory, Apple Silicon, Linux and WSL.

The README sets up the RPC URLs. Deployment and launch need three more variables in `.env`:

| Variable              | What it is for                                        | When it is needed          |
| --------------------- | ----------------------------------------------------- | -------------------------- |
| `ETH_MAINNET_RPC_URL` | forking and sending to mainnet; needs an archive node | mainnet vote               |
| `ETH_HOODI_RPC_URL`   | the same for Hoodi                                    | Hoodi vote                 |
| `BNB_RPC_URL`         | forking and reading BNB for the vote's BNB checks     | vote with a message to BNB |
| `ETHERSCAN_TOKEN`     | contract verification                                 | deployment                 |
| `IPFS_CLUSTER_TOKEN`  | uploading the vote text to the Lido IPFS cluster      | launch                     |
| `PINATA_JWT`          | a second copy of the text on Pinata                   | launch, optional           |

The pilot's wallet lives in an encrypted keystore inside the repository (the `.keystores/` folder, ignored by git):

```bash
npm run ks:add -- <name>
```

The command asks for a private key and a password. `npm run ks:gen -- <name>` creates a new account instead, and `npm run ks:ls` lists the saved ones. The first pilot needs only ETH for the deployment gas. The second also needs LDO: without it the vote cannot be created.

## First pilot

The first pilot does not write the contract or run the tests by hand. An agent does that: Claude Code or Codex opened in the Depot repository. The pilot's own work is the description, the decisions and everything that touches a wallet.

### 2. Creating the vote

```bash
npm run omnibus:create
```

Run this command yourself, because it is interactive. It asks for the network, a name in the `yyyy_mm_dd_suffix` format, and whether the vote contains a protocol upgrade. Answer "yes" to the last question only for a real upgrade, because it turns on extra snapshot suites in every test run.

Four files appear in `omnibuses/ongoing/<network>/<name>/`:

| File                 | What it is                                                     | Who fills it in                     |
| -------------------- | -------------------------------------------------------------- | ----------------------------------- |
| `<name>.md`          | the description of the vote items the contract is written from | you                                 |
| `<name>.ipfs.md`     | the public text of the vote, uploaded to IPFS as is            | the agent drafts it, you approve it |
| `Omnibus_<name>.sol` | the contract with the list of calls                            | the agent                           |
| `<name>.ts`          | the wrapper with the vote checks                               | the agent                           |

Fill in `<name>.md`. The agent writes the contract from this file alone, so state every target, caller, amount and unit, and the order of the calls.

The file has two blocks. The vote items go between the `<!-- OMNIBUS_DESCRIPTION -->` markers. If an item submits a Dual Governance proposal, its description goes separately, between the `<!-- DG_PROPOSAL_DESCRIPTIONS -->` markers, under a `### Item N` heading. That text goes on chain character for character, and Depot checks it against the contract.

### 3. Writing and testing the vote

Start the agent by naming the skill:

```text
Use the omnibus-writer-sol skill: write the omnibus <name> from omnibuses/ongoing/<network>/<name>/<name>.md and test it
```

The agent writes the contract, the wrapper and a draft of `<name>.ipfs.md`. If the description lacks an address, an amount or a role, it stops and asks. It does not guess, and it writes your answer back into `<name>.md`.

Then it runs these checks without being asked:

| Command                            | What it checks                                            |
| ---------------------------------- | --------------------------------------------------------- |
| `npm run fmt:sol`                  | the contract is formatted                                 |
| `npm run omnibus:build -- <name>`  | the contract compiles                                     |
| `npm run omnibus:test -- <name>`   | the vote executes on a fork and leaves the expected state |
| `npm run types` and `npm run lint` | the wrapper is valid TypeScript                           |

`omnibus:test` starts a fork of the network, creates the vote on it, executes it together with all its DG proposals and runs the checks from the wrapper. Then it runs acceptance, a general check of the protocol state that does not depend on the particular vote.

The test starts a fresh fork at the latest block. If a local node is already running on `localhost:8545`, Depot uses that node with its current state and never resets it, so stop it before you start the agent.

When the agent reports back, check four things:

- The report shows this line for `omnibus:test`, and no check is listed as skipped or `NOT CHECKED`:

  ```text
  All tests for omnibus "<name>" have passed successfully
  ```

- The file `<name>.evm-script.hex` exists. The test saves the vote script there. Commit it with the vote: its diff in the PR shows whether the content of the vote has changed.
- `<name>.ipfs.md` says what you want published. Read it and approve it now. The text cannot be changed after the launch, and with a template or empty file Depot refuses even to rehearse the launch.
- The report ends with `multi-test: not run`. That is expected at this point (section 5).

| What the agent reports                                           | What it means and what to do                                                                                                                                                                                                                       |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Unexpected chain id 1 of the RPC node, expected 560048 (hoodi)` | The node on the port was forked from another network, or the RPC URL in `.env` points to the wrong one                                                                                                                                             |
| The run ends with `... of its checks did NOT run`                | A check of the vote did not run, so the vote is not fully tested. The `NOT CHECKED` line says what it takes to run it, for example setting `BNB_RPC_URL` for the BNB checks. Do that and run the test again                                        |
| The vote checks failed                                           | An error in the contract or in the wrapper. The agent fixes it and runs the test again                                                                                                                                                             |
| Acceptance failed, the vote checks are green                     | Stop, and do not let the agent edit the expectations. Acceptance compares the network with recorded expectations, so the cause is either the vote or an outdated expectation. An expectation is updated only from an independent deployment source |

The `--skip-acceptance` flag is for historical deployments and networks without configured expectations. It turns off the whole general check, so do not accept a green run of a live vote that used it.

### 4. Reconciling the description with the calls

The tests prove that the calls execute. They do not prove that the calls are the ones in the description, because a contract with a wrong recipient address executes just as well. Someone has to compare the two, and it cannot be the agent that wrote the contract. That agent asks you for a reviewer or for a separate agent without its context.

```bash
npx hardhat omnibus:trace <name>
```

The command prints the decoded calls, including those nested in DG proposals. The result of the comparison is a table in the PR: description item, address, function, arguments, and the source of each address (the deployed contracts page on docs.lido.fi or the `deployed-*.json` of the owning repository).

Before the launch the second pilot repeats the comparison without opening this table (section 8).

### 5. Multi-test

`omnibus:test` checks the vote with Depot's own tests. The multi-test applies the vote on a fork and runs the test suites of the protocol repositories on top of it, which catches breakage Depot has no check for.

The agent does not start it on its own, because the run is long and needs Docker. Ask for it once the vote is green:

```text
Run the multi-test for <name>
```

Stop your local node on `:8545` first. Otherwise the multi-test uses it in place of its own node, which is built for these suites.

The set of repositories depends on the network of the vote:

| Network | What runs                                                                   |
| ------- | --------------------------------------------------------------------------- |
| Mainnet | core, scripts, dual-governance, staking-modules, stonks                     |
| Hoodi   | core only; for the others it prints `Skipping …: no hoodi regression suite` |

The run is long. On the first run Depot builds a Docker image for each repository, then the fork warms up: on Hoodi the first core result appeared after nine minutes, and the whole suite took 35. There is no hang timeout. To check that the run is alive, run `docker ps` and look for `lido-<repository>` and `hh-rpc-node`.

The full output of each repository is in `logs/lido-<repository>.log`. The file is overwritten by the next run, so copy the log you need for the PR straight away.

The repositories run one after another, and the first red one stops the rest. So after core fails on mainnet, the other four have not run at all. Ask the agent to run them one by one (`--repo scripts` and so on), and check that its report names every repository.

| What the agent reports                                  | What to do                                                                                        |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `Container lido-<repository> exited with status code N` | The suite is red. The failed tests are in the log. Do not launch until every failure is explained |
| Exit code 137 or SIGKILL                                | Docker ran out of memory. Raise the limit to 12 GB and ask for the run again                      |

A red suite does not always mean an error in the vote, because the external repositories are taken at the head of their branch and can be red on their own. In December 2026 the core suite on Hoodi failed five tests, four about TopUp and one in "Staking Vaults Happy Path", on a vote that did not touch those contracts. The list changes with core, so check failures with the repository owners and not against this guide.

The vote is ready when the regression jobs in CI are green on the PR and their logs show that the suites ran for this vote. On a draft PR and on a PR from a fork these jobs are skipped and stay green without checking anything. CI applies every folder in `omnibuses/ongoing/<network>/` in name order, so someone else's vote left there gets into the run before yours. To reproduce that order locally, ask the agent to pass `--after <name,...>` to `omnibus:test` or `omnibus:multi-test`.

### 6. Deployment and verification

Deploy from a committed state. The sources of the local build go to Etherscan, and the auditor must be able to find them in the repository by commit.

Rehearse first: `npx hardhat omnibus:deploy <name>` without `--broadcast` does the same on a local fork, asks for the account but not the password, and records nothing.

Run `omnibus:trace` once more before deploying, because the deploy command does not show the calls. Before the confirmation it prints only the network, the wallet address and the balance.

```bash
npx hardhat omnibus:deploy <name> --broadcast
```

From this step on, only a human runs the commands. In the output below, check the last three lines: the contract address, the address saved to the wrapper, and the verification result.

```text
Network: hoodi
Deployer: 0x…
Balance: 95552525491669795
⚠ Make sure the cross-repository regression has passed: npm run omnibus:multi-test -- <name>
✔ Deploy omnibus contract(s) on chain 560048?
  Type "hoodi" to confirm: … hoodi
Sending transaction 0x…
✔ Contract "Omnibus_<name>" was successfully deployed at 0x…
Saved deployment.omnibus to omnibuses/ongoing/hoodi/<name>/<name>.ts
✔ Verified on Etherscan: https://hoodi.etherscan.io/address/0x…#code
```

The balance is printed in wei. The multi-test line is a reminder, and the deployment goes through even with a red multi-test.

After the deployment the address is recorded in the wrapper as `deployment.omnibus`. Commit this change, so the address appears in the PR diff and goes to audit. From this point the test and the launch compare the local `.sol` with the deployed contract and stop on a mismatch.

| What you see                                                          | What to do                                                                                                                                                                                  |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `⚠ The contract is not verified on Etherscan`                         | The contract is deployed but not verified. Do not redeploy: run `npx hardhat omnibus:verify <name>` from the same commit. On an already verified contract the command just confirms success |
| `ETHERSCAN_TOKEN is not set`                                          | Add the token to `.env` and repeat `omnibus:verify`                                                                                                                                         |
| `Do not rerun: check <hash> and the sender nonce in a block explorer` | The transaction may have been sent. Check the hash in an explorer, and only then decide whether to repeat                                                                                   |
| `Omnibus contracts already deployed at …`                             | The wrapper already holds an address. A new deployment is needed only when the calls change                                                                                                 |

If the calls change after the deployment, remove `deployment` from the wrapper, deploy again and send the new address for another audit.

Read the calls of a deployed contract with `omnibus:trace`. On Etherscan for Hoodi, `getOmnibusCalls` on the Read Contract tab returned an error although the contract itself answered correctly.

### 7. Handover to the second pilot

The first pilot's PR holds everything the reviewer, the auditor and the second pilot need:

- the four vote files and `<name>.evm-script.hex`;
- the contract address in the wrapper (`deployment.omnibus`);
- the table reconciling the description with the calls;
- the multi-test result and an explanation of every failure, if there were any.

The first pilot's work is done when the PR is merged into `main`, the regression jobs in CI are green on it, and the contract address has passed the audit. Then they give the second pilot the name of the vote. After the merge the first pilot changes the vote only through a new PR. If the calls change, that also means a new deployment and a new audit.

## Second pilot

### 8. Re-check before the launch

The second pilot works on a fresh `main` with no local changes:

```bash
git checkout main && git pull
git status
npm ci
```

`git status` must show a clean tree, because the launch compares the contract with the local source.

Then run five checks:

| Check                                           | The question it answers                                               |
| ----------------------------------------------- | --------------------------------------------------------------------- |
| `npx hardhat omnibus:trace <name>`              | Are the calls the ones in `<name>.md`?                                |
| `npm run omnibus:test -- <name>`                | Does the vote execute on today's state of the network?                |
| `npm run omnibus:multi-test -- <name>`          | Do the suites of the protocol repositories still pass after the vote? |
| `npx hardhat omnibus:verify <name>`             | Is the contract verified on Etherscan?                                |
| `npx hardhat omnibus:launch <name>` (rehearsal) | What exactly goes on chain: description, IPFS text, transaction?      |

The second pilot compares the calls with the description from the `omnibus:trace` output first, and only then looks at the table in the PR. They check the addresses against the same sources: the deployed contracts page on docs.lido.fi or the `deployed-*.json` of the owning repository.

`omnibus:test` and the multi-test run again on a fresh fork, because the network and the external repositories may have changed since the PR. Read the multi-test result the way section 5 describes: every red test needs an explanation before the launch.

The launch rehearsal without `--broadcast` asks for the account but not the password, because it impersonates the account on a fork and never opens the key. It uploads nothing to IPFS and writes nothing to files. It prints everything the real launch prints before the confirmation, so read the calls, the description and the IPFS text here.

If any check differs from what is expected, the second pilot stops and returns the vote to the first. They do not fix the vote themselves, because changing the calls means a new deployment and a new audit.

### 9. Launch

All of the following must hold before the launch:

- [ ] the first pilot's PR is merged, and the tree is clean on `main`;
- [ ] all five checks from section 8 passed;
- [ ] `<name>.ipfs.md` is approved by the first pilot;
- [ ] the contract address has passed the audit;
- [ ] the multi-test and the regression jobs in CI are green, or every failure is explained;
- [ ] the wallet holds LDO and ETH.

```bash
npx hardhat omnibus:launch <name> --broadcast
```

The launch has two phases, and the boundary between them is typing the network name.

Before the confirmation it changes nothing. It compares the deployed contract with the local source, prints the calls, the vote description, the IPFS text and the script, then asks for the account and password and shows the wallet's nonce and balances and the prepared transaction (`to` and `data`). Up to this point you can stop and nothing has changed.

After the confirmation it uploads the text to IPFS, waits until the cluster pins it on three peers, and waits until the text opens through the gateway the voting portal reads from. Both waits together take up to three and a half minutes. Only then is the transaction sent, and the vote number is written to the wrapper as `voteId`.

Without `IPFS_CLUSTER_TOKEN` the launch silently uploads the text to Pinata only, so find the upload line in the output and make sure it names the Lido cluster:

```text
Description uploaded to Lido IPFS cluster…, waiting for a gateway to serve it...
```

The launch does not check the LDO balance in advance, and it uploads the text before sending the transaction. A launch from a wallet without LDO therefore leaves the text in IPFS and creates no vote.

| What you see                                                                             | What to do                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Local contract source differs from deployment.omnibus …`                                | The source changed after the deployment. Restore the deployed version, or deploy and audit again                                                                              |
| `The upload to the Lido IPFS cluster failed` or `The Lido IPFS cluster has not pinned …` | The launch stopped and no transaction was sent. Contact DevOps, then run it again                                                                                             |
| The question "continue without uploading?"                                               | `.env` has no IPFS token at all. Answer "no" and add a token                                                                                                                  |
| The question whether to continue when the gateway did not serve the text                 | Open the CID from the output through `ipfs.filebase.io` or `gateway.pinata.cloud`. Continue only if the text opens: otherwise the portal shows the vote without a description |
| `Do not rerun: check <hash> …`                                                           | Do not rerun: a second run creates a second vote. Check the hash and the nonce in an explorer                                                                                 |
| The transaction went through, but `voteId` did not appear in the wrapper                 | Find the vote number in an explorer, write it into the wrapper and run `omnibus:test`: it checks the script and the description                                               |

### 10. After the launch

```bash
npm run omnibus:test -- <name>
```

With `voteId` recorded, the test checks the real vote: its script must match the contract, and the on-chain description must match `<name>.ipfs.md`. What it does next depends on the stage. While voting is open it executes the vote on a fork, and after execution it checks the final state. Run it right after the launch and once more after execution. Commit the `voteId` change in the wrapper.

When the vote and all its DG proposals are executed:

```bash
npx hardhat omnibus:archive <name>
```

The command reads the state from the network itself and refuses while anything is unfinished. It asks for the outcome of the vote (the line is prefilled from on-chain data and can be edited), writes it as the first line of the wrapper and moves the folder from `ongoing` to `archive`. A rejected vote and a vote with a cancelled proposal are archived the same way.
