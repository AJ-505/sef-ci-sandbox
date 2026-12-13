export const OFFICE_ZONE = "Africa/Lagos";

const OFFSET = 3_600_000;

export function officeMonthStart(timestamp: number, monthsBack = 0): number {
	const shifted = new Date(timestamp + OFFSET);
	return (
		Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() - monthsBack, 1) -
		OFFSET
	);
}

const DAY = 86_400_000;

export function officeDayStart(timestamp: number): number {
	return Math.floor((timestamp + OFFSET) / DAY) * DAY - OFFSET;
}

export function officeToday(): number {
	return officeDayStart(Date.now());
}
