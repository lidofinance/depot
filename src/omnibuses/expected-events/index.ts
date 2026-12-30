import accessControl from "./access-control";
import agent from "./agent";
import allowedRecipients from "./allowed-recipients";
import baseOracle from "./base-oracle";
import circuitBreaker from "./circuit-breaker";
import consolidationGateway from "./consolidation-gateway";
import csModule from "./cs-module";
import dualGovernance from "./dual-governance";
import easyTrack from "./easy-track";
import finance from "./finance";
import hashConsensus from "./hash-consensus";
import kernel from "./kernel";
import mevBoostRelayAllowedList from "./mev-boost-relay-allowed-list";
import nodeOperators from "./node-operators";
import oracleReportSanityChecker from "./oracle-report-sanity-checker";
import proxy from "./proxy";
import stakingRouter from "./staking-router";
import timeConstraints from "./time-constraints";
import validatorsExitBusOracle from "./validators-exit-bus-oracle";

/** Domain events of common vote actions, for `VoteEvents.item(title, [...])`. */
export const expectedEvents = {
  accessControl,
  /** Agent forwards executed through AdminExecutor in a Dual Governance proposal. */
  agent,
  allowedRecipients,
  baseOracle,
  circuitBreaker,
  consolidationGateway,
  csModule,
  dualGovernance,
  easyTrack,
  finance,
  hashConsensus,
  kernel,
  mevBoostRelayAllowedList,
  nodeOperators,
  oracleReportSanityChecker,
  proxy,
  stakingRouter,
  timeConstraints,
  validatorsExitBusOracle,
};
