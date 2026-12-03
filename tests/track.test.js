import { test } from "node:test";
import assert from "node:assert/strict";

import { EVENTS, createTracker } from "../public/track.js";

test("only the four known events are accepted", () => {
  assert.deepEqual([...EVENTS], ["lookup", "photo", "save", "save-png"]);

  const sent = [];
  const track = createTracker((name) => sent.push(name));
  assert.equal(track("bib"), false);
  assert.equal(track(""), false);
  assert.equal(track("SAVE"), false);
  assert.deepEqual(sent, []);
});

test("an event is sent once per page load", () => {
  const sent = [];
  const track = createTracker((name) => sent.push(name));

  assert.equal(track("lookup"), true);
  assert.equal(track("lookup"), false);
  assert.equal(track("lookup"), false);
  assert.deepEqual(sent, ["lookup"]);
});

test("a repeated download is counted every time", () => {
  const sent = [];
  const track = createTracker((name) => sent.push(name));

  track("save", { repeat: true });
  track("save", { repeat: true });
  assert.deepEqual(sent, ["save", "save"]);
});

test("the first save is still counted when the guard is on", () => {
  const sent = [];
  const track = createTracker((name) => sent.push(name));

  track("save");
  track("save");
  assert.deepEqual(sent, ["save"]);
});

test("a rejected name is not remembered", () => {
  const sent = [];
  const track = createTracker((name) => sent.push(name));

  track("nope");
  assert.equal(track("lookup"), true);
  assert.deepEqual(sent, ["lookup"]);
});

test("a transport failure never escapes", () => {
  const track = createTracker(() => {
    throw new Error("offline");
  });

  assert.doesNotThrow(() => track("lookup"));
  // The failure still consumes the once-per-session slot: we do not retry.
  assert.equal(track("lookup"), false);
});
