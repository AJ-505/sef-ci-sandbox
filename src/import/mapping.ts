export type ColumnMapping = {
	numberColumn: string;
	percentColumn: string;
	attendedColumn: string;
	totalColumn: string;
};

export const NO_COLUMNS: ColumnMapping = {
	numberColumn: "",
	percentColumn: "",
	attendedColumn: "",
	totalColumn: "",
};

export function sameMapping(
	left: ColumnMapping,
	right: ColumnMapping,
): boolean {
	return (
		left.numberColumn === right.numberColumn &&
		left.percentColumn === right.percentColumn &&
		left.attendedColumn === right.attendedColumn &&
		left.totalColumn === right.totalColumn
	);
}

/**
 * A preview only speaks for the columns it was made with. If a column has
 * changed since then, what the person looked at is not what would be saved,
 * so the preview no longer counts.
 */
export function previewIsCurrent(
	previewMapping: ColumnMapping | null,
	columns: ColumnMapping,
): boolean {
	return previewMapping !== null && sameMapping(previewMapping, columns);
}
