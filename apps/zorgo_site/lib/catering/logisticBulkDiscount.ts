/**
 * Logistic per-person catering price: p(n) = b * (m + (1-m) / (1 + e^(r*(n-t))))
 * b = base cents, r = steepness, t = midpoint (inflection).
 *
 * Here **m** is the asymptotic **price floor as a fraction of list** (what guests pay
 * per person at very large headcount): e.g. 15% off list ⇒ m = 0.85. The database
 * column `maximum_percent_off` stores the **fraction off** (0.15); callers convert.
 */

/** Portion of (1−m) remaining at nStart — price still near list. */
export const DEFAULT_ALPHA = 0.075;
/** Portion of (1−m) above floor at nEnd — near best volume rate. */
export const DEFAULT_BETA = 0.05;

export type LogisticParams = {
    m: number;
    r: number;
    t: number;
};

function logisticMultiplier(n: number, { m, r, t }: LogisticParams): number {
    const z = r * (n - t);
    // clamp exponent to avoid overflow
    const ez = z > 60 ? Number.POSITIVE_INFINITY : z < -60 ? 0 : Math.exp(z);
    return m + (1 - m) / (1 + ez);
}

export function priceCentsAtHeadcount(
    n: number,
    baseCents: number,
    params: LogisticParams,
): number {
    if (baseCents <= 0) return 0;
    const f = logisticMultiplier(n, params);
    return Math.round(baseCents * f);
}

export type CurvePoint = { headcount: number; priceCents: number };

export function sampleCurve(
    baseCents: number,
    params: LogisticParams,
    nMin: number,
    nMax: number,
    step: number,
): CurvePoint[] {
    const out: CurvePoint[] = [];
    const s = Math.max(1, Math.floor(step));
    for (let n = Math.max(1, Math.floor(nMin)); n <= nMax; n += s) {
        out.push({
            headcount: n,
            priceCents: priceCentsAtHeadcount(n, baseCents, params),
        });
    }
    if (out.length === 0 || out[out.length - 1]!.headcount < nMax) {
        out.push({
            headcount: nMax,
            priceCents: priceCentsAtHeadcount(nMax, baseCents, params),
        });
    }
    return out;
}

/**
 * From UX anchors (integer headcounts) and m, derive r and t for the logistic.
 * Uses f_start = 1 - alpha*(1-m), f_end = m + beta*(1-m).
 */
export function solveMidpointAndSteepness(args: {
    m: number;
    nStart: number;
    nEnd: number;
    alpha?: number;
    beta?: number;
}): { r: number; t: number } | null {
    const { m, nStart, nEnd } = args;
    const alpha = args.alpha ?? DEFAULT_ALPHA;
    const beta = args.beta ?? DEFAULT_BETA;

    if (!(m > 0 && m < 1)) return null;
    if (!Number.isFinite(nStart) || !Number.isFinite(nEnd)) return null;
    if (nStart < 1 || nEnd < 2 || nEnd <= nStart) return null;

    const fStart = 1 - alpha * (1 - m);
    const fEnd = m + beta * (1 - m);

    if (!(fStart > m && fStart < 1 && fEnd > m && fEnd < 1 && fStart > fEnd)) {
        return null;
    }

    const denomStart = fStart - m;
    const denomEnd = fEnd - m;
    if (denomStart <= 0 || denomEnd <= 0) return null;

    const uStart = (1 - fStart) / denomStart;
    const uEnd = (1 - fEnd) / denomEnd;
    if (!(uStart > 0 && uEnd > 0 && uStart < uEnd)) return null;

    const lnRatio = Math.log(uStart) - Math.log(uEnd);
    const dn = nStart - nEnd;
    if (dn === 0 || lnRatio === 0) return null;

    const r = lnRatio / dn;
    if (!(r > 0 && Number.isFinite(r))) return null;

    const t = nStart - Math.log(uStart) / r;
    if (!Number.isFinite(t)) return null;

    return { r, t };
}

/** Smallest n >= minN with multiplier <= target (curve has crossed at or below target). */
function smallestNAtOrBelowMultiplier(
    targetF: number,
    params: LogisticParams,
    minN: number,
    maxScan: number,
): number | null {
    for (let n = minN; n <= maxScan; n++) {
        const f = logisticMultiplier(n, params);
        if (f <= targetF) return n;
    }
    return null;
}

/**
 * Approximate integer nStart / nEnd from stored (m,r,t) using the same alpha/beta semantics.
 */
export function approximateHeadcountAnchors(args: {
    m: number;
    r: number;
    t: number;
    alpha?: number;
    beta?: number;
}): { nStart: number; nEnd: number } | null {
    const { m, r, t } = args;
    const alpha = args.alpha ?? DEFAULT_ALPHA;
    const beta = args.beta ?? DEFAULT_BETA;

    if (!(m > 0 && m < 1) || !(r > 0) || !Number.isFinite(t)) return null;

    const params: LogisticParams = { m, r, t };
    const fStart = 1 - alpha * (1 - m);
    const fEnd = m + beta * (1 - m);
    const maxScan = 5000;

    const nStart = smallestNAtOrBelowMultiplier(fStart, params, 1, maxScan);
    if (nStart === null) return null;
    const nEnd = smallestNAtOrBelowMultiplier(fEnd, params, nStart + 1, maxScan);
    if (nEnd === null) return null;

    return { nStart, nEnd };
}

/** Parse dollar input like "12" or "12.34" to integer cents (integer math only). */
export function parseDollarsInputToCents(raw: string): number | null {
    const s = raw.trim().replace(/^\$/, "");
    if (s === "") return null;
    const sign = s.startsWith("-") ? -1 : 1;
    const t = sign < 0 ? s.slice(1).trim() : s;
    if (t === "") return null;
    const m = /^(\d+)(?:\.(\d{0,2}))?$/.exec(t);
    if (!m) return null;
    const dollars = parseInt(m[1]!, 10);
    const fracRaw = m[2] ?? "";
    const frac = `${fracRaw}00`.slice(0, 2);
    const centPart = parseInt(frac, 10);
    if (!Number.isFinite(dollars) || !Number.isFinite(centPart)) return null;
    return sign * (dollars * 100 + centPart);
}

export function formatCentsAsDollars(cents: number): string {
    const neg = cents < 0;
    const v = Math.abs(cents);
    const d = Math.floor(v / 100);
    const c = v % 100;
    return `${neg ? "-" : ""}${d}.${c.toString().padStart(2, "0")}`;
}
