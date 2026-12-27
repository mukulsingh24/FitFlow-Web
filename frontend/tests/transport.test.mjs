import test from "node:test";
import assert from "node:assert/strict";
import { apiRequest } from "../lib/transport.ts";

const token = async () => "test";

test("a lost sync response retries with the same entry key and revision", async (t) => {
  const sent = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    sent.push(options.body);
    if (sent.length === 1) throw new TypeError("Connection lost");
    return Response.json(JSON.parse(options.body));
  });
  const batch = [{ key: "food-1", revision: 1001, payload: null }];
  assert.deepEqual(await apiRequest("v2/sync", "POST", batch, token), batch);
  assert.deepEqual(sent, [JSON.stringify(batch), JSON.stringify(batch)]);
});

test("temporary read errors get at most one retry", async (t) => {
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  await assert.rejects(apiRequest("workouts", "GET", undefined, token));
  assert.equal(fetch.mock.callCount(), 2);
});

test("water, weight and workout logs are never resubmitted automatically", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("Connection lost");
  });
  for (const path of ["water", "weight", "workouts"])
    await assert.rejects(apiRequest(path, "POST", {}, token));
  assert.equal(fetch.mock.callCount(), 3);
});

test("authentication and validation failures are returned immediately", async (t) => {
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 401 }),
  );
  await assert.rejects(apiRequest("me", "GET", undefined, token), /sign out/);
  fetch.mock.mockImplementation(
    async () => new Response(null, { status: 422 }),
  );
  await assert.rejects(apiRequest("v2/sync", "POST", [], token), /values/);
  assert.equal(fetch.mock.callCount(), 2);
});
