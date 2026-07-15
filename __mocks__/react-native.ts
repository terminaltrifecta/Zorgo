// ponytail: minimal stub for tests — only Platform.OS/select are used as values by printer code
export const Platform = {
	OS: "android",
	select: (obj: Record<string, unknown>) => obj.android ?? obj.default,
};
