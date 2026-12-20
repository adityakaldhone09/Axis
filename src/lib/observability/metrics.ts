/** Opt-in structured timings; never include request values, identities or secrets. */
export function metric(name: string, value: number) {
  if (process.env.AXIS_METRICS === "1") console.info(JSON.stringify({ scope: "axis", metric: name, value }));
}
export async function measure<T>(name: string, operation: () => PromiseLike<T>): Promise<T> {
  const start = performance.now();
  try { return await operation(); }
  finally { metric(`${name}.ms`, Math.round((performance.now() - start) * 100) / 100); }
}
