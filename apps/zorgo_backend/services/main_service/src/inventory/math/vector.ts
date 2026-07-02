import { VECTOR_SIZE } from "../utils";

export { VECTOR_SIZE };

export const EMA_ALPHA = 0.25;
export const OUTLIER_MULT = 5;
const WARMUP = 4;

export function emptyVector() {
	return {
		vector: new Array(VECTOR_SIZE).fill(0) as number[],
		sampleCounts: new Array(VECTOR_SIZE).fill(0) as number[],
	};
}

export function updateSlot(
	vector: number[],
	counts: number[],
	slot: number,
	obs: number,
	alpha = EMA_ALPHA,
	outlierMult = OUTLIER_MULT,
) {
	const v = [...vector];
	const c = [...counts];
	const prior = v[slot];
	const n = c[slot];

	let clipped = obs;
	let clamped = false;
	if (n > 0 && prior > 0 && obs > prior * outlierMult) {
		clipped = prior * outlierMult;
		clamped = true;
	}

	let next: number;
	if (n === 0) next = clipped;
	else if (n < WARMUP) next = prior + (clipped - prior) / (n + 1);
	else next = (1 - alpha) * prior + alpha * clipped;

	v[slot] = next;
	c[slot] = n + 1;
	return { vector: v, sampleCounts: c, writtenValue: next, clamped };
}

export function walkForward(
	stock: number,
	vector: number[] | undefined,
	startSlot: number,
	maxBlocks: number = VECTOR_SIZE * 4,
): number | null {
	if (!vector || vector.length !== VECTOR_SIZE) return null;
	if (stock <= 0) return 0;

	let s = stock;
	let b = 0;
	while (s > 0 && b < maxBlocks) {
		s -= vector[(startSlot + 1 + b) % VECTOR_SIZE];
		b++;
	}
	return s > 0 ? null : b * 0.5;
}
