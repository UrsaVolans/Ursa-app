// "Today" in the bottom bar returns to today from another day: the bar only announces the tap,
// the Today screen listens while it is open.
const EVENT = "ursa:today";

export function showToday() {
  window.dispatchEvent(new Event(EVENT));
}

export function onShowToday(run: () => void): () => void {
  window.addEventListener(EVENT, run);
  return () => window.removeEventListener(EVENT, run);
}
