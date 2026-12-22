// U1.1 (docs/planning/studio-upgrade.md): the Studio's one error channel after start-up. A command run from a button
// or a key (commands.ts `fire`), an effect of the signal store (store.ts), a part restore() skips (apps/studio/state.ts)
// and an error nothing caught all come here; apps/studio/toast.ts shows each as an error message with "Chép chi tiết".
// Until then (the boot screen, apps/studio/boot-screen.ts, owns errors before hand-over) a report only goes to the console.
// The code that caught an error still lets it reach the console and the tests as before: this channel adds a message,
// it never hides a failure.

/** What went wrong: where (a command's title, "Giao diện"...) and the thrown value. */
export interface Fault {
  title: string;
  error: unknown;
}

let show: ((f: Fault) => void) | null = null;
/** Errors already shown, so the same object reported from two places (caught, then uncaught) shows once. */
const seen = new WeakSet<object>();

/** Tell the person about an error, once per error object. */
export function report(title: string, error: unknown) {
  if (typeof error === "object" && error !== null) {
    if (seen.has(error)) return;
    seen.add(error);
  }
  if (show) show({ title, error });
  else console.error(title, error);
}

/** Report it, then throw it on outside the caller (a microtask), so the console and the tests still see one uncaught
 *  error while the caller carries on. */
export function escalate(title: string, error: unknown) {
  report(title, error);
  queueMicrotask(() => {
    throw error;
  });
}

/** Mark an error as already told to the person (a room's own message, apps/studio/vfx/labhost.ts); returns it. */
export function reported<E>(error: E): E {
  if (typeof error === "object" && error !== null) seen.add(error);
  return error;
}

/** Where reports go from now on (apps/studio/toast.ts `showFaults`). */
export function onFault(fn: (f: Fault) => void) {
  show = fn;
}
