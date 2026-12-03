/**
 * Anonymous event counting.
 *
 * The tool runs entirely in the browser, so a page event is the only usage
 * signal that exists. An event is a name and nothing else: no bib number, no
 * image, no identifier. Everything here fails silently, because counting must
 * never cost a finisher their download.
 */

export const EVENTS = Object.freeze(["lookup", "photo", "save", "save-png"]);

const ENDPOINT = "/api/e";

/** Default transport: a beacon, with a keepalive fetch as the fallback. */
function send(name) {
  const url = `${ENDPOINT}?e=${encodeURIComponent(name)}`;

  if (typeof navigator !== "undefined" && navigator.sendBeacon?.(url)) return;
  if (typeof fetch !== "function") return;

  fetch(url, { method: "POST", keepalive: true }).catch(() => {});
}

/**
 * Build a tracker.
 *
 * A name is sent once per page load unless `repeat` is set, so a visitor who
 * fixes a typo in their bib does not count twice, while a second download is
 * a real second download.
 *
 * @param {(name: string) => void} [emit]  transport, injected in tests
 */
export function createTracker(emit = send) {
  const seen = new Set();

  return function track(name, { repeat = false } = {}) {
    if (!EVENTS.includes(name)) return false;
    if (!repeat && seen.has(name)) return false;

    seen.add(name);
    try {
      emit(name);
    } catch {
      // Best effort: a counter that throws is worse than a counter that misses.
    }
    return true;
  };
}
