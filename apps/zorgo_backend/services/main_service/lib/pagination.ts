export type PagedResult<T> = {
	rows: T[];
	total: number;
	page: number;
	pageSize: number;
};

export async function paginate<T>(
	page: number,
	pageSize: number,
	fetchRows: (limit: number, offset: number) => Promise<T[]>,
	fetchTotal: () => Promise<number>,
): Promise<PagedResult<T>> {
	const offset = (page - 1) * pageSize;
	const [rows, total] = await Promise.all([fetchRows(pageSize, offset), fetchTotal()]);
	return { rows, total, page, pageSize };
}
