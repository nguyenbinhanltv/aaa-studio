// Long work done in steps, with pictures drawn in between.

/** How long the steps of one go may take, ms: less than a picture of it. */
export const GO = 6;
/** Does them all. Null: it was called off meanwhile, and the steps were told that they are over. */
export async function between<T>(steps: Generator<unknown, T>, off: () => boolean): Promise<T | null> {
  while (!off()) {
    const until = performance.now() + GO;
    do {
      const step = steps.next();
      if (step.done) return step.value;
    } while (performance.now() < until);
    await new Promise((r) => requestAnimationFrame(r));
  }
  steps.return(undefined as T);
  return null;
}
