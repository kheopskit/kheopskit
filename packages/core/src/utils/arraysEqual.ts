export const arraysEqual = <T extends string>(
	a: readonly T[],
	b: readonly T[],
): boolean => a.length === b.length && a.every((item, i) => item === b[i]);
