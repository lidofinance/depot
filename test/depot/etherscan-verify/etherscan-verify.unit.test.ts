import { assert } from "chai";
import sinon from "sinon";

import { etherscanVerifyDeps, VerificationInput, verifyOnEtherscan } from "@/src/etherscan-verify/etherscan-verify";

const ADDRESS = "0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0";
const GUID = "a7lpxkm9kpcpicx7daftmjifrfhiuhf5vqqnawhkfhzfrcpnxj";
const INPUT: VerificationInput = {
  contractName: "project/omnibuses/Omnibus.sol:Omnibus",
  compilerVersion: "v0.8.26+commit.8a97fa7a",
  sourceCode: JSON.stringify({ language: "Solidity", sources: {}, settings: {} }),
};

interface RecordedRequest {
  url: URL;
  method: string;
  body: URLSearchParams;
}

describe("Etherscan verification", () => {
  const originalFetch = globalThis.fetch;
  let requests: RecordedRequest[];

  beforeEach(() => {
    sinon.stub(etherscanVerifyDeps, "sleep").resolves();
    requests = [];
  });

  afterEach(() => {
    sinon.restore();
    globalThis.fetch = originalFetch;
  });

  const respondWith = (...answers: { status: string; result: string }[]) => {
    globalThis.fetch = (input, init) => {
      requests.push({
        url: new URL(String(input)),
        method: init?.method ?? "GET",
        body: new URLSearchParams(init?.body instanceof URLSearchParams ? init.body : undefined),
      });
      const answer = answers[requests.length - 1];
      return Promise.resolve(
        new Response(JSON.stringify({ message: answer.status === "1" ? "OK" : "NOTOK", ...answer })),
      );
    };
  };

  it("submits the standard JSON input and passes once the status check verifies it", async () => {
    respondWith(
      { status: "1", result: GUID },
      { status: "0", result: "Pending in queue" },
      { status: "1", result: "Pass - Verified" },
    );

    await verifyOnEtherscan("test-token", "hoodi", ADDRESS, INPUT);

    const [submission, ...statusChecks] = requests;
    assert.equal(submission.method, "POST");
    assert.equal(`${submission.url.origin}${submission.url.pathname}`, "https://api.etherscan.io/v2/api");
    assert.deepEqual(Object.fromEntries(submission.url.searchParams), {
      chainid: "560048",
      module: "contract",
      action: "verifysourcecode",
      apikey: "test-token",
    });
    assert.deepEqual(Object.fromEntries(submission.body), {
      contractaddress: ADDRESS,
      sourceCode: INPUT.sourceCode,
      codeformat: "solidity-standard-json-input",
      contractname: INPUT.contractName,
      compilerversion: INPUT.compilerVersion,
      constructorArguments: "",
    });
    assert.lengthOf(statusChecks, 2);
    assert.deepEqual(Object.fromEntries(statusChecks[0].url.searchParams), {
      chainid: "560048",
      module: "contract",
      action: "checkverifystatus",
      guid: GUID,
      apikey: "test-token",
    });
  });

  it("treats an already verified contract as verified", async () => {
    respondWith({ status: "0", result: "Contract source code already verified" });

    await verifyOnEtherscan("test-token", "mainnet", ADDRESS, INPUT);
    assert.lengthOf(requests, 1);
  });

  it("resubmits while Etherscan has not indexed the contract yet", async () => {
    respondWith(
      { status: "0", result: `Unable to locate ContractCode at ${ADDRESS}` },
      { status: "1", result: GUID },
      { status: "1", result: "Pass - Verified" },
    );

    await verifyOnEtherscan("test-token", "mainnet", ADDRESS, INPUT);
    assert.lengthOf(requests, 3);
  });

  it("surfaces the rejection message of Etherscan", async () => {
    const rejection = "Fail - Unable to verify. Compiled contract deployment bytecode does NOT match";
    respondWith({ status: "1", result: GUID }, { status: "0", result: rejection });

    try {
      await verifyOnEtherscan("test-token", "mainnet", ADDRESS, INPUT);
      assert.fail("verification should be rejected");
    } catch (error: unknown) {
      assert.instanceOf(error, Error);
      assert.include(error.message, rejection);
    }
  });
});
