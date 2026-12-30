export interface EndOfLifeCycle {
  cycle: string;
  releaseDate?: string;
  eol: string | boolean;
  latest?: string;
  lts?: string | boolean;
  support?: string | boolean;
}

export interface RecipeFreshnessMapping {
  product: string;
  cycle: string;
}

export interface RecipeFreshnessMeta {
  id: string;
  path: string;
  verifiedAt?: string;
  freshness?: RecipeFreshnessMapping;
}

export type FreshnessFindingCode =
  | "targets-eol-runtime"
  | "target-approaching-eol"
  | "research-unverified-or-stale";

export interface FreshnessFinding {
  code: FreshnessFindingCode;
  severity: "warn";
  recipeId: string;
  path: string;
  message: string;
  product?: string;
  cycle?: string;
  eol?: string | boolean;
  verifiedAt?: string;
  daysUntilEol?: number;
  daysSinceVerified?: number;
}

export const APPROACHING_EOL_DAYS = 180;
export const STALE_RESEARCH_DAYS = 180;

const MS_PER_DAY = 86_400_000;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIsoDateUtc(value: string | Date): number | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return null;
    }
    return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  }
  const match = ISO_DATE_PATTERN.exec(value.trim());
  if (!match) {
    return null;
  }
  const year = Number.parseInt(match[1] ?? "", 10);
  const month = Number.parseInt(match[2] ?? "", 10);
  const day = Number.parseInt(match[3] ?? "", 10);
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return utc;
}

/**
 * Computes warn-only freshness findings for one recipe against endoflife.date
 * cycle data and the given reference date. Unmapped recipes return [].
 */
export function computeFreshnessFindings(
  recipeMeta: RecipeFreshnessMeta,
  productCycles: EndOfLifeCycle[] | undefined,
  today: string | Date
): FreshnessFinding[] {
  const mapping = recipeMeta.freshness;
  if (!mapping) {
    return [];
  }

  const todayUtc = parseIsoDateUtc(today);
  if (todayUtc === null) {
    throw new Error(`Invalid reference date for freshness check: ${String(today)}`);
  }

  const findings: FreshnessFinding[] = [];
  const product = mapping.product;
  const cycleId = String(mapping.cycle);
  const matchedCycle = productCycles?.find((entry) => String(entry.cycle) === cycleId);

  if (matchedCycle) {
    if (matchedCycle.eol === true) {
      findings.push({
        code: "targets-eol-runtime",
        severity: "warn",
        recipeId: recipeMeta.id,
        path: recipeMeta.path,
        product,
        cycle: cycleId,
        eol: true,
        message: `${recipeMeta.id} targets EOL runtime (${product} ${cycleId}, eol=true)`
      });
    } else if (typeof matchedCycle.eol === "string") {
      const eolUtc = parseIsoDateUtc(matchedCycle.eol);
      if (eolUtc !== null) {
        const daysUntilEol = Math.round((eolUtc - todayUtc) / MS_PER_DAY);
        if (eolUtc < todayUtc) {
          findings.push({
            code: "targets-eol-runtime",
            severity: "warn",
            recipeId: recipeMeta.id,
            path: recipeMeta.path,
            product,
            cycle: cycleId,
            eol: matchedCycle.eol,
            daysUntilEol,
            message: `${recipeMeta.id} targets EOL runtime (${product} ${cycleId}, EOL ${matchedCycle.eol})`
          });
        } else if (daysUntilEol <= APPROACHING_EOL_DAYS) {
          findings.push({
            code: "target-approaching-eol",
            severity: "warn",
            recipeId: recipeMeta.id,
            path: recipeMeta.path,
            product,
            cycle: cycleId,
            eol: matchedCycle.eol,
            daysUntilEol,
            message: `${recipeMeta.id} target approaching EOL (${product} ${cycleId}, EOL ${matchedCycle.eol}, ${daysUntilEol} day(s) remaining)`
          });
        }
      }
    }
    // matchedCycle.eol === false explicitly skips EOL checks.
  }

  if (!recipeMeta.verifiedAt) {
    findings.push({
      code: "research-unverified-or-stale",
      severity: "warn",
      recipeId: recipeMeta.id,
      path: recipeMeta.path,
      product,
      cycle: cycleId,
      message: `${recipeMeta.id} research unverified/stale (missing verifiedAt)`
    });
  } else {
    const verifiedUtc = parseIsoDateUtc(recipeMeta.verifiedAt);
    if (verifiedUtc === null) {
      findings.push({
        code: "research-unverified-or-stale",
        severity: "warn",
        recipeId: recipeMeta.id,
        path: recipeMeta.path,
        product,
        cycle: cycleId,
        verifiedAt: recipeMeta.verifiedAt,
        message: `${recipeMeta.id} research unverified/stale (invalid verifiedAt: ${recipeMeta.verifiedAt})`
      });
    } else {
      const daysSinceVerified = Math.round((todayUtc - verifiedUtc) / MS_PER_DAY);
      if (daysSinceVerified > STALE_RESEARCH_DAYS) {
        findings.push({
          code: "research-unverified-or-stale",
          severity: "warn",
          recipeId: recipeMeta.id,
          path: recipeMeta.path,
          product,
          cycle: cycleId,
          verifiedAt: recipeMeta.verifiedAt,
          daysSinceVerified,
          message: `${recipeMeta.id} research unverified/stale (verifiedAt ${recipeMeta.verifiedAt}, ${daysSinceVerified} day(s) ago)`
        });
      }
    }
  }

  return findings;
}
