export type GrandLineDailyRewardResult = "claimed" | "already-claimed" | "failed" | `failed:${string}`;

export interface GrandLineDailyRewardReport {
  accountId: string;
  accountName: string;
  scheduledFor: number;
  completedAt: number;
  result: GrandLineDailyRewardResult;
}

export interface GrandLineDailyRewardValidation {
  startedAt: number;
  accountIds: string[];
  reports: GrandLineDailyRewardReport[];
}

export type GrandLineDailyRewardValidationState = "pending" | "monitoring" | "warning" | "validated";

export function getGrandLineDailyRewardValidationState(
  validation: GrandLineDailyRewardValidation | undefined,
  now: number,
  graceMs = 15 * 60_000,
): GrandLineDailyRewardValidationState {
  if (!validation) return "pending";
  if (now >= validation.startedAt + 7 * 24 * 60 * 60_000) {
    const seven = new Set(Array.from({ length: 7 }, (_, index) => validation.startedAt + index * 24 * 60 * 60_000));
    const reports = validation.reports.filter(({ scheduledFor }) => seven.has(scheduledFor));
    return validation.accountIds.every((accountId) => [...seven].every((scheduledFor) =>
      reports.some((report) => report.accountId === accountId && report.scheduledFor === scheduledFor
        && (report.result === "claimed" || report.result === "already-claimed")))) ? "validated" : "warning";
  }
  const today = Math.floor((now - validation.startedAt) / (24 * 60 * 60_000));
  for (let day = 0; day <= today; day += 1) {
    const scheduledFor = validation.startedAt + day * 24 * 60 * 60_000;
    if (now < scheduledFor + graceMs) continue;
    for (const accountId of validation.accountIds) {
      const report = validation.reports.find((item) => item.accountId === accountId && item.scheduledFor === scheduledFor);
      if (!report || (report.result !== "claimed" && report.result !== "already-claimed")) return "warning";
    }
  }
  return "monitoring";
}

export function recordGrandLineDailyRewardReport(
  validation: GrandLineDailyRewardValidation,
  report: GrandLineDailyRewardReport,
): GrandLineDailyRewardValidation {
  const reports = validation.reports.filter((item) => !(item.accountId === report.accountId && item.scheduledFor === report.scheduledFor));
  return { ...validation, reports: [...reports, report].sort((a, b) => a.scheduledFor - b.scheduledFor || a.accountId.localeCompare(b.accountId)) };
}
