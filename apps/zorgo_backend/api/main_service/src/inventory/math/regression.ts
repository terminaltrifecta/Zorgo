export const RIDGE_LAMBDA = 0.01;
export const NNLS_MAX_ITER = 200;

function matMulVec(A: number[][], v: number[], rows: number, cols: number) {
	const out = new Array(rows).fill(0);
	for (let i = 0; i < rows; i++) {
		for (let j = 0; j < cols; j++) out[i] += A[i][j] * v[j];
	}
	return out;
}

function invert(M: number[][], n: number): number[][] | null {
	const A = M.map((r) => [...r]);
	const I = Array.from({ length: n }, (_, i) =>
		Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
	);

	for (let col = 0; col < n; col++) {
		let pivotRow = col;
		let best = Math.abs(A[col][col]);
		for (let r = col + 1; r < n; r++) {
			const v = Math.abs(A[r][col]);
			if (v > best) { best = v; pivotRow = r; }
		}
		if (best < 1e-12) return null;

		if (pivotRow !== col) {
			[A[col], A[pivotRow]] = [A[pivotRow], A[col]];
			[I[col], I[pivotRow]] = [I[pivotRow], I[col]];
		}

		const p = A[col][col];
		for (let j = 0; j < n; j++) { A[col][j] /= p; I[col][j] /= p; }

		for (let r = 0; r < n; r++) {
			if (r === col) continue;
			const f = A[r][col];
			if (f === 0) continue;
			for (let j = 0; j < n; j++) {
				A[r][j] -= f * A[col][j];
				I[r][j] -= f * I[col][j];
			}
		}
	}
	return I;
}

function buildNormalEquations(X: number[][], Y: number[], n: number, k: number) {
	const XtX = Array.from({ length: k }, () => new Array(k).fill(0));
	const XtY = new Array(k).fill(0);
	for (let i = 0; i < k; i++) {
		for (let r = 0; r < n; r++) {
			const xri = X[r][i];
			if (xri === 0) continue;
			XtY[i] += xri * Y[r];
			for (let j = i; j < k; j++) XtX[i][j] += xri * X[r][j];
		}
		for (let j = 0; j < i; j++) XtX[i][j] = XtX[j][i];
	}
	return { XtX, XtY };
}

export function solveOLS(X: number[][], Y: number[]): number[] | null {
	const n = X.length;
	if (n === 0) return null;
	const k = X[0].length;
	const { XtX, XtY } = buildNormalEquations(X, Y, n, k);
	const inv = invert(XtX, k);
	if (!inv) return null;
	return matMulVec(inv, XtY, k, k);
}

/** Ridge: β = (XᵀX + λI)⁻¹ XᵀY. Stable when columns are collinear or data is scarce. */
export function solveRidge(X: number[][], Y: number[], lambda = RIDGE_LAMBDA): number[] | null {
	const n = X.length;
	if (n === 0) return null;
	const k = X[0].length;
	const { XtX, XtY } = buildNormalEquations(X, Y, n, k);
	for (let i = 0; i < k; i++) XtX[i][i] += lambda;
	const inv = invert(XtX, k);
	if (!inv) return null;
	return matMulVec(inv, XtY, k, k);
}

/**
 * Non-negative least squares on ridge-regularised objective with column normalisation.
 * Normalise X columns to unit L2 norm, solve ridge, clip to ≥0, rescale.
 * Good enough for k ≤ ~20 unknowns (typical ingredient → component counts).
 */
export function solveNNLS(
	X: number[][],
	Y: number[],
	lambda = RIDGE_LAMBDA,
	maxIter = NNLS_MAX_ITER,
): number[] | null {
	const n = X.length;
	if (n === 0) return null;
	const k = X[0].length;

	const scale = new Array(k).fill(0);
	for (let j = 0; j < k; j++) {
		let sq = 0;
		for (let r = 0; r < n; r++) sq += X[r][j] * X[r][j];
		scale[j] = Math.sqrt(sq) || 1;
	}

	const Xs: number[][] = X.map((row) => row.map((v, j) => v / scale[j]));
	const { XtX, XtY } = buildNormalEquations(Xs, Y, n, k);
	for (let i = 0; i < k; i++) XtX[i][i] += lambda;

	let L = 0;
	for (let i = 0; i < k; i++) {
		let row = 0;
		for (let j = 0; j < k; j++) row += Math.abs(XtX[i][j]);
		if (row > L) L = row;
	}
	if (L === 0) return new Array(k).fill(0);
	const step = 1 / L;

	const beta = new Array(k).fill(0);
	for (let it = 0; it < maxIter; it++) {
		const grad = matMulVec(XtX, beta, k, k);
		let maxDelta = 0;
		for (let i = 0; i < k; i++) {
			const next = Math.max(0, beta[i] - step * (grad[i] - XtY[i]));
			const d = Math.abs(next - beta[i]);
			if (d > maxDelta) maxDelta = d;
			beta[i] = next;
		}
		if (maxDelta < 1e-6) break;
	}

	return beta.map((b, j) => b / scale[j]);
}
