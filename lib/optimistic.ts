// Optimistic updates with rollback. `confirmed` is the state the server has
// accepted. Each optimistic update is a pending patch shown on top of it
// until the action settles: commit folds the patch (or the server's version
// of it) into the confirmed state, and rollback drops it, so the view returns
// to the confirmed state plus any later updates still pending.
export type Patch<T> = (state: T) => T;

export type Store<T> = {
  view(): T;
  confirmed(): T;
  apply(patch: Patch<T>): number;
  commit(id: number, patch?: Patch<T>): void;
  rollback(id: number): void;
  set(patch: Patch<T>): void;
};

export function createStore<T>(
  initial: T,
  // `previous` is the confirmed state before the change, so callers can
  // release resources, such as object URLs, that no longer appear anywhere.
  onChange?: (view: T, confirmed: T, previous: T) => void,
): Store<T> {
  let confirmed = initial;
  let pending: { id: number; patch: Patch<T> }[] = [];
  let next = 1;
  const view = () =>
    pending.reduce((state, { patch }) => patch(state), confirmed);
  function changed(previous: T) {
    onChange?.(view(), confirmed, previous);
  }
  function settle(id: number, patch: (own: Patch<T>) => Patch<T> | undefined) {
    const update = pending.find((entry) => entry.id === id);
    // Settling twice, or after a reset, changes nothing.
    if (!update) return;
    const previous = confirmed;
    pending = pending.filter((entry) => entry !== update);
    const fold = patch(update.patch);
    if (fold) confirmed = fold(confirmed);
    changed(previous);
  }
  return {
    view,
    confirmed: () => confirmed,
    apply(patch) {
      const id = next++;
      pending = [...pending, { id, patch }];
      changed(confirmed);
      return id;
    },
    commit: (id, patch) => settle(id, (own) => patch ?? own),
    rollback: (id) => settle(id, () => undefined),
    // A fact the server reported, such as a new job ID, kept on rollback.
    set(patch) {
      const previous = confirmed;
      confirmed = patch(confirmed);
      changed(previous);
    },
  };
}

// Shows `patch` while `action` runs. On success the update is committed,
// with `confirm` turning the result into the patch the server agreed to.
// On failure it is rolled back and the error is rethrown.
export async function optimistically<T, R>(
  store: Store<T>,
  patch: Patch<T>,
  action: () => Promise<R>,
  confirm?: (result: R) => Patch<T>,
): Promise<R> {
  const id = store.apply(patch);
  let result: R;
  try {
    result = await action();
  } catch (error) {
    store.rollback(id);
    throw error;
  }
  store.commit(id, confirm?.(result));
  return result;
}
