import { rejects } from "node:assert/strict";
import { ChildProcess } from "node:child_process";
import { PassThrough } from "node:stream";
import { assert } from "chai";
import sinon from "sinon";

import { anvilDeps, withAnvilFork } from "@/tasks/sub-tasks/anvil-fork";

describe("Anvil trace fork", function () {
  afterEach(() => sinon.restore());

  function mockAnvil() {
    const child = Object.assign(new ChildProcess(), { pid: 1234, stdout: new PassThrough() });
    const spawn = sinon.stub(anvilDeps, "spawn").returns(child);
    const kill = sinon.stub(child, "kill").callsFake(() => {
      child.emit("close", null, "SIGTERM");
      return true;
    });
    return { child, spawn, kill };
  }

  it("uses the assigned loopback port and stops the fork after tracing", async function () {
    const { child, spawn, kill } = mockAnvil();
    const run = sinon.stub().resolves();
    const rpc = "https://example.invalid/private";
    const done = withAnvilFork(rpc, run);
    const [command, args] = spawn.firstCall.args;
    assert.equal(command, "anvil");
    assert.notInclude(args, rpc);
    child.stdout.write("Starting Anvil\nListening on 127.0.0.1:");
    sinon.assert.notCalled(run);
    child.stdout.write("48512\n");
    await done;
    sinon.assert.calledOnceWithExactly(run, "http://127.0.0.1:48512");
    sinon.assert.calledOnce(kill);
  });

  it("stops the fork when tracing fails", async function () {
    const { child, kill } = mockAnvil();
    const done = withAnvilFork("https://example.invalid", sinon.stub().rejects(new Error("trace failed")));
    child.stdout.write("Listening on 127.0.0.1:48512\n");
    await rejects(done, /trace failed/);
    sinon.assert.calledOnce(kill);
  });

  it("reports a startup failure without running the trace", async function () {
    const { child } = mockAnvil();
    const run = sinon.stub();
    const done = withAnvilFork("https://example.invalid", run);
    child.emit("error", new Error("spawn anvil ENOENT"));
    child.emit("close", -2);
    await rejects(done, /Foundry/);
    sinon.assert.notCalled(run);
  });

  it("rejects late readiness and bounds shutdown when Anvil ignores SIGTERM", async function () {
    const clock = sinon.useFakeTimers();
    const { child, kill } = mockAnvil();
    kill.resetBehavior();
    kill.returns(true);
    const run = sinon.stub().resolves();
    const done = withAnvilFork("https://example.invalid", run);
    const failed = rejects(done, /timed out/i);
    await clock.tickAsync(60_000);
    child.stdout.write("Listening on 127.0.0.1:48512\n");
    await clock.tickAsync(5_000);
    sinon.assert.notCalled(run);
    sinon.assert.calledWith(kill, "SIGKILL");
    await failed;
  });
});
