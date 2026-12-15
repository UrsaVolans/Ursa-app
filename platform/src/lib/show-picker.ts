// Open the native date picker on input[type=date] (#94).
// On desktop, clicking a transparent input over a pill often fails to open the picker —
// invoke showPicker() when available (Safari/Chrome on macOS and mobile).

export function openDatePicker(input: HTMLInputElement | null | undefined): void {
  if (!input) return;
  try {
    if (typeof input.showPicker === "function") {
      input.showPicker();
      return;
    }
  } catch {
    // NotAllowedError, etc. — fall back to regular click/focus
  }
  input.focus();
  input.click();
}
