import type { PokeIdlePassSchedule } from "./pokeidle-pass-schedule.js";
import { nextPokeIdlePassRun } from "./pokeidle-pass-schedule.js";

export const POKEIDLE_PASS_VALIDATION_DAYS = 7;
const MAX_ACCOUNTS = 200;
const MAX_ACCOUNT_NAME_LENGTH = 80;
const MAX_SAVED_RESULTS = MAX_ACCOUNTS * POKEIDLE_PASS_VALIDATION_DAYS;
const SUCCESS_RESULTS = new Set(["claimed", "already-claimed"]);

export interface PokeIdlePassAccount {
  id: string;
  name: string;
}

export interface PokeIdlePassResultReport {
  scheduledFor: number;
  accountId: string;
  accountName: string;
  result: string;
}

export interface PokeIdlePassValidationResult extends PokeIdlePassResultReport {
  reportedAt: number;
}

export interface PokeIdlePassValidation {
  firstRunAt: number;
  expiresAt: number;
  expectedAccountIds: string[];
  results: PokeIdlePassValidationResult[];
}

export interface PokeIdlePassValidationStatus {
  state: "disabled" | "waiting" | "monitoring" | "warning" | "validated";
  firstRunAt: number | null;
  expiresAt: number | null;
  expected: number;
  succeeded: number;
  failed: number;
  missing: number;
  message: string;
}

export function validPokeIdlePassAccounts(value: unknown): value is PokeIdlePassAccount[] {
  return Array.isArray(value) && value.length <= MAX_ACCOUNTS && value.every((item) =>
    typeof item === "object" && item !== null && !Array.isArray(item)
      && typeof item.id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(item.id)
      && typeof item.name === "string" && item.name.trim().length > 0 && item.name.length <= MAX_ACCOUNT_NAME_LENGTH)
    && new Set(value.map((item) => item.id)).size === value.length;
}

export function createPokeIdlePassValidation(
  schedule: PokeIdlePassSchedule,
  accounts: readonly PokeIdlePassAccount[],
  now = Date.now(),
): PokeIdlePassValidation | null {
  if (!schedule.enabled) return null;
  const firstRunAt = nextPokeIdlePassRun(new Date(now), schedule.time).getTime();
  return {
    firstRunAt,
    expiresAt: firstRunAt + POKEIDLE_PASS_VALIDATION_DAYS * 24 * 60 * 60 * 1000,
    expectedAccountIds: [...new Set(accounts.map((account) => account.id))].sort(),
    results: [],
  };
}

export function validPokeIdlePassResultReport(value: unknown): value is PokeIdlePassResultReport {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return Number.isSafeInteger(candidate.scheduledFor) && Number(candidate.scheduledFor) > 0
    && typeof candidate.accountId === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(candidate.accountId)
    && typeof candidate.accountName === "string" && candidate.accountName.trim().length > 0
    && candidate.accountName.length <= MAX_ACCOUNT_NAME_LENGTH
    && typeof candidate.result === "string" && candidate.result.length <= 80;
}

export function reportPokeIdlePassResult(
  validation: PokeIdlePassValidation | undefined,
  report: PokeIdlePassResultReport,
  reportedAt = Date.now(),
): PokeIdlePassValidation | undefined {
  if (!validation || !validPokeIdlePassResultReport(report)
    || report.scheduledFor < validation.firstRunAt || report.scheduledFor >= validation.expiresAt
    || !validation.expectedAccountIds.includes(report.accountId)) return validation;
  const results = validation.results.filter((item) => !(item.scheduledFor === report.scheduledFor && item.accountId === report.accountId));
  results.push({ ...report, reportedAt });
  return { ...validation, results: results.slice(-MAX_SAVED_RESULTS) };
}

