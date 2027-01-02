# Omnibus "2027-01-04 Mainnet Gloas"

## Omnibus Description

Mainnet vote for the on-chain part of LIP-43 (Glamsterdam/Gloas compatibility) and for [LIP-46](https://github.com/lidofinance/lido-improvement-proposals/blob/d09399521d57f4418d1186fba07f520a4402a8b5/LIPS/lip-46.md) (PQ material registration for staking modules). Items, order and titles of the LIP-43 part follow the executed Hoodi vote `omnibuses/archive/hoodi/2026_12_11_hoodi_gloas`, except its item 1.8, since the StakingRouter max top-up per block is not changed on mainnet, item 1.1.5, which installs the WithdrawalVault implementation of LIP-46, and the execution window of item 1.4, which is 14:00-23:00 instead of 06:00-23:00 UTC. The Hoodi vote has no execution deadline (item 1.5). The title of item 1 also names the PQ material registration, the consolidation changes, the CSM pauses, the stVaults sunset and the dismissal of the MEV-Boost Relay Allowed List manager. The values of the sanity limits and of the ValidatorsExitBusOracle report limit are the ones LIP-43 specifies. In the replacement blocks (items 1.1.6-1.1.27) the old contract is revoked and unregistered first, then the new one is granted and registered. Item 1.1.5 is the LIP-46 part. The new WithdrawalVault implementation carries the changes of both LIPs, and the item also calls `finalizeUpgrade_v4`: the function has no caller check, so it runs in the same call as the upgrade. The roles of the PQ contracts are granted at their deployment. Only the Curated Module Committee pauses and resumes these contracts, so the vote does not register them on CircuitBreaker. The vote does not set the address of the EIP-8483 registration contract: the Curated Module committee sets it once after the vote, and until then every PQ request reverts. Items 1.2.1-1.2.19 follow the [Core Staking PQAI plan](https://research.lido.fi/t/lido-core-staking-pqai-plan/12348/10). Item 1.2.1 lets the Curated Module Committee allow consolidation pairs on ConsolidationMigrator itself, next to Easy Track; it already can disallow them. Items 1.2.2-1.2.4 double the restore rate of the request limit of the new ConsolidationGateway from 1 to 2 requests every 30 seconds and keep its maximum of 2900; LIP-43 leaves the limit unchanged. Items 1.2.5-1.2.16 pause CSM and CSM 0x02 indefinitely, which stops new node operators and key uploads. The CSM Committee already [paused both modules](https://research.lido.fi/t/lido-core-staking-pqai-plan/12348/12) through CircuitBreaker for 21 days on 2026-12-30. A paused module rejects a new pause, so the vote resumes each module and pauses it again in the same transaction. Items 1.2.17-1.2.19 raise the top-up queue limit of CSM 0x02 from 32 to 255, the largest value the module accepts. Items 1.3.1-1.3.11 and item 5 are not part of either LIP either: they are the stVaults sunset, following the [stVaults wind-down proposal](https://research.lido.fi/t/wind-down-stvaults/12360). Items 1.3.1 and 5 let the stVaults Committee recall the debt of vaults (`setLiabilitySharesTarget`) through Easy Track: the committee is the trusted caller of the factory, and its motions call VaultHub through VaultsAdapter, which gets the role. The factory is registered when the vote is enacted, and its motions can be enacted only after the proposal grants the role. Item 1.3.5 lets the committee disconnect vaults (`disconnect`) directly. Items 1.3.2-1.3.4 set the max external ratio on Lido from 3000 to 0 basis points, so vaults cannot mint new stETH. Items 1.3.6-1.3.8 raise the share limit of the default tier to `type(uint96).max`: VaultHub rejects a connection with a share limit above 10% of all stETH shares, and every new vault connects through the default tier, so new connections revert. Items 1.3.9-1.3.11 pause PredepositGuarantee indefinitely: predeposits, validator activations, top-ups, proofs and the withdrawals of node operator balances and guarantor refunds revert until it is resumed. Its pause role is not the `PAUSE_ROLE` of CSM. Item 1.3.3 must stay before item 1.3.7: in the other order the default tier has no cap while minting is still open. The vote has no per-vault calls, since a vault that disconnects before the execution would make the proposal fail. Item 1.1.49 and items 2-4 are not part of either LIP: they dismiss the manager of the MEV-Boost Relay Allowed List and remove the three Easy Track factories through which the Relay Maintenance Committee manages the list, following the [updated MEV policy proposal](https://research.lido.fi/t/proposal-updated-mev-policy-for-lido/12183).

<!-- OMNIBUS_DESCRIPTION -->

1. Submit a Dual Governance proposal to upgrade protocol to ensure Ethereum's Glamsterdam compatibility (LIP-43), enable PQ Registration (LIP-46), retire on-chain MEV Boost Relay Allowed List, accelerate CMv1 to CMv2 consolidations, indefinitely pause both CSMs, increase CSM 0x02 top-up queue limit, and wind down stVaults

   1.1.1. Upgrade LidoLocator implementation
   1.1.2. Upgrade PredepositGuarantee implementation
   1.1.3. Upgrade TopUpGateway implementation
   1.1.4. Upgrade ConsolidationBus implementation
   1.1.5. Upgrade WithdrawalVault implementation for Gloas (LIP-43) and PQ material registration (LIP-46), and finalize the upgrade to version 4
   1.1.6. Revoke REPORT_VALIDATOR_EXITING_STATUS_ROLE on StakingRouter from the old ValidatorExitDelayVerifier
   1.1.7. Grant REPORT_VALIDATOR_EXITING_STATUS_ROLE on StakingRouter to the new ValidatorExitDelayVerifier
   1.1.8. Unregister the old ConsolidationGateway from CircuitBreaker
   1.1.9. Register the new ConsolidationGateway on CircuitBreaker
   1.1.10. Revoke VERIFIER_ROLE on CSM from the old CSM Verifier
   1.1.11. Revoke REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on CSM from the old CSM Verifier
   1.1.12. Unregister the old CSM Verifier from CircuitBreaker
   1.1.13. Grant VERIFIER_ROLE on CSM to the new CSM Verifier
   1.1.14. Grant REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on CSM to the new CSM Verifier
   1.1.15. Register the new CSM Verifier on CircuitBreaker
   1.1.16. Revoke VERIFIER_ROLE on CSM 0x02 from the old CSM 0x02 Verifier
   1.1.17. Revoke REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on CSM 0x02 from the old CSM 0x02 Verifier
   1.1.18. Unregister the old CSM 0x02 Verifier from CircuitBreaker
   1.1.19. Grant VERIFIER_ROLE on CSM 0x02 to the new CSM 0x02 Verifier
   1.1.20. Grant REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on CSM 0x02 to the new CSM 0x02 Verifier
   1.1.21. Register the new CSM 0x02 Verifier on CircuitBreaker
   1.1.22. Revoke VERIFIER_ROLE on Curated Module v2 from the old Curated Module v2 Verifier
   1.1.23. Revoke REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on Curated Module v2 from the old Curated Module v2 Verifier
   1.1.24. Unregister the old Curated Module v2 Verifier from CircuitBreaker
   1.1.25. Grant VERIFIER_ROLE on Curated Module v2 to the new Curated Module v2 Verifier
   1.1.26. Grant REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on Curated Module v2 to the new Curated Module v2 Verifier
   1.1.27. Register the new Curated Module v2 Verifier on CircuitBreaker
   1.1.28. Grant EXIT_REQUEST_LIMIT_MANAGER_ROLE on ValidatorsExitBusOracle to Aragon Agent
   1.1.29. Set the max validators per report on ValidatorsExitBusOracle to 500
   1.1.30. Revoke EXIT_REQUEST_LIMIT_MANAGER_ROLE on ValidatorsExitBusOracle from Aragon Agent
   1.1.31. Grant ALL_LIMITS_MANAGER_ROLE on OracleReportSanityChecker to Aragon Agent
   1.1.32. Update OracleReportSanityChecker limits: exited 411975, consolidation 205875, max exit requested 11520
   1.1.33. Revoke ALL_LIMITS_MANAGER_ROLE on OracleReportSanityChecker from Aragon Agent
   1.1.34. Grant MANAGE_CONSENSUS_VERSION_ROLE on AccountingOracle to Aragon Agent
   1.1.35. Set the AccountingOracle consensus version to 7
   1.1.36. Revoke MANAGE_CONSENSUS_VERSION_ROLE on AccountingOracle from Aragon Agent
   1.1.37. Grant MANAGE_CONSENSUS_VERSION_ROLE on ValidatorsExitBusOracle to Aragon Agent
   1.1.38. Set the ValidatorsExitBusOracle consensus version to 6
   1.1.39. Revoke MANAGE_CONSENSUS_VERSION_ROLE on ValidatorsExitBusOracle from Aragon Agent
   1.1.40. Grant MANAGE_CONSENSUS_VERSION_ROLE on CSM FeeOracle to Aragon Agent
   1.1.41. Set the CSM FeeOracle consensus version to 5
   1.1.42. Revoke MANAGE_CONSENSUS_VERSION_ROLE on CSM FeeOracle from Aragon Agent
   1.1.43. Grant MANAGE_CONSENSUS_VERSION_ROLE on CSM 0x02 FeeOracle to Aragon Agent
   1.1.44. Set the CSM 0x02 FeeOracle consensus version to 5
   1.1.45. Revoke MANAGE_CONSENSUS_VERSION_ROLE on CSM 0x02 FeeOracle from Aragon Agent
   1.1.46. Grant MANAGE_CONSENSUS_VERSION_ROLE on Curated Module v2 FeeOracle to Aragon Agent
   1.1.47. Set the Curated Module v2 FeeOracle consensus version to 5
   1.1.48. Revoke MANAGE_CONSENSUS_VERSION_ROLE on Curated Module v2 FeeOracle from Aragon Agent
   1.1.49. Dismiss the manager of the MEV-Boost Relay Allowed List
   1.2.1. Grant ALLOW_PAIR_ROLE on ConsolidationMigrator to the Curated Module Committee
   1.2.2. Grant CONSOLIDATION_LIMIT_MANAGER_ROLE on the new ConsolidationGateway to Aragon Agent
   1.2.3. Set the request limit on the new ConsolidationGateway: max 2900, 2 per 30 seconds
   1.2.4. Revoke CONSOLIDATION_LIMIT_MANAGER_ROLE on the new ConsolidationGateway from Aragon Agent
   1.2.5. Grant RESUME_ROLE on CSM to Aragon Agent
   1.2.6. Resume CSM
   1.2.7. Revoke RESUME_ROLE on CSM from Aragon Agent
   1.2.8. Grant PAUSE_ROLE on CSM to Aragon Agent
   1.2.9. Pause CSM indefinitely
   1.2.10. Revoke PAUSE_ROLE on CSM from Aragon Agent
   1.2.11. Grant RESUME_ROLE on CSM 0x02 to Aragon Agent
   1.2.12. Resume CSM 0x02
   1.2.13. Revoke RESUME_ROLE on CSM 0x02 from Aragon Agent
   1.2.14. Grant PAUSE_ROLE on CSM 0x02 to Aragon Agent
   1.2.15. Pause CSM 0x02 indefinitely
   1.2.16. Revoke PAUSE_ROLE on CSM 0x02 from Aragon Agent
   1.2.17. Grant MANAGE_TOP_UP_QUEUE_ROLE on CSM 0x02 to Aragon Agent
   1.2.18. Set the top-up queue limit on CSM 0x02 to 255
   1.2.19. Revoke MANAGE_TOP_UP_QUEUE_ROLE on CSM 0x02 from Aragon Agent
   1.3.1. Grant REDEMPTION_MASTER_ROLE on VaultHub to VaultsAdapter
   1.3.2. Grant STAKING_CONTROL_ROLE on Lido to Aragon Agent
   1.3.3. Set the max external ratio on Lido to 0
   1.3.4. Revoke STAKING_CONTROL_ROLE on Lido from Aragon Agent
   1.3.5. Grant VAULT_MASTER_ROLE on VaultHub to the stVaults Committee
   1.3.6. Grant REGISTRY_ROLE on OperatorGrid to Aragon Agent
   1.3.7. Set the default tier share limit on OperatorGrid to the uint96 maximum to block new vault connections
   1.3.8. Revoke REGISTRY_ROLE on OperatorGrid from Aragon Agent
   1.3.9. Grant PAUSE_ROLE on PredepositGuarantee to Aragon Agent
   1.3.10. Pause PredepositGuarantee indefinitely
   1.3.11. Revoke PAUSE_ROLE on PredepositGuarantee from Aragon Agent
   1.4. Set time window constraint (14:00 - 23:00 UTC) for Dual Governance Proposal execution
   1.5. Set time constraint (before 2027-01-19 23:00 UTC) for Dual Governance Proposal execution

2. Remove AddMEVBoostRelays EVM script factory 0x00A3D6260f70b1660c8646Ef25D0820EFFd7bE60 from Easy Track
3. Remove RemoveMEVBoostRelays EVM script factory 0x9721c0f77E3Ea40eD592B9DCf3032DaF269c0306 from Easy Track
4. Remove EditMEVBoostRelay EVM script factory 0x6b7863f2c7dEE99D3b744fDAEDbEB1aeCC025535 from Easy Track
5. Add SetLiabilitySharesTargetInVaultHub EVM script factory 0x647DeE7bF33e44829e6430F7A08F63b3319694f0 to Easy Track

<!-- OMNIBUS_DESCRIPTION -->

Items 1.1.1-1.1.49 are the 49 calls of one Aragon Agent forward, items 1.2.1-1.2.19 the 19 calls of a second one and items 1.3.1-1.3.11 the 11 calls of a third one, in this order. Items 1.4 and 1.5 are separate calls of the same proposal, made directly by the Dual Governance executor. Items 2-5 are direct calls of Aragon Voting, outside the Dual Governance proposal: they take effect when the vote is enacted.

## Dual Governance Proposal Descriptions

<!-- DG_PROPOSAL_DESCRIPTIONS -->

### Item 1

```text
Upgrade protocol to ensure Ethereum's Glamsterdam compatibility (LIP-43), enable PQ Registration (LIP-46), retire on-chain MEV Boost Relay Allowed List, accelerate CMv1 to CMv2 consolidations, indefinitely pause both CSMs and increase CSM 0x02 top-up queue limit, wind down stVaults
```

<!-- DG_PROPOSAL_DESCRIPTIONS -->

## Addresses

Each address is a named constant in the vote files that use it: `VOTING` and `DUAL_GOVERNANCE` only in `Omnibus_2027_01_04_mainnet_gloas.sol`, those under "Used by the fork test only" only in `2027_01_04_mainnet_gloas.ts`, and all the others in both. The source of each address is the mainnet page of [docs.lido.fi deployed contracts](https://docs.lido.fi/deployed-contracts/). The `NEW_*` and PQ contracts are not listed there before the vote: their sources are the deployment artifacts linked below.

### Governance and infrastructure

| Constant                     | Address                                      | Source                          |
| ---------------------------- | -------------------------------------------- | ------------------------------- |
| `VOTING`                     | `0x2e59A20f205bB85a89C53f1936454680651E618e` | docs.lido.fi/deployed-contracts |
| `DUAL_GOVERNANCE`            | `0xC1db28B3301331277e307FDCfF8DE28242A4486E` | docs.lido.fi/deployed-contracts |
| `AGENT`                      | `0x3e40D73EB977Dc6a537aF587D48316feE66E9C8c` | docs.lido.fi/deployed-contracts |
| `TIME_CONSTRAINTS`           | `0x2a30F5aC03187674553024296bed35Aa49749DDa` | docs.lido.fi/deployed-contracts |
| `LIDO_LOCATOR`               | `0xC1d0b3DE6792Bf6b4b37EccdcC24e45978Cfd2Eb` | docs.lido.fi/deployed-contracts |
| `STAKING_ROUTER`             | `0xFdDf38947aFB03C621C71b06C9C70bce73f12999` | docs.lido.fi/deployed-contracts |
| `WITHDRAWAL_VAULT`           | `0xB9D7934878B5FB9610B3fE8A5e441e8fad7E293f` | docs.lido.fi/deployed-contracts |
| `ACCOUNTING_ORACLE`          | `0x852deD011285fe67063a08005c71a85690503Cee` | docs.lido.fi/deployed-contracts |
| `VALIDATORS_EXIT_BUS_ORACLE` | `0x0De4Ea0184c2ad0BacA7183356Aea5B8d5Bf5c6e` | docs.lido.fi/deployed-contracts |

### Easy Track and MEV-Boost Relay Allowed List

| Constant                          | Address                                      | Source                          |
| --------------------------------- | -------------------------------------------- | ------------------------------- |
| `EASY_TRACK`                      | `0xF0211b7660680B49De1A7E9f25C65660F0a13Fea` | docs.lido.fi/deployed-contracts |
| `ADD_MEV_BOOST_RELAYS_FACTORY`    | `0x00A3D6260f70b1660c8646Ef25D0820EFFd7bE60` | docs.lido.fi/deployed-contracts |
| `REMOVE_MEV_BOOST_RELAYS_FACTORY` | `0x9721c0f77E3Ea40eD592B9DCf3032DaF269c0306` | docs.lido.fi/deployed-contracts |
| `EDIT_MEV_BOOST_RELAY_FACTORY`    | `0x6b7863f2c7dEE99D3b744fDAEDbEB1aeCC025535` | docs.lido.fi/deployed-contracts |
| `RELAY_ALLOWED_LIST`              | `0xF95f069F9AD107938F6ba802a3da87892298610E` | docs.lido.fi/deployed-contracts |

### Core contracts

| Constant                                  | Address                                      | Source                                                                                                        |
| ----------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `CIRCUIT_BREAKER`                         | `0x6019CB557978296BA3C08a7B73225C0975DFB2F7` | docs.lido.fi/deployed-contracts                                                                               |
| `CIRCUIT_BREAKER_COMMITTEE`               | `0x8772E3a2D86B9347A2688f9bc1808A6d8917760C` | pauser of the old ConsolidationGateway, docs.lido.fi/deployed-contracts                                       |
| `PREDEPOSIT_GUARANTEE`                    | `0xF4bF42c6D6A0E38825785048124DBAD6c9eaaac3` | docs.lido.fi/deployed-contracts                                                                               |
| `TOP_UP_GATEWAY`                          | `0x3FC2C71579D80790Aaa3fc7Be8B66ac39dC57374` | docs.lido.fi/deployed-contracts                                                                               |
| `CONSOLIDATION_BUS`                       | `0xd907CE33B4Be423823d1CFFe80BD147E8b8554C8` | docs.lido.fi/deployed-contracts                                                                               |
| `CONSOLIDATION_MIGRATOR`                  | `0x9Dc70b5A4f4F5E4AF9058C983D560564F031f1D7` | Consolidation Migrator (CMv1 → CMv2), docs.lido.fi/deployed-contracts                                         |
| `OLD_VALIDATOR_EXIT_DELAY_VERIFIER`       | `0xbDb567672c867DB533119C2dcD4FB9d8b44EC82f` | the LidoLocator entry replaced by the vote, docs.lido.fi/deployed-contracts                                   |
| `OLD_CONSOLIDATION_GATEWAY`               | `0x17be979344f2c2cC806229a532D92f8742C10462` | docs.lido.fi/deployed-contracts                                                                               |
| `ORACLE_REPORT_SANITY_CHECKER`            | `0x147f8d3cf3004FAf9Bf94E88B54b6C06De507be9` | docs.lido.fi/deployed-contracts                                                                               |
| `NEW_LIDO_LOCATOR_IMPLEMENTATION`         | `0x9bDF9DaDcB30F603a7AAbc9Da94B00E1274c69D1` | https://github.com/lidofinance/core/blob/da96e7561f759e29ef882371af438b3ec70cb4f4/deployed-mainnet.json#L642  |
| `NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION` | `0x8F35bE9658D4c1cfa3DcA3FE5A1A4531E82d2bb7` | https://github.com/lidofinance/core/blob/da96e7561f759e29ef882371af438b3ec70cb4f4/deployed-mainnet.json#L783  |
| `NEW_TOP_UP_GATEWAY_IMPLEMENTATION`       | `0xD306d1139ADd7f695C78472b9a6cefd9C09E6840` | https://github.com/lidofinance/core/blob/da96e7561f759e29ef882371af438b3ec70cb4f4/deployed-mainnet.json#L883  |
| `NEW_CONSOLIDATION_BUS_IMPLEMENTATION`    | `0xC614398F65F5e6cB6f2751DEf9070Fc3fda2227F` | https://github.com/lidofinance/core/blob/da96e7561f759e29ef882371af438b3ec70cb4f4/deployed-mainnet.json#L289  |
| `NEW_WITHDRAWAL_VAULT_IMPLEMENTATION`     | `0x0FdaA49fa1EE9718B37f0573BA37c90B0b2bEE2f` | https://github.com/lidofinance/core/blob/bae22e6adb0e0ed3d8b452dd535e51a8d363aa6c/deployed-mainnet.json#L1375 |
| `NEW_VALIDATOR_EXIT_DELAY_VERIFIER`       | `0xAd928b8753B35357907C092f21d27aCC0709045E` | https://github.com/lidofinance/core/blob/da96e7561f759e29ef882371af438b3ec70cb4f4/deployed-mainnet.json#L1176 |
| `NEW_CONSOLIDATION_GATEWAY`               | `0xD6f4F8877d5166f8E41213D9Bc4fA9de45e3c5ba` | https://github.com/lidofinance/core/blob/da96e7561f759e29ef882371af438b3ec70cb4f4/deployed-mainnet.json#L295  |

### CSM

| Constant           | Address                                      | Source                                                                                                                                          |
| ------------------ | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `CSM`              | `0xdA7dE2ECdDfccC6c3AF10108Db212ACBBf9EA83F` | docs.lido.fi/deployed-contracts                                                                                                                 |
| `CSM_FEE_ORACLE`   | `0x4D4074628678Bd302921c20573EEa1ed38DdF7FB` | docs.lido.fi/deployed-contracts                                                                                                                 |
| `CSM_COMMITTEE`    | `0xC52fC3081123073078698F1EAc2f1Dc7Bd71880f` | pauser of the old CSM Verifier and of the new CSM and CSM 0x02 Verifiers, docs.lido.fi/deployed-contracts                                       |
| `OLD_CSM_VERIFIER` | `0xfce7aB839e55de77730716D05b3553e45ab3A5Ba` | docs.lido.fi/deployed-contracts                                                                                                                 |
| `NEW_CSM_VERIFIER` | `0x8F54FaEEc3801c20Dc04ab8380E9dfd01f68c96F` | https://github.com/lidofinance/staking-modules/blob/cfbb5ee6c92bad9f23a85c4217e0f60d7c507bbe/artifacts/mainnet/csm/upgrade-v3-mainnet.json#L187 |

### CSM 0x02

| Constant               | Address                                      | Source                                                                                                                                         |
| ---------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `CSM0X02`              | `0x792Cd25e4aE3578375031FB55e048E163A804F7B` | docs.lido.fi/deployed-contracts                                                                                                                |
| `CSM0X02_FEE_ORACLE`   | `0x0fB5EC09Cc975d8E1aF43063e51882798814f311` | docs.lido.fi/deployed-contracts                                                                                                                |
| `OLD_CSM0X02_VERIFIER` | `0x69b4C32a43565e768794D41b4A265F86dE61b861` | docs.lido.fi/deployed-contracts                                                                                                                |
| `NEW_CSM0X02_VERIFIER` | `0x2C76710BF900286623e4FcA9eAE6cA585Bd4CF54` | https://github.com/lidofinance/staking-modules/blob/cfbb5ee6c92bad9f23a85c4217e0f60d7c507bbe/artifacts/mainnet/csm0x02/deploy-mainnet.json#L96 |

### Curated Module v2

| Constant             | Address                                      | Source                                                                                                                                          |
| -------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `CM_V2`              | `0xDa5F930cE326EB5205085D66c72A4E79d60cB8C1` | docs.lido.fi/deployed-contracts                                                                                                                 |
| `CM_V2_FEE_ORACLE`   | `0x8EeFCdbD984c30E472BcbF545783D051CB5114e5` | docs.lido.fi/deployed-contracts                                                                                                                 |
| `OLD_CM_V2_VERIFIER` | `0x8c9C8c8C91D6de09D256264B33E7C54794feb033` | docs.lido.fi/deployed-contracts                                                                                                                 |
| `CM_COMMITTEE`       | `0x2570e0b22AD904501dfB0d49575991ACB801dD91` | Curated Module committee, pauser of the old CM v2 Verifier, docs.lido.fi/deployed-contracts                                                     |
| `NEW_CM_V2_VERIFIER` | `0x3eBBbab64306dea773d430A2934edeb1B353b203` | https://github.com/lidofinance/staking-modules/blob/cfbb5ee6c92bad9f23a85c4217e0f60d7c507bbe/artifacts/mainnet/curated/deploy-mainnet.json#L624 |

### stVaults

| Constant                              | Address                                      | Source                                                                                                                                         |
| ------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `ACL`                                 | `0x9895F0F17cc1d1891b6f18ee0b483B6f221b37Bb` | Aragon ACL, docs.lido.fi/deployed-contracts                                                                                                    |
| `LIDO`                                | `0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84` | docs.lido.fi/deployed-contracts                                                                                                                |
| `VAULT_HUB`                           | `0x1d201BE093d847f6446530Efb0E8Fb426d176709` | docs.lido.fi/deployed-contracts                                                                                                                |
| `OPERATOR_GRID`                       | `0xC69685E89Cefc327b43B7234AC646451B27c544d` | docs.lido.fi/deployed-contracts                                                                                                                |
| `STVAULTS_COMMITTEE`                  | `0x18A1065c81b0Cc356F1b1C843ddd5E14e4AefffF` | stVaults Committee, docs.lido.fi/multisigs/committees                                                                                          |
| `VAULTS_ADAPTER`                      | `0x28F9Ac198C4E0FA6A9Ad2c2f97CB38F1A3120f27` | docs.lido.fi/deployed-contracts                                                                                                                |
| `SET_LIABILITY_SHARES_TARGET_FACTORY` | `0x647DeE7bF33e44829e6430F7A08F63b3319694f0` | https://github.com/lidofinance/easy-track/blob/d35feb72637b90760352dedb9382fdd540f4c5c9/et-vaults-factories-with-adapter-deployed-mainnet.json |

### Used by the fork test only

The addresses the fork test reads or impersonates; the vote does not call them.

| Constant                          | Address                                      | Source                                                                                                       |
| --------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `EMERGENCY_PROTECTED_TIMELOCK`    | `0xCE0425301C85c5Ea2A0873A2dEe44d78E02D2316` | docs.lido.fi/deployed-contracts                                                                              |
| `ADMIN_EXECUTOR`                  | `0x23E0B465633FF5178808F4A75186E2F2F9537021` | docs.lido.fi/deployed-contracts                                                                              |
| `RESEAL_MANAGER`                  | `0x7914b5a1539b97Bd0bbd155757F25FD79A522d24` | docs.lido.fi/deployed-contracts                                                                              |
| `ORACLE_DAEMON_CONFIG`            | `0xbf05A929c3D7885a6aeAd833a992dA6E5ac23b09` | docs.lido.fi/deployed-contracts                                                                              |
| `EASY_TRACK_EVM_SCRIPT_EXECUTOR`  | `0xFE5986E06210aC1eCC1aDCafc0cc7f8D63B3F977` | docs.lido.fi/deployed-contracts                                                                              |
| `RELAY_MAINTENANCE_COMMITTEE`     | `0x98be4a407Bff0c125e25fBE9Eb1165504349c37d` | docs.lido.fi/multisigs/committees                                                                            |
| `VAULT_FACTORY`                   | `0x02Ca7772FF14a9F6c1a08aF385aA96bb1b34175A` | docs.lido.fi/deployed-contracts                                                                              |
| `NOT_CONNECTED_VAULT`             | `0x000000000000000000000000000000000000dEaD` | an example value, not a vault                                                                                |
| `PQ_REQUEST_GATEWAY`              | `0x27e10d20847755C5e36f3f61bA49eb60614091E1` | https://github.com/lidofinance/core/blob/bae22e6adb0e0ed3d8b452dd535e51a8d363aa6c/deployed-mainnet.json#L812 |
| `CSM_PQ_REGISTRATION_ADAPTER`     | `0xa1694871bD8A3CbA418f49BB87E3036612d25790` | https://github.com/lidofinance/core/blob/bae22e6adb0e0ed3d8b452dd535e51a8d363aa6c/deployed-mainnet.json#L792 |
| `CSM0X02_PQ_REGISTRATION_ADAPTER` | `0x9487e67f33F72B153A8b0093D85C0B34b04d4804` | https://github.com/lidofinance/core/blob/bae22e6adb0e0ed3d8b452dd535e51a8d363aa6c/deployed-mainnet.json#L802 |
| `CM_V2_PQ_REGISTRATION_ADAPTER`   | `0xdDECFD30E40D44Eceb2F12049a0d9B724B541F0A` | https://github.com/lidofinance/core/blob/bae22e6adb0e0ed3d8b452dd535e51a8d363aa6c/deployed-mainnet.json#L782 |
| `CM_V2_PQ_CONSOLIDATION_ADAPTER`  | `0x9440c96AB3336E1eFff876E91a875065501C2F40` | https://github.com/lidofinance/core/blob/bae22e6adb0e0ed3d8b452dd535e51a8d363aa6c/deployed-mainnet.json#L773 |
| `EXAMPLE_PQ_REGISTRATION_REQUEST` | `0x000000000000000000000000000000000000dEaD` | an example value, not the EIP-8483 contract                                                                  |

## Values

| Constant                                                                       | Value                                                                                               | Source                                                                                                                                                                        |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MAINNET_GLOAS_SLOT` (test only)                                               | `16179200` (GLOAS_FORK_EPOCH 505600 \* 32)                                                          | https://github.com/eth-clients/mainnet/blob/3a84741ff96881da10c59bc120a3636a3a6a5ecc/metadata/config.yaml#L62                                                                 |
| `MAINNET_CAPELLA_SLOT` (test only)                                             | `6209536` (CAPELLA_FORK_EPOCH 194048 \* 32)                                                         | https://github.com/eth-clients/mainnet/blob/3a84741ff96881da10c59bc120a3636a3a6a5ecc/metadata/config.yaml#L50                                                                 |
| `MAINNET_ELECTRA_SLOT` (test only)                                             | `11649024` (ELECTRA_FORK_EPOCH 364032 \* 32)                                                        | https://github.com/eth-clients/mainnet/blob/3a84741ff96881da10c59bc120a3636a3a6a5ecc/metadata/config.yaml#L56                                                                 |
| `SLOTS_PER_HISTORICAL_ROOT` (test only)                                        | `8192`                                                                                              | https://github.com/ethereum/consensus-specs/blob/master/presets/mainnet/phase0.yaml#L42                                                                                       |
| `VEBO_MAX_VALIDATORS_PER_REPORT`                                               | `500` (previous `600`)                                                                              | `omnibuses/archive/hoodi/2026_12_11_hoodi_gloas`, https://github.com/lidofinance/lido-improvement-proposals/blob/b3d98d4142b5c2fa47dd3c1498ba348169a0e73f/LIPS/lip-43.md#L138 |
| `ACCOUNTING_ORACLE_CONSENSUS_VERSION`                                          | `7` (previous `6`)                                                                                  | `omnibuses/archive/hoodi/2026_12_11_hoodi_gloas`                                                                                                                              |
| `VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION`                                 | `6` (previous `5`)                                                                                  | `omnibuses/archive/hoodi/2026_12_11_hoodi_gloas`                                                                                                                              |
| `FEE_ORACLE_CONSENSUS_VERSION`, CSM, CSM 0x02 and Curated Module v2 FeeOracles | `5` (previous `4`)                                                                                  | `omnibuses/archive/hoodi/2026_12_11_hoodi_gloas`                                                                                                                              |
| `WITHDRAWAL_VAULT_VERSION` (test only)                                         | `4` (previous `3`)                                                                                  | https://github.com/lidofinance/lido-improvement-proposals/blob/d09399521d57f4418d1186fba07f520a4402a8b5/LIPS/lip-46.md#L318                                                   |
| `PQ_DATA_LENGTH`, `PQ_SIGNATURE_LENGTH` (test only)                            | `80`, `2264` bytes                                                                                  | WithdrawalVaultEIP7685 of lidofinance/core#2078, from EIP-8483                                                                                                                |
| `TIME_WINDOW_FROM`, `TIME_WINDOW_TO`                                           | `14 * 3600`, `23 * 3600` seconds of the UTC day                                                     | chosen for mainnet; the Hoodi vote has 06:00-23:00 UTC                                                                                                                        |
| `EXECUTION_DEADLINE`                                                           | `1800399600` (2027-01-19 23:00:00 UTC), exclusive                                                   | chosen for mainnet: the end of the last execution window before the current CSM and CSM 0x02 pauses expire                                                                    |
| `SECOND_OPINION_ORACLE`                                                        | zero address                                                                                        | `omnibuses/archive/hoodi/2026_12_11_hoodi_gloas`                                                                                                                              |
| `CONSOLIDATION_MAX_REQUESTS_LIMIT`                                             | `2900` (unchanged)                                                                                  | the maximum of the current ConsolidationGateway                                                                                                                               |
| `CONSOLIDATION_REQUESTS_PER_FRAME`, `CONSOLIDATION_FRAME_DURATION_IN_SEC`      | `2` (previous `1`), `30` seconds (unchanged)                                                        | https://research.lido.fi/t/lido-core-staking-pqai-plan/12348/10: from 2,880 to 5,760 requests a day                                                                           |
| `PAUSE_INFINITELY`                                                             | `type(uint256).max`                                                                                 | the constant of the same name in CSModule; https://research.lido.fi/t/lido-core-staking-pqai-plan/12348                                                                       |
| `CSM0X02_TOP_UP_QUEUE_LIMIT`                                                   | `255` (previous `32`)                                                                               | https://research.lido.fi/t/lido-core-staking-pqai-plan/12348                                                                                                                  |
| `REDEMPTION_MASTER_ROLE`, `VAULT_MASTER_ROLE`                                  | `keccak256("vaults.VaultHub.RedemptionMasterRole")`, `keccak256("vaults.VaultHub.VaultMasterRole")` | the getters of `VAULT_HUB`                                                                                                                                                    |
| `REGISTRY_ROLE`                                                                | `keccak256("vaults.OperatorsGrid.Registry")`                                                        | the getter of `OPERATOR_GRID`                                                                                                                                                 |
| `PREDEPOSIT_GUARANTEE_PAUSE_ROLE`                                              | `keccak256("PausableUntilWithRoles.PauseRole")`                                                     | the `PAUSE_ROLE` getter of `PREDEPOSIT_GUARANTEE`                                                                                                                             |
| `MAX_EXTERNAL_RATIO_BP`                                                        | `0` (previous `3000`)                                                                               | https://research.lido.fi/t/wind-down-stvaults/12360: no new stETH minting by vaults                                                                                           |
| `DEFAULT_TIER_SHARE_LIMIT`                                                     | `type(uint96).max` = `79228162514264337593543950335`                                                | https://research.lido.fi/t/wind-down-stvaults/12360: blocks new vault connections                                                                                             |

`alterTiers` (item 1.3.7) overwrites all parameters of tier 0 (`DEFAULT_TIER_ID`). The five values after the share limit repeat the current ones, read from `tier(0)` of `OPERATOR_GRID` at mainnet block 26742136: reserve ratio `5000`, forced rebalance threshold `4975`, infra fee `100`, liquidity fee `650`, reservation fee `0` basis points. Read them again before the vote is created and update item 1.3.7 if any of them changed; the fork test fails on a difference.

`setOracleReportLimits` receives this `LimitsList`, in the ABI order. The unchanged fields are the current mainnet values, read from `getOracleReportLimits()` of `ORACLE_REPORT_SANITY_CHECKER` at mainnet block 26677742; the three changed ones are marked and are the values of LIP-43 (https://github.com/lidofinance/lido-improvement-proposals/blob/b3d98d4142b5c2fa47dd3c1498ba348169a0e73f/LIPS/lip-43.md#L345-L347):

| Field                                   | Value               |
| --------------------------------------- | ------------------- |
| `exitedEthAmountPerDayLimit`            | `411_975` (changed) |
| `appearedEthAmountPerDayLimit`          | `57_600`            |
| `annualBalanceIncreaseBPLimit`          | `1_000`             |
| `simulatedShareRateDeviationBPLimit`    | `50`                |
| `maxBalanceExitRequestedPerReportInEth` | `11_520` (changed)  |
| `maxEffectiveBalanceWeightWCType01`     | `32`                |
| `maxEffectiveBalanceWeightWCType02`     | `2_048`             |
| `maxItemsPerExtraDataTransaction`       | `8`                 |
| `maxNodeOperatorsPerExtraDataItem`      | `24`                |
| `requestTimestampMargin`                | `7_680`             |
| `maxPositiveTokenRebase`                | `750_000`           |
| `maxCLBalanceDecreaseBP`                | `360`               |
| `clBalanceOraclesErrorUpperBPLimit`     | `50`                |
| `consolidationEthAmountPerDayLimit`     | `205_875` (changed) |
| `exitedValidatorEthAmountLimit`         | `32`                |
| `externalPendingBalanceCapEth`          | `300`               |

Execute only while CSM and CSM 0x02 are paused: items 1.2.6 and 1.2.12 revert on a module that is not paused, and the whole proposal with them. The current pause of both modules ends at 2027-01-20 12:16:11 UTC, so the last execution window is 2027-01-19, 14:00-23:00 UTC. Item 1.5 makes this deadline final: a proposal that is not executed by then always reverts, even if the modules are paused again later, and its changes need a new vote.

Execute only while PredepositGuarantee is not paused: item 1.3.10 reverts on a paused contract, and the whole proposal with it.

Execute only when no oracle has a report in progress: for AccountingOracle, ValidatorsExitBusOracle and the three FeeOracles, the report of the latest reference slot is processed, including all AccountingOracle extra-data chunks. The daily window only checks time. Reference slots that fall inside or right before the window: ValidatorsExitBusOracle at 16:48:11 and 21:36:11 UTC every day, the CSM FeeOracle at 13:36:11 UTC on 2027-01-18, and the Curated Module v2 FeeOracle at 13:29:47 UTC on 2027-01-25.

## Interfaces and ABIs

This vote adds `IConsolidationGatewayGloas`, generated from the ABI already in `abi/ConsolidationGatewayGloas.abi.ts`, and the event helpers for `ConsolidationRequestsLimitSet` and for `Paused`, `Resumed` and `TopUpQueueLimitSet` of CSM. It also adds `IWithdrawalVault` and updates `abi/WithdrawalVault.abi.ts`. The last two come from the WithdrawalVault implementation of lidofinance/core#2078 (commit `c46001b9683ae1148ceac1a7ac4f7d7db8f3212f`), whose artifact was saved as `interfaces/WithdrawalVault.json`:

```bash
npm run abi:sync -- WithdrawalVault --from-file interfaces/WithdrawalVault.json
```

The rest is already in the repository.

- `IWithdrawalsManagerProxy` (item 1.1.5, `proxy_upgradeTo(address,bytes)`) and `abi/WithdrawalsManagerProxy.abi.ts`; `IWithdrawalVault` (item 1.1.5, `finalizeUpgrade_v4()`); `IConsolidationGatewayGloas` (item 1.2.3, `setConsolidationRequestLimit(uint256,uint256,uint256)`); `ICSModule` (items 1.2.6 and 1.2.12, `resume()`, items 1.2.9 and 1.2.15, `pauseFor(uint256)`, and item 1.2.18, `setTopUpQueueLimit(uint256)`) and `abi/CSModule.abi.ts`.
- `ILido` (item 1.3.3, `setMaxExternalRatioBP(uint256)`) and `IOperatorGrid` (item 1.3.7, `alterTiers`); `IPredepositGuarantee` (item 1.3.10, `pauseFor(uint256)`); `IVaultsAdapter` (item 5, `setLiabilitySharesTarget(address,uint256)`). The vote adds the `MaxExternalRatioBPSet` and `TierUpdated` event helpers.
- Reads of the fork test: `AccessControlEnumerable`, `IPausable`, `ConsolidationGateway`, `ConsolidationGatewayGloas`, `ConsolidationBus`, `WithdrawalVault`. The getters of the redeployed and replaced contracts that the fork test reads (`GLOAS_SLOT`, `WITHDRAWAL_CREDENTIALS` and the constructor values it compares between old and new) are declared in the test itself, as are the methods of the PQ adapters, of the staking modules and of ConsolidationMigrator that it calls.
- Event ABI of the base oracle event helper (`src/omnibuses/expected-events/base-oracle.ts`): `BaseOracle`.
- Reads of the acceptance suites: `TopUpGatewayGloas`, `ConsolidationGatewayGloas`.
