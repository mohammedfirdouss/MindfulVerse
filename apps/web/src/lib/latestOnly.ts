/** Wraps a loader so only the newest call's result is used: an older call
 *  still waiting when a newer one starts settles as "stale". */
export function latestOnly<A, R>(
  work: (arg: A) => Promise<R>
): (arg: A) => Promise<{ stale: true } | { stale: false; value: R }> {
  let latest = 0;
  return async (arg) => {
    const mine = ++latest;
    try {
      const value = await work(arg);
      return mine === latest ? { stale: false, value } : { stale: true };
    } catch (error) {
      if (mine !== latest) {
        return { stale: true };
      }
      throw error;
    }
  };
}
