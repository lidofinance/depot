# Omnibus "2027-01-11 Mainnet CMC withdrawals"

## Omnibus Description

After the Izar hard fork Ethereum ignores withdrawal requests that name a validator by its BLS public key, and the Lido contracts know only these keys until the next core upgrade. This vote lets the Curated Module Committee (CMC) request full and partial withdrawals with the new leanXMSS keys, through a new TriggerableWithdrawalsGateway that replaces the current one. It also raises one limit of OracleReportSanityChecker, so that the oracle report with all exits and consolidations of the fork passes.

The vote follows [2027_01_04_mainnet_gloas](../2027_01_04_mainnet_gloas/2027_01_04_mainnet_gloas.md) and must be executed after it.

<!-- OMNIBUS_DESCRIPTION -->

1. Submit the replacement of the TriggerableWithdrawalsGateway for withdrawals by the Curated Module Committee and the consolidation limit for the Izar hard fork to Dual Governance

   1.1. Upgrade WithdrawalVault implementation and finalize the upgrade to version 5
   1.2. Register the new TriggerableWithdrawalsGateway on CircuitBreaker
   1.3. Unregister the old TriggerableWithdrawalsGateway from CircuitBreaker
   1.4. Grant CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE on OracleReportSanityChecker to Aragon Agent
   1.5. Set the consolidation ETH amount per day limit on OracleReportSanityChecker to 3500000
   1.6. Revoke CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT_MANAGER_ROLE on OracleReportSanityChecker from Aragon Agent
   1.7. Remove the old TriggerableWithdrawalsGateway from the Dual Governance tiebreaker sealable withdrawal blockers
   1.8. Add the new TriggerableWithdrawalsGateway to the Dual Governance tiebreaker sealable withdrawal blockers

<!-- OMNIBUS_DESCRIPTION -->

Items 1.1-1.6 are the six calls of one Aragon Agent forward, in this order. Items 1.7 and 1.8 are separate calls of the same proposal, made directly by the Dual Governance executor: only it may change this list.

## Dual Governance Proposal Descriptions

<!-- DG_PROPOSAL_DESCRIPTIONS -->

### Item 1

```text
Let the Curated Module Committee request full and partial withdrawals of validators of every staking module, within limits and from the execution of this proposal, so that Lido can withdraw validators after the Izar hard fork: upgrade WithdrawalVault to version 5 with the new TriggerableWithdrawalsGateway instead of the current one, which stops the forced exits through ValidatorsExitBusOracle and the staking module Ejectors; raise the daily consolidation limit of OracleReportSanityChecker to 3,500,000 ETH for the oracle reports at the fork; replace the gateway among the tiebreaker sealable withdrawal blockers of Dual Governance
```

<!-- DG_PROPOSAL_DESCRIPTIONS -->

## Effects

- The CMC can exit validators of every staking module from the execution of the proposal, before and after the Izar hard fork: the new gateway does not check the public keys. Its limits are the only bound. The deployer sets them before the vote, and only the DAO can change them later.
- The new gateway has no `triggerFullWithdrawals`. The forced exits through `triggerExits` of ValidatorsExitBusOracle and through the Ejectors of CSM, CSM 0x02 and Curated Module v2 stop when the proposal is executed. Oracle reports do not use the gateway and continue. The strikes penalty of bad performers in CSM and CSM 0x02 stops too: it is recorded in the same transaction as the forced exit.
- The tiebreaker committee of Dual Governance can act at once in a rage quit if the new gateway is paused for long, as it could for the old one.
- Another vote must return the consolidation limit to 205,875 ETH after the Izar hard fork.

## Execution

Execute only after the proposal of `2027_01_04_mainnet_gloas`: `finalizeUpgrade_v5` requires WithdrawalVault version 4, so this proposal reverts before that and can be executed later. That proposal also sets the consolidation limit to 205,875 ETH, so it would undo item 1.5 in the wrong order.

Execute before the Izar hard fork: without item 1.5 the AccountingOracle reports can revert for days after the fork.

## Addresses

Each address is a named constant in the vote files that use it. `VOTING` is only in `Omnibus_2027_01_11_mainnet_cmc_withdrawals.sol`, those under "Used by the fork test only" are only in `2027_01_11_mainnet_cmc_withdrawals.ts`, and all the others are in both.

| Constant                              | Address                                      | Source                                                                           |
| ------------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------- |
| `VOTING`                              | `0x2e59A20f205bB85a89C53f1936454680651E618e` | docs.lido.fi/deployed-contracts                                                  |
| `DUAL_GOVERNANCE`                     | `0xC1db28B3301331277e307FDCfF8DE28242A4486E` | docs.lido.fi/deployed-contracts                                                  |
| `AGENT`                               | `0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c` | docs.lido.fi/deployed-contracts                                                  |
| `WITHDRAWAL_VAULT`                    | `0xB9D7934878B5FB9610B3fE8A5e441e8fad7E293f` | docs.lido.fi/deployed-contracts                                                  |
| `NEW_WITHDRAWAL_VAULT_IMPLEMENTATION` | `TODO`                                       | Not deployed on mainnet yet                                                      |
| `NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY` | `TODO`                                       | Not deployed on mainnet yet                                                      |
| `OLD_TRIGGERABLE_WITHDRAWALS_GATEWAY` | `0xDC00116a0D3E064427dA2600449cfD2566B3037B` | docs.lido.fi/deployed-contracts                                                  |
| `CIRCUIT_BREAKER`                     | `0x6019CB557978296BA3C08a7B73225C0975DFB2F7` | docs.lido.fi/deployed-contracts                                                  |
| `CIRCUIT_BREAKER_COMMITTEE`           | `0x8772E3a2D86B9347A2688f9bc1808A6d8917760C` | pauser of the old TriggerableWithdrawalsGateway, docs.lido.fi/deployed-contracts |
| `ORACLE_REPORT_SANITY_CHECKER`        | `0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9` | docs.lido.fi/deployed-contracts                                                  |

