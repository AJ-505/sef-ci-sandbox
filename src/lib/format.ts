import { OFFICE_ZONE } from "@/lib/time";

const MONTH_NAMES = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];

const compact = new Intl.NumberFormat("en", {
	notation: "compact",
	maximumFractionDigits: 1,
});
const decimal = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

export function formatNumber(value: number): string {
	return whole.format(value);
}

export function formatCount(value: number, noun: string): string {
	return `${whole.format(value)} ${value === 1 ? noun : `${noun}s`}`;
}

export function distinctPhrases(phrases: string[]): string[] {
	return [...new Set(phrases)].filter((phrase) => !phrases.some((other) => other !== phrase && other.includes(phrase)));
}

export function formatCompact(value: number): string {
	return value < 1000 ? whole.format(value) : compact.format(value);
}

export function formatDecimal(value: number): string {
	return decimal.format(value);
}

export function formatPercent(value: number, digits = 0): string {
	return `${(value * 100).toFixed(digits)}%`;
}

export function formatDate(timestamp: number): string {
	return new Date(timestamp).toLocaleDateString("en-GB", {
		day: "2-digit",
		month: "short",
		year: "numeric",
		timeZone: OFFICE_ZONE,
	});
}

export function formatShortDate(timestamp: number): string {
	return new Date(timestamp).toLocaleDateString("en-GB", {
		day: "2-digit",
		month: "short",
		timeZone: OFFICE_ZONE,
	});
}

export function formatMonth(month: string): string {
	const index = Number(month.split("-")[1]);
	return MONTH_NAMES[index - 1] ?? month;
}

export function relativeTime(timestamp: number): string {
	const diff = Date.now() - timestamp;
	const days = Math.floor(diff / 86_400_000);
	if (days <= 0) return "Today";
	if (days === 1) return "Yesterday";
	if (days < 30) return `${days} days ago`;
	const months = Math.floor(days / 30);
	if (months === 1) return "1 month ago";
	if (months < 12) return `${months} months ago`;
	const years = Math.floor(months / 12);
	return years === 1 ? "1 year ago" : `${years} years ago`;
}

export function initials(name: string): string {
	const parts = name.trim().split(/\s+/);
	if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
	return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