export function summarizePokeIdlePassValidation(
  validation: PokeIdlePassValidation | undefined,
  schedule: PokeIdlePassSchedule,
  now = Date.now(),
): PokeIdlePassValidationStatus {
  if (!schedule.enabled) return { state: "disabled", firstRunAt: null, expiresAt: null, expected: 0, succeeded: 0, failed: 0, missing: 0,
    message: "Resgate automático desativado." };
  if (!validation) return { state: "waiting", firstRunAt: null, expiresAt: null, expected: 0, succeeded: 0, failed: 0, missing: 0,
    message: "Aguardando iniciar a validação semanal." };
  if (validation.expectedAccountIds.length === 0) return { state: "waiting", firstRunAt: validation.firstRunAt, expiresAt: validation.expiresAt,
    expected: 0, succeeded: 0, failed: 0, missing: 0, message: "Aguardando contas PokéIdle para iniciar a validação semanal." };

  const expectedRuns: number[] = [];
  for (let scheduledFor = validation.firstRunAt; scheduledFor < validation.expiresAt; scheduledFor += 24 * 60 * 60 * 1000) {
    expectedRuns.push(scheduledFor);
  }
  const expectedKeys = expectedRuns.flatMap((scheduledFor) => validation.expectedAccountIds.map((accountId) => `${scheduledFor}:${accountId}`));
  const results = new Map(validation.results.map((item) => [`${item.scheduledFor}:${item.accountId}`, item]));
  const failedResults = validation.results.filter((item) => !SUCCESS_RESULTS.has(item.result));
  const succeeded = expectedKeys.filter((key) => SUCCESS_RESULTS.has(results.get(key)?.result ?? "")).length;
  const expected = expectedKeys.length;
  const missing = expectedKeys.filter((key) => !results.has(key)).length;
  if (failedResults.length > 0) {
    const firstFailure = failedResults[0]!;
    return { state: "warning", firstRunAt: validation.firstRunAt, expiresAt: validation.expiresAt, expected, succeeded,
      failed: failedResults.length, missing, message: `Falha em ${firstFailure.accountName}: ${firstFailure.result}. A validação semanal continua.` };
  }
  if (now >= validation.expiresAt) {
    const state = missing === 0 && succeeded === expected ? "validated" : "warning";
    return { state, firstRunAt: validation.firstRunAt, expiresAt: validation.expiresAt, expected, succeeded,
      failed: 0, missing, message: state === "validated"
        ? "Validado: todos os resgates foram confirmados durante sete dias."
        : `Validação incompleta: ${missing} resultado(s) esperado(s) não foram confirmados.` };
  }
  return { state: "monitoring", firstRunAt: validation.firstRunAt, expiresAt: validation.expiresAt, expected, succeeded,
    failed: 0, missing, message: `Acompanhando os resgates até ${new Date(validation.expiresAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.` };
}

export function isPokeIdlePassValidation(value: unknown): value is PokeIdlePassValidation {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  if (!Number.isSafeInteger(candidate.firstRunAt) || !Number.isSafeInteger(candidate.expiresAt)
    || Number(candidate.expiresAt) <= Number(candidate.firstRunAt) || !Array.isArray(candidate.expectedAccountIds)
    || candidate.expectedAccountIds.length > MAX_ACCOUNTS || !candidate.expectedAccountIds.every((id) => typeof id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(id))
    || new Set(candidate.expectedAccountIds).size !== candidate.expectedAccountIds.length || !Array.isArray(candidate.results)
    || candidate.results.length > MAX_SAVED_RESULTS) return false;
  return candidate.results.every((item) => {
    if (!validPokeIdlePassResultReport(item)) return false;
    const result = item as unknown as Record<string, unknown>;
    return Number.isSafeInteger(result.reportedAt) && Number(result.reportedAt) >= 0;
  });
}

export function isPokeIdlePassValidationStatus(value: unknown): value is PokeIdlePassValidationStatus {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return ["disabled", "waiting", "monitoring", "warning", "validated"].includes(String(candidate.state))
    && (candidate.firstRunAt === null || Number.isSafeInteger(candidate.firstRunAt))
    && (candidate.expiresAt === null || Number.isSafeInteger(candidate.expiresAt))
    && [candidate.expected, candidate.succeeded, candidate.failed, candidate.missing].every((count) => Number.isSafeInteger(count) && Number(count) >= 0)
    && typeof candidate.message === "string" && candidate.message.length <= 500;
}