### Used by the fork test only

| Constant                       | Address                                      | Source                                                    |
| ------------------------------ | -------------------------------------------- | --------------------------------------------------------- |
| `EMERGENCY_PROTECTED_TIMELOCK` | `0xCE0425301C85c5Ea2A0873A2dEe44d78E02D2316` | docs.lido.fi/deployed-contracts                           |
| `ADMIN_EXECUTOR`               | `0x23E0B465633FF5178808F4A75186E2F2F9537021` | docs.lido.fi/deployed-contracts                           |
| `LIDO_LOCATOR`                 | `0xC1d0b3DE6792Bf6b4b37EccdcC24e45978Cfd2Eb` | docs.lido.fi/deployed-contracts                           |
| `VALIDATORS_EXIT_BUS_ORACLE`   | `0x0De4Ea0184c2ad0BacA7183356Aea5B8d5Bf5c6e` | docs.lido.fi/deployed-contracts                           |
| `RESEAL_MANAGER`               | `0x7914b5a1539b97Bd0bbd155757F25FD79A522d24` | docs.lido.fi/deployed-contracts                           |
| `WITHDRAWAL_QUEUE`             | `0x889edC2eDab5f40e902b864aD4d7AdE8E412F9B1` | docs.lido.fi/deployed-contracts                           |
| `STAKING_ROUTER`               | `0xFdDf38947aFB03C621C71b06C9C70bce73f12999` | docs.lido.fi/deployed-contracts                           |
| `CM_COMMITTEE`                 | `0x2570e0b22AD904501dfB0d49575991ACB801dD91` | Curated Module Committee, docs.lido.fi/deployed-contracts |

## Values

| Constant                                                           | Value                                                  | Source                                                                                                           |
| ------------------------------------------------------------------ | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `CONSOLIDATION_ETH_AMOUNT_PER_DAY_LIMIT`                           | `3_500_000` ETH (previous `205_875`)                   | above the largest consolidation of one report at the fork, `MAX_CONSOLIDATED_ETH_AT_IZAR`                        |
| `MAX_CONSOLIDATED_ETH_AT_IZAR` (test only)                         | `3_262_933` ETH                                        | the validators balance of Curated Module v1 in StakingRouter at mainnet block 26743406                           |
| `MAX_EXITED_VALIDATORS_AT_IZAR` (test only)                        | `132_744`                                              | the deposited validators of the five modules that have not exited at mainnet block 26743406                      |
| `WITHDRAWAL_VAULT_VERSION` (test only)                             | `5` (previous `4`)                                     | WithdrawalVault of lidofinance/core, branch `pq-phase-2`                                                         |
| `NEW_TRIGGERABLE_WITHDRAWALS_GATEWAY_DEPLOYMENT_BLOCK` (test only) | `TODO`                                                 | the block of the transaction that creates the new gateway. A later block would hide earlier limits from the test |
| `COMMITTEE_PARTIAL_WITHDRAWALS_LIMIT` (test only)                  | `TODO`, placeholder: `100_000` ETH, `500` ETH per hour | set by the deployer, not approved yet                                                                            |
| `COMMITTEE_FULL_WITHDRAWALS_LIMIT` (test only)                     | `TODO`, placeholder: `200` validators, `1` per hour    | set by the deployer, not approved yet                                                                            |
| `ORACLE_REPORT_LIMITS` (test only), the fifteen unchanged fields   | as in `2027_01_04_mainnet_gloas`                       | [2027_01_04_mainnet_gloas.md](../2027_01_04_mainnet_gloas/2027_01_04_mainnet_gloas.md)                           |

## Interfaces and ABIs

This vote adds `IWithdrawalVaultV5` with `abi/WithdrawalVaultV5.abi.ts`, and `abi/TriggerableWithdrawalsGatewayV2.abi.ts`. The names have a suffix because `2027_01_04_mainnet_gloas` still uses version 4 of WithdrawalVault, and `ITriggerableWithdrawalsGateway` is the interface of the old gateway. Both come from the artifacts of lidofinance/core, branch `pq-phase-2`, commit `8cc877355`, saved as `interfaces/WithdrawalVaultV5.json` and `interfaces/TriggerableWithdrawalsGatewayV2.json`:

```bash
npm run abi:sync -- WithdrawalVaultV5 --from-file interfaces/WithdrawalVaultV5.json --methods finalizeUpgrade_v5
npm run abi:sync -- TriggerableWithdrawalsGatewayV2 --from-file interfaces/TriggerableWithdrawalsGatewayV2.json --skip-sol
```

It also adds the event helpers for `SealableWithdrawalBlockerRemoved` and `SealableWithdrawalBlockerAdded` of Dual Governance. The rest is already in the repository: `IWithdrawalsManagerProxy` (item 1.1, `proxy_upgradeTo(address,bytes)`), `ICircuitBreaker` (items 1.2 and 1.3, `registerPauser(address,address)`), `IDualGovernance` (items 1.7 and 1.8, `removeTiebreakerSealableWithdrawalBlocker(address)` and `addTiebreakerSealableWithdrawalBlocker(address)`), `IOracleReportSanityChecker` (item 1.5, `setConsolidationEthAmountPerDayLimit(uint256)`).
