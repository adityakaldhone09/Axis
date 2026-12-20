// Usage: node scripts/summarize-metrics.mjs < sanitized-server-log.jsonl
import readline from 'node:readline';
const values = new Map();
for await (const line of readline.createInterface({ input: process.stdin })) {
  try {
    const event = JSON.parse(line);
    if (event.scope !== 'axis' || !Number.isFinite(event.value)) continue;
    const list = values.get(event.metric) ?? [];
    list.push(event.value); values.set(event.metric, list);
  } catch { /* Ignore non-metric server output. */ }
}
for (const [metric, samples] of values) {
  samples.sort((a, b) => a - b);
  const percentile = p => samples[Math.max(0, Math.ceil(samples.length * p) - 1)];
  console.log(JSON.stringify({ metric, count: samples.length, ...(metric.endsWith('.ms') ? { p50: percentile(.5), ...(samples.length >= 20 ? { p95: percentile(.95) } : {}) } : { total: samples.reduce((a,b) => a+b,0) }) }));
}
