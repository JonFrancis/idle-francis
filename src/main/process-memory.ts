export interface ProcessMemoryMetricLike {
  pid: number;
  memory: { workingSetSize: number };
}

export function sumWorkingSetMiB(metrics: readonly ProcessMemoryMetricLike[], processIds: Iterable<number>): number {
  const pending = new Set([...processIds].filter((pid) => Number.isInteger(pid) && pid > 0));
  let workingSetKiB = 0;
  for (const metric of metrics) {
    if (!pending.delete(metric.pid)) continue;
    workingSetKiB += Math.max(0, metric.memory.workingSetSize);
  }
  return Math.round(workingSetKiB / 1024);
}
