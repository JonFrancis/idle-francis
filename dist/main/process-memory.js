"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sumWorkingSetMiB = sumWorkingSetMiB;
function sumWorkingSetMiB(metrics, processIds) {
    const pending = new Set([...processIds].filter((pid) => Number.isInteger(pid) && pid > 0));
    let workingSetKiB = 0;
    for (const metric of metrics) {
        if (!pending.delete(metric.pid))
            continue;
        workingSetKiB += Math.max(0, metric.memory.workingSetSize);
    }
    return Math.round(workingSetKiB / 1024);
}
//# sourceMappingURL=process-memory.js.map