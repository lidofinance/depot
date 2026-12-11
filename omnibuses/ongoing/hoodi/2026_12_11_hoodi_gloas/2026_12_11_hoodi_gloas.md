# Omnibus "2026-12-11 Hoodi Gloas"

## Omnibus Description

Hoodi vote for the on-chain part of LIP-43 (Glamsterdam/Gloas compatibility). Calls and values follow `scripts/vote_2026_12_16_hoodi_gloas.py` of [lidofinance/scripts](https://github.com/lidofinance/scripts) (branch `feat/gloas-hoodi`, commit `cab99c93`). The order differs from the script in the replacement blocks (items 1.6-1.7 and 1.9-1.28): the old contract is revoked and unregistered first, then the new one is granted and registered. The pauser of items 1.16 and 1.22 differs too: the new CSM and CSM 0x02 Verifiers are registered on CircuitBreaker with `CSM_COMMITTEE_SAFE` instead of the script's `CSM_COMMITTEE_MS` EOA.

<!-- OMNIBUS_DESCRIPTION -->

1. Submit the Gloas upgrade to Dual Governance

   1.1. Upgrade LidoLocator implementation
   1.2. Upgrade PredepositGuarantee implementation
   1.3. Upgrade TopUpGateway implementation
   1.4. Upgrade ConsolidationBus implementation
   1.5. Upgrade WithdrawalVault implementation
   1.6. Revoke REPORT_VALIDATOR_EXITING_STATUS_ROLE on StakingRouter from the old ValidatorExitDelayVerifier
   1.7. Grant REPORT_VALIDATOR_EXITING_STATUS_ROLE on StakingRouter to the new ValidatorExitDelayVerifier
   1.8. Set the max top-up per block on StakingRouter to 20000 ETH
   1.9. Unregister the old ConsolidationGateway from CircuitBreaker
   1.10. Register the new ConsolidationGateway on CircuitBreaker
   1.11. Revoke VERIFIER_ROLE on CSM from the old CSM Verifier
   1.12. Revoke REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on CSM from the old CSM Verifier
   1.13. Unregister the old CSM Verifier from CircuitBreaker
   1.14. Grant VERIFIER_ROLE on CSM to the new CSM Verifier
   1.15. Grant REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on CSM to the new CSM Verifier
   1.16. Register the new CSM Verifier on CircuitBreaker
   1.17. Revoke VERIFIER_ROLE on CSM 0x02 from the old CSM 0x02 Verifier
   1.18. Revoke REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on CSM 0x02 from the old CSM 0x02 Verifier
   1.19. Unregister the old CSM 0x02 Verifier from CircuitBreaker
   1.20. Grant VERIFIER_ROLE on CSM 0x02 to the new CSM 0x02 Verifier
   1.21. Grant REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on CSM 0x02 to the new CSM 0x02 Verifier
   1.22. Register the new CSM 0x02 Verifier on CircuitBreaker
   1.23. Revoke VERIFIER_ROLE on Curated Module v2 from the old Curated Module v2 Verifier
   1.24. Revoke REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on Curated Module v2 from the old Curated Module v2 Verifier
   1.25. Unregister the old Curated Module v2 Verifier from CircuitBreaker
   1.26. Grant VERIFIER_ROLE on Curated Module v2 to the new Curated Module v2 Verifier
   1.27. Grant REPORT_REGULAR_WITHDRAWN_VALIDATORS_ROLE on Curated Module v2 to the new Curated Module v2 Verifier
   1.28. Register the new Curated Module v2 Verifier on CircuitBreaker
   1.29. Grant EXIT_REQUEST_LIMIT_MANAGER_ROLE on ValidatorsExitBusOracle to Aragon Agent
   1.30. Set the max validators per report on ValidatorsExitBusOracle to 500
   1.31. Revoke EXIT_REQUEST_LIMIT_MANAGER_ROLE on ValidatorsExitBusOracle from Aragon Agent
   1.32. Grant ALL_LIMITS_MANAGER_ROLE on OracleReportSanityChecker to Aragon Agent
   1.33. Update OracleReportSanityChecker limits: exited 411975, consolidation 205875, max exit requested 11520
   1.34. Revoke ALL_LIMITS_MANAGER_ROLE on OracleReportSanityChecker from Aragon Agent
   1.35. Grant MANAGE_CONSENSUS_VERSION_ROLE on AccountingOracle to Aragon Agent
   1.36. Set the AccountingOracle consensus version to 7
   1.37. Revoke MANAGE_CONSENSUS_VERSION_ROLE on AccountingOracle from Aragon Agent
   1.38. Grant MANAGE_CONSENSUS_VERSION_ROLE on ValidatorsExitBusOracle to Aragon Agent
   1.39. Set the ValidatorsExitBusOracle consensus version to 6
   1.40. Revoke MANAGE_CONSENSUS_VERSION_ROLE on ValidatorsExitBusOracle from Aragon Agent
   1.41. Grant MANAGE_CONSENSUS_VERSION_ROLE on CSM FeeOracle to Aragon Agent
   1.42. Set the CSM FeeOracle consensus version to 5
   1.43. Revoke MANAGE_CONSENSUS_VERSION_ROLE on CSM FeeOracle from Aragon Agent
   1.44. Grant MANAGE_CONSENSUS_VERSION_ROLE on CSM 0x02 FeeOracle to Aragon Agent
   1.45. Set the CSM 0x02 FeeOracle consensus version to 5
   1.46. Revoke MANAGE_CONSENSUS_VERSION_ROLE on CSM 0x02 FeeOracle from Aragon Agent
   1.47. Grant MANAGE_CONSENSUS_VERSION_ROLE on Curated Module v2 FeeOracle to Aragon Agent
   1.48. Set the Curated Module v2 FeeOracle consensus version to 5
   1.49. Revoke MANAGE_CONSENSUS_VERSION_ROLE on Curated Module v2 FeeOracle from Aragon Agent
   1.50. Set time window constraint (14:00 - 23:00 UTC) for Dual Governance Proposal execution

<!-- OMNIBUS_DESCRIPTION -->

Items 1.1-1.49 are the 49 calls of one Aragon Agent forward, in this order. Item 1.50 is a separate call of the same proposal, made directly by the Dual Governance executor.

## Dual Governance Proposal Descriptions

<!-- DG_PROPOSAL_DESCRIPTIONS -->

### Item 1

```text
Upgrade the protocol on Hoodi for the Gloas hard fork (LIP-43): fork-aware verifiers, oracle consensus versions and sanity limits
```

<!-- DG_PROPOSAL_DESCRIPTIONS -->

## Addresses

Every address is a named constant in `Omnibus_2026_12_11_hoodi_gloas.sol` and again in `2026_12_11_hoodi_gloas.ts`. The sources are the ones the `scripts` source gives. An address the script takes from `utils.config` has no link there: its source is `configs/config_hoodi.py` of the same `scripts` commit.

### Governance and infrastructure

| Constant                     | Address                                      | Source                                                           |
| ---------------------------- | -------------------------------------------- | ---------------------------------------------------------------- |
| `VOTING`                     | `0x49B3512c44891bef83F8967d075121Bd1b07a01B` | `scripts` `configs/config_hoodi.py` `VOTING`                     |
| `DUAL_GOVERNANCE`            | `0x9CAaCCc62c66d817CC59c44780D1b722359795bF` | `scripts` `configs/config_hoodi.py` `DUAL_GOVERNANCE`            |
| `AGENT`                      | `0x0534aA41907c9631fae990960bCC72d75fA7cfeD` | `scripts` `configs/config_hoodi.py` `AGENT`                      |
| `TIME_CONSTRAINTS`           | `0xB26Fd3b50280AbC55c572EE73071778A51088408` | `scripts` `configs/config_hoodi.py` `TIME_CONSTRAINTS`           |
| `LIDO_LOCATOR`               | `0xe2EF9536DAAAEBFf5b1c130957AB3E80056b06D8` | `scripts` `configs/config_hoodi.py` `LIDO_LOCATOR`               |
| `STAKING_ROUTER`             | `0xCc820558B39ee15C7C45B59390B503b83fb499A8` | `scripts` `configs/config_hoodi.py` `STAKING_ROUTER`             |
| `WITHDRAWAL_VAULT`           | `0x4473dCDDbf77679A643BdB654dbd86D67F8d32f2` | `scripts` `configs/config_hoodi.py` `WITHDRAWAL_VAULT`           |
| `ACCOUNTING_ORACLE`          | `0xcb883B1bD0a41512b42D2dB267F2A2cd919FB216` | `scripts` `configs/config_hoodi.py` `ACCOUNTING_ORACLE`          |
| `VALIDATORS_EXIT_BUS_ORACLE` | `0x8664d394C2B3278F26A1B44B967aEf99707eeAB2` | `scripts` `configs/config_hoodi.py` `VALIDATORS_EXIT_BUS_ORACLE` |

### Core contracts

| Constant                                  | Address                                      | Source                                                                                                                                                                             |
| ----------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CIRCUIT_BREAKER`                         | `0x44a5789dFeDa59cD176Ab5709ec2F4829dE4d555` | https://github.com/lidofinance/core/blob/ab9a169759f28ffad0f618c7714e3bd24fa89782/deployed-hoodi.json#L345                                                                         |
| `CIRCUIT_BREAKER_COMMITTEE`               | `0x83BCE68B4e8b7071b2a664a26e6D3Bc17eEe3102` | pauser of the old ConsolidationGateway, the gateSeal sealing committee, https://github.com/lidofinance/core/blob/ab9a169759f28ffad0f618c7714e3bd24fa89782/deployed-hoodi.json#L650 |
| `PREDEPOSIT_GUARANTEE`                    | `0xa5F55f3402beA2B14AE15Dae1b6811457D43581d` | https://github.com/lidofinance/core/blob/ab9a169759f28ffad0f618c7714e3bd24fa89782/deployed-hoodi.json#L899                                                                         |
| `TOP_UP_GATEWAY`                          | `0x10DBEb3367876826d00D21718D1d893e0fbD2956` | https://github.com/lidofinance/core/blob/ab9a169759f28ffad0f618c7714e3bd24fa89782/deployed-hoodi.json#L1010                                                                        |
| `CONSOLIDATION_BUS`                       | `0xe09fBcE63826468867eE66Eda491E444829E022A` | https://github.com/lidofinance/core/blob/ab9a169759f28ffad0f618c7714e3bd24fa89782/deployed-hoodi.json#L359                                                                         |
| `OLD_VALIDATOR_EXIT_DELAY_VERIFIER`       | `0xa5F5A9360275390fF9728262a29384399f38d2f0` | the LidoLocator entry replaced by the vote, https://github.com/lidofinance/core/blob/ab9a169759f28ffad0f618c7714e3bd24fa89782/deployed-hoodi.json#L1325                            |
| `OLD_CONSOLIDATION_GATEWAY`               | `0xC9991Bb865d025364BCbBd99f36e85889Fb68e69` | https://github.com/lidofinance/core/blob/ab9a169759f28ffad0f618c7714e3bd24fa89782/deployed-hoodi.json#L374                                                                         |
| `ORACLE_REPORT_SANITY_CHECKER`            | `0xD0261b0032A00a7449ee7fbE14d3f98702996441` | https://github.com/lidofinance/core/blob/ab9a169759f28ffad0f618c7714e3bd24fa89782/deployed-hoodi.json#L866                                                                         |
| `NEW_LIDO_LOCATOR_IMPLEMENTATION`         | `0x021C0627951A5274ec1DaC3452021dF7DA6671d8` | https://github.com/lidofinance/core/blob/d311e7fff4d928948be2aac520b4f1d822b5100f/deployed-hoodi.json#L774                                                                         |
| `NEW_PREDEPOSIT_GUARANTEE_IMPLEMENTATION` | `0x3b5B1FdD4CC03988A31CCD7c3030D305Bd929466` | https://github.com/lidofinance/core/blob/d311e7fff4d928948be2aac520b4f1d822b5100f/deployed-hoodi.json#L927                                                                         |
| `NEW_TOP_UP_GATEWAY_IMPLEMENTATION`       | `0xABa0cd4f6C83B7EE40D8e4Fd1C078C7292cF42bD` | https://github.com/lidofinance/core/blob/d311e7fff4d928948be2aac520b4f1d822b5100f/deployed-hoodi.json#L1033                                                                        |
| `NEW_CONSOLIDATION_BUS_IMPLEMENTATION`    | `0xb88fA57065c6e5896C5D75c90E0E937d7e4B9D44` | https://github.com/lidofinance/core/blob/d311e7fff4d928948be2aac520b4f1d822b5100f/deployed-hoodi.json#L368                                                                         |
| `NEW_WITHDRAWAL_VAULT_IMPLEMENTATION`     | `0x21D8A358B400D4b3C92522FE61c576D4905a5146` | https://github.com/lidofinance/core/blob/d311e7fff4d928948be2aac520b4f1d822b5100f/deployed-hoodi.json#L1424                                                                        |
| `NEW_VALIDATOR_EXIT_DELAY_VERIFIER`       | `0x9e8F37faDf77191b77EFc3358e694DAF455EBC4C` | https://github.com/lidofinance/core/blob/d311e7fff4d928948be2aac520b4f1d822b5100f/deployed-hoodi.json#L1333                                                                        |
| `NEW_CONSOLIDATION_GATEWAY`               | `0x5e0177993d9C11bA62771711e676289d0E9c9E82` | https://github.com/lidofinance/core/blob/d311e7fff4d928948be2aac520b4f1d822b5100f/deployed-hoodi.json#L374                                                                         |

### CSM

| Constant             | Address                                      | Source                                                                                                                                      |
| -------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `CSM`                | `0x79CEf36D84743222f37765204Bec41E92a93E59d` | `scripts` `configs/config_hoodi.py` `CSM_ADDRESS`                                                                                           |
| `CSM_FEE_ORACLE`     | `0xe7314f561B2e72f9543F1004e741bab6Fc51028B` | `scripts` `configs/config_hoodi.py` `CS_FEE_ORACLE_ADDRESS`                                                                                 |
| `CSM_COMMITTEE`      | `0x4AF43Ee34a6fcD1fEcA1e1F832124C763561dA53` | `scripts` `configs/config_hoodi.py` `CSM_COMMITTEE_MS`                                                                                      |
| `CSM_COMMITTEE_SAFE` | `0x39eA5eB5671E8629654659cf5fac094C91CEa8c1` | Safe 1.5.0 of the staking modules dev team on Hoodi, pauser of the new CSM and CSM 0x02 Verifiers, no artifact link                         |
| `OLD_CSM_VERIFIER`   | `0xC96406b0eADdAC5708aFCa04DcCA67BAdC9642Fd` | https://github.com/lidofinance/staking-modules/blob/1289e46b41e6b591e0c34fad59cefa38a7c0da54/artifacts/hoodi/csm/upgrade-v3-hoodi.json#L27  |
| `NEW_CSM_VERIFIER`   | `0xb1b29141d3D9e30F06980ed594Af06C4D9382A52` | https://github.com/lidofinance/staking-modules/blob/08203c1ae059ea2a35617e839c40e06126f242d4/artifacts/hoodi/csm/upgrade-v3-hoodi.json#L191 |

### CSM 0x02

| Constant               | Address                                      | Source                                                                                                                                     |
| ---------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `CSM0X02`              | `0xbb7dd81FAC80f3Effa10eA8b973c15AE65a4CAf9` | https://github.com/lidofinance/staking-modules/blob/1289e46b41e6b591e0c34fad59cefa38a7c0da54/artifacts/hoodi/csm0x02/deploy-hoodi.json#L4  |
| `CSM0X02_FEE_ORACLE`   | `0x9B8bBA11bbE1a351CC8dD1CFCa6719FF7274A208` | https://github.com/lidofinance/staking-modules/blob/1289e46b41e6b591e0c34fad59cefa38a7c0da54/artifacts/hoodi/csm0x02/deploy-hoodi.json#L14 |
| `OLD_CSM0X02_VERIFIER` | `0xFdE0FD9aDa4E898D3b34Dd4EA3433b75f0B6dd30` | https://github.com/lidofinance/staking-modules/blob/1289e46b41e6b591e0c34fad59cefa38a7c0da54/artifacts/hoodi/csm0x02/deploy-hoodi.json#L23 |
| `NEW_CSM0X02_VERIFIER` | `0x589A1ac61633963B9Dd657A5aA9dcada4C9c22b0` | https://github.com/lidofinance/staking-modules/blob/08203c1ae059ea2a35617e839c40e06126f242d4/artifacts/hoodi/csm0x02/deploy-hoodi.json#L98 |

### Curated Module v2

| Constant             | Address                                      | Source                                                                                                                                                                                       |
| -------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CM_V2`              | `0x87EB69Ae51317405FD285efD2326a4a11f6173b9` | https://github.com/lidofinance/staking-modules/blob/1289e46b41e6b591e0c34fad59cefa38a7c0da54/artifacts/hoodi/curated/deploy-hoodi.json#L18                                                   |
| `CM_V2_FEE_ORACLE`   | `0x5D2F27000C80f6f7A03015Fd49dB7FEba3fBfa83` | https://github.com/lidofinance/staking-modules/blob/1289e46b41e6b591e0c34fad59cefa38a7c0da54/artifacts/hoodi/curated/deploy-hoodi.json#L25                                                   |
| `OLD_CM_V2_VERIFIER` | `0xd82f10880590dc6C67D1e84098357DBbc88058EA` | https://github.com/lidofinance/staking-modules/blob/12bbf9a75ee1f6e0dcc12e1ad73c02594c433aaa/artifacts/hoodi/curated/deploy-hoodi.json#L635                                                  |
| `CM_COMMITTEE`       | `0x84DffcfB232594975C608DE92544Ff239a24c9E9` | Curated Module committee, pauser of the old CM v2 Verifier, https://github.com/lidofinance/core/blob/ab9a169759f28ffad0f618c7714e3bd24fa89782/scripts/upgrade/upgrade-params-hoodi.toml#L146 |
| `NEW_CM_V2_VERIFIER` | `0x0D350E8223604896581F58f1d51927911C9818F3` | https://github.com/lidofinance/staking-modules/blob/08203c1ae059ea2a35617e839c40e06126f242d4/artifacts/hoodi/curated/deploy-hoodi.json#L627                                                  |

### Used by the fork test only

The addresses of the `scripts` test `tests/test_2026_12_16_hoodi_gloas.py`, which the vote does not call.

| Constant                       | Address                                      | Source                                                                                                                                                                                                                            |
| ------------------------------ | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EMERGENCY_PROTECTED_TIMELOCK` | `0x0A5E22782C0Bd4AddF10D771f0bF0406B038282d` | `scripts` test `EMERGENCY_PROTECTED_TIMELOCK`, no link given                                                                                                                                                                      |
| `ADMIN_EXECUTOR`               | `0x0eCc17597D292271836691358B22340b78F3035B` | `scripts` test `DUAL_GOVERNANCE_ADMIN_EXECUTOR`, no link given                                                                                                                                                                    |
| `RESEAL_MANAGER`               | `0x05172CbCDb7307228F781436b327679e4DAE166B` | `scripts` test `RESEAL_MANAGER`, no link given                                                                                                                                                                                    |
| `ORACLE_DAEMON_CONFIG`         | `0x2a833402e3F46fFC1ecAb3598c599147a78731a9` | `scripts` test `ORACLE_DAEMON_CONFIG`, also `configs/config_hoodi.py` `ORACLE_DAEMON_CONFIG`                                                                                                                                      |
| `VERIFIER_SECOND_ADMIN`        | `0x4AF43Ee34a6fcD1fEcA1e1F832124C763561dA53` | second DEFAULT_ADMIN_ROLE holder of the new module Verifiers on Hoodi (dev team EOA), https://github.com/lidofinance/staking-modules/blob/b25d92df4625db8d6bd96f49d837d940ff505ec0/artifacts/hoodi/csm/upgrade-v3-hoodi.json#L172 |

## Values

| Constant                                                                       | Value                                           | Source                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------ | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MAX_TOP_UP_PER_BLOCK_GWEI`                                                    | `20_000 * 10**9` gwei (20000 ETH)               | `scripts` vote script                                                                                                                                                                                                                        |
| `OLD_MAX_TOP_UP_PER_BLOCK_GWEI`, before the vote (test only)                   | `3_200 * 10**9` gwei                            | https://github.com/lidofinance/core/blob/f4c5782c5b0930c59c6e2d99c92fdb24c1f9eefa/scripts/upgrade/upgrade-params-hoodi.toml#L104                                                                                                             |
| `HOODI_GLOAS_SLOT` (test only)                                                 | `4595712` (GLOAS_FORK_EPOCH 143616 \* 32)       | https://github.com/eth-clients/hoodi/blob/615af5e5c734f1515f1ee1b9f935220bb2601b50/metadata/config.yaml#L49, https://github.com/lidofinance/core/blob/d311e7fff4d928948be2aac520b4f1d822b5100f/scripts/upgrade/upgrade-params-hoodi.toml#L60 |
| `HOODI_CAPELLA_SLOT` (test only)                                               | `0` (CAPELLA_FORK_EPOCH 0)                      | https://github.com/eth-clients/hoodi/blob/615af5e5c734f1515f1ee1b9f935220bb2601b50/metadata/config.yaml#L33                                                                                                                                  |
| `SLOTS_PER_HISTORICAL_ROOT` (test only)                                        | `8192`                                          | https://github.com/ethereum/consensus-specs/blob/master/presets/mainnet/phase0.yaml#L42                                                                                                                                                      |
| `VEBO_MAX_VALIDATORS_PER_REPORT`                                               | `500`                                           | `scripts` vote script                                                                                                                                                                                                                        |
| `ACCOUNTING_ORACLE_CONSENSUS_VERSION`                                          | `7` (previous `6`)                              | `scripts` vote script                                                                                                                                                                                                                        |
| `VALIDATORS_EXIT_BUS_ORACLE_CONSENSUS_VERSION`                                 | `6` (previous `5`)                              | `scripts` vote script                                                                                                                                                                                                                        |
| `FEE_ORACLE_CONSENSUS_VERSION`, CSM, CSM 0x02 and Curated Module v2 FeeOracles | `5` (previous `4`)                              | `scripts` vote script                                                                                                                                                                                                                        |
| `TIME_WINDOW_FROM`, `TIME_WINDOW_TO`                                           | `14 * 3600`, `23 * 3600` seconds of the UTC day | `scripts` vote script                                                                                                                                                                                                                        |
| `SECOND_OPINION_ORACLE`                                                        | zero address                                    | `scripts` vote script                                                                                                                                                                                                                        |

`setOracleReportLimits` receives this `LimitsList`, in the ABI order. The unchanged fields are the current Hoodi values, the three changed ones are marked:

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
| `requestTimestampMargin`                | `128`               |
| `maxPositiveTokenRebase`                | `750_000`           |
| `maxCLBalanceDecreaseBP`                | `360`               |
| `clBalanceOraclesErrorUpperBPLimit`     | `50`                |
| `consolidationEthAmountPerDayLimit`     | `205_875` (changed) |
| `exitedValidatorEthAmountLimit`         | `32`                |
| `externalPendingBalanceCapEth`          | `300`               |

Execute the DG proposal only after the current AccountingOracle report is fully processed, including all extra-data chunks, and before the next reference slot. The daily window of item 1.50 only checks time; report completion must be checked before enactment.

## Interfaces and ABIs

All ABI inputs are local JSON files of the `scripts` repository (`interfaces/<Name>.json`, branch `feat/gloas-hoodi`, commit `cab99c93`). Copy or link the `interfaces` directory of that scripts commit into the repository root first. Run from the repository root; `DOTENV_CONFIG_PATH=/dev/null` keeps `.env` unloaded:

```bash
DOTENV_CONFIG_PATH=/dev/null npm run abi:sync -- WithdrawalsManagerProxy --from-file interfaces/WithdrawalsManagerProxy.json
DOTENV_CONFIG_PATH=/dev/null npm run abi:sync -- <Name> --from-file interfaces/<Name>.json --skip-sol
```

- `IWithdrawalsManagerProxy` (item 1.5, `proxy_upgradeTo(address,bytes)`) and `abi/WithdrawalsManagerProxy.abi.ts`: first command, `WithdrawalsManagerProxy.json` (sha256 `9977359f7addc3dfc1573e941e1be35e7c074f6864b76b19d8700363550a28ec`).
- Reads of the fork test, TypeScript ABI only (second command): `AccessControlEnumerable`, `IPausable`, `ConsolidationGateway`, `ConsolidationGatewayGloas`, `ConsolidationBus`, `WithdrawalVault`. The four getters of the redeployed contracts that the fork test reads (`GLOAS_SLOT`, `CAPELLA_SLOT`, `SLOTS_PER_HISTORICAL_ROOT`, `WITHDRAWAL_CREDENTIALS`) are declared in the test itself, with the signatures of `interfaces/ValidatorExitVerifierGloas.json` and `interfaces/VerifierGloas.json`.
- Event ABI of the base oracle event helper (`src/omnibuses/expected-events/base-oracle.ts`), TypeScript ABI only (second command): `BaseOracle`.
- Reads of the Hoodi acceptance suites, TypeScript ABI only (second command): `TopUpGatewayGloas`, `ConsolidationGatewayGloas`.
