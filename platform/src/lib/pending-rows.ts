// Single-record rollback on save error (#325), React-free for use-data.ts.
//
// Edits to a collection run sequentially on the server while updating the UI optimistically.
// A "before edit" snapshot for a second edit already contains the first edit's optimistic row
// with stale updatedAt, so rolling back to it is unsafe. Instead, track the latest server-confirmed
// record (or pre-queue baseline) per id and roll back only that record on failure.

type Known<T> = { row: T | undefined; pending: number };

export class PendingRows<T extends { id: string }> {
  private known = new Map<string, Known<T>>();

  /** Before optimistic edit: current row in cache (undefined if newly created). */
  begin(id: string, current: T | undefined) {
    const k = this.known.get(id);
    if (k) k.pending++;
    else this.known.set(id, { row: current, pending: 1 });
  }

  /** Server returned a record (success or conflict) — authoritative baseline for rollback. */
  confirm(id: string, row: T) {
    const k = this.known.get(id);
    if (k) k.row = row;
  }

  /** On failure: state to restore for this row; undefined removes an unsaved row. */
  fallback(id: string): T | undefined {
    return this.known.get(id)?.row;
  }

  /** Mutation settled (either way). Drop tracking once the queue for this id is empty. */
  end(id: string) {
    const k = this.known.get(id);
    if (!k) return;
    if (--k.pending <= 0) this.known.delete(id);
  }

  /** Restore only one record in the list: apply known state or remove if it did not exist. */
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
