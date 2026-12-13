// Откат одной записи при ошибке сохранения (#325), без React — для use-data.ts.
//
// Правки одной коллекции идут на сервер по очереди, но видны на экране сразу (оптимистично).
// Снимок «до правки» у второй правки уже содержит оптимистичную строку первой со старым «изменено»,
// поэтому откатываться к нему нельзя. Вместо этого для каждой записи помним последнее, что
// подтвердил сервер (или что было до первой правки из очереди), и при ошибке возвращаем только её.

type Known<T> = { row: T | undefined; pending: number };

export class PendingRows<T extends { id: string }> {
  private known = new Map<string, Known<T>>();

  /** Перед оптимистичной правкой: current — строка в кэше сейчас (undefined — новой ещё нет). */
  begin(id: string, current: T | undefined) {
    const k = this.known.get(id);
    if (k) k.pending++;
    else this.known.set(id, { row: current, pending: 1 });
  }

  /** Сервер вернул запись (успех или конфликт) — это и есть правда для отката. */
  confirm(id: string, row: T) {
    const k = this.known.get(id);
    if (k) k.row = row;
  }

  /** Ошибка: на что вернуть строку в списке. undefined — строки не было, убрать. */
  fallback(id: string): T | undefined {
    return this.known.get(id)?.row;
  }

  /** Правка закончилась (как угодно). Последняя из очереди — забываем запись. */
  end(id: string) {
    const k = this.known.get(id);
    if (!k) return;
    if (--k.pending <= 0) this.known.delete(id);
  }

  /** Вернуть в списке только одну запись: подставить known или убрать, если её не было. */
  static restore<T extends { id: string }>(
    list: T[] | undefined,
    id: string,
    row: T | undefined,
  ): T[] {
    const rows = list ?? [];
    if (row === undefined) return rows.filter((r) => r.id !== id);
    return rows.some((r) => r.id === id)
      ? rows.map((r) => (r.id === id ? row : r))
      : [...rows, row];
  }
}
