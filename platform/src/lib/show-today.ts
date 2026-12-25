// "Today" in the bottom bar returns to today from another day: the bar only announces the tap,
// the Today screen listens while it is open. The floating timer also names the row to show.
const EVENT = "ursa:today";

let wanted: string | null = null;

/** Opens today; with `rowId` the list scrolls to that task or habit once it is there. */
export function showToday(rowId?: string) {
  wanted = rowId ?? null;
  window.dispatchEvent(new Event(EVENT));
}

export function onShowToday(run: () => void): () => void {
  window.addEventListener(EVENT, run);
  return () => window.removeEventListener(EVENT, run);
}

/** The row asked for by showToday, once. */
export function takeWantedRow(): string | null {
  const id = wanted;
  wanted = null;
  return id;
}

let wantedDay: string | null = null;

/** The next time Today opens, it opens on this day (a day of the activity of a sphere). */
export function wantDay(day: string) {
  wantedDay = day;
}

/** Read while Today is created; `forgetWantedDay` clears it once it is there. */
export const peekWantedDay = (): string | null => wantedDay;

export function forgetWantedDay() {
  wantedDay = null;
}
