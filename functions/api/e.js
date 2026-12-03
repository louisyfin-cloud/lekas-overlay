/**
 * Anonymous event counter.
 *
 *   POST /api/e?e=save   ->   one row per day per event
 *
 * The client sends an event name and nothing else, so there is nothing here
 * to identify a visitor with. A missing binding or a failed write is
 * swallowed: the download the visitor asked for has already happened.
 *
 * The table is created once, in the D1 console:
 *
 *   create table if not exists events (
 *     day text,
 *     name text,
 *     n integer,
 *     primary key (day, name)
 *   );
 */

export const EVENTS = new Set(["lookup", "photo", "save", "save-png"]);

const UPSERT = `insert into events (day, name, n) values (?, ?, 1)
on conflict(day, name) do update set n = n + 1`;

const NO_STORE = { "cache-control": "no-store" };

/** The event name on the query string, or null when it is not on the list. */
export function eventOf(request) {
  const name = new URL(request.url).searchParams.get("e");
  return EVENTS.has(name) ? name : null;
}

export async function onRequestPost({ request, env, waitUntil }) {
  const name = eventOf(request);
  if (!name) return new Response(null, { status: 400, headers: NO_STORE });

  // No binding yet means the database is not wired up. The site keeps working.
  if (!env || !env.DB) return new Response(null, { status: 204, headers: NO_STORE });

  const day = new Date().toISOString().slice(0, 10);
  const write = env.DB.prepare(UPSERT)
    .bind(day, name)
    .run()
    .catch(() => {});

  if (typeof waitUntil === "function") waitUntil(write);
  else await write;

  return new Response(null, { status: 204, headers: NO_STORE });
}
