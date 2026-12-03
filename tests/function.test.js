import { test } from "node:test";
import assert from "node:assert/strict";

import { eventOf, onRequestPost } from "../functions/api/e.js";

const post = (query = "") =>
  new Request(`https://example.com/api/e${query}`, { method: "POST" });

/** A D1 stand-in that records what would be written. */
function fakeDb({ fail = false } = {}) {
  const calls = [];
  const env = {
    DB: {
      prepare(sql) {
        return {
          bind(...args) {
            calls.push({ sql, args });
            return {
              run: async () => {
                if (fail) throw new Error("d1 down");
                return { success: true };
              },
            };
          },
        };
      },
    },
  };
  return { env, calls };
}

/** Collect deferred work so a test can wait for it. */
function collector() {
  const pending = [];
  return { waitUntil: (p) => pending.push(p), settle: () => Promise.all(pending) };
}

test("only the four known events parse", () => {
  for (const name of ["lookup", "photo", "save", "save-png"]) {
    assert.equal(eventOf(post(`?e=${name}`)), name);
  }
  assert.equal(eventOf(post("?e=bib")), null);
  assert.equal(eventOf(post("?e=")), null);
  assert.equal(eventOf(post()), null);
});

test("a known event is one upsert, keyed by day and name", async () => {
  const { env, calls } = fakeDb();
  const { waitUntil, settle } = collector();

  const res = await onRequestPost({ request: post("?e=save"), env, waitUntil });
  await settle();

  assert.equal(res.status, 204);
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /on conflict\(day, name\) do update set n = n \+ 1/i);
  assert.match(calls[0].args[0], /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(calls[0].args[1], "save");
});

test("an unknown event is rejected and writes nothing", async () => {
  const { env, calls } = fakeDb();
  const { waitUntil, settle } = collector();

  const res = await onRequestPost({ request: post("?e=bib1234"), env, waitUntil });
  await settle();

  assert.equal(res.status, 400);
  assert.deepEqual(calls, []);
});

test("the endpoint still answers when no database is bound", async () => {
  const res = await onRequestPost({ request: post("?e=lookup"), env: {}, waitUntil() {} });
  assert.equal(res.status, 204);
});

test("a failed write does not fail the request", async () => {
  const { env } = fakeDb({ fail: true });
  const { waitUntil, settle } = collector();

  const res = await onRequestPost({ request: post("?e=photo"), env, waitUntil });
  await settle();

  assert.equal(res.status, 204);
});

test("responses are never cached", async () => {
  const { env } = fakeDb();
  const res = await onRequestPost({ request: post("?e=save"), env, waitUntil() {} });
  assert.equal(res.headers.get("cache-control"), "no-store");
});
