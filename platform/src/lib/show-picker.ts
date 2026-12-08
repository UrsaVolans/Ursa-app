// Открыть нативный календарь у input[type=date] (#94).
// На десктопе клик по прозрачному полю поверх пилюли часто не открывает picker —
// вызываем showPicker(), если браузер умеет (Safari/Chrome на маке и телефоне).

export function openDatePicker(input: HTMLInputElement | null | undefined): void {
  if (!input) return;
  try {
    if (typeof input.showPicker === "function") {
      input.showPicker();
      return;
    }
  } catch {
    // NotAllowedError и т. п. — оставляем обычный клик/фокус
  }
  input.focus();
  input.click();
}
