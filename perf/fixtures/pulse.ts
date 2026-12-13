import { FEED_TOUCHPOINTS } from "@convex/feeds";
import type { Id } from "@convex/_generated/dataModel";
import type { Pulse } from "@/overview/Orbit";
import { random, severity } from "./random";

const STUDENTS = 300;
const WEEKS = 12;
const SCHOOLS = ["Business School", "Science and Technology", "Media and Communication", "Humanities", "Law"];

export function pulseFixture(students = STUDENTS): Pulse {
	const next = random(42);
	const roster = Array.from({ length: students }, (_, index) => ({
		_id: `student${index}` as Id<"students">,
		fullName: `Student ${index + 1}`,
		school: SCHOOLS[index % SCHOOLS.length],
		yearOfStudy: 1 + (index % 5),
		risk: severity(next()),
		employability: Math.round(20 + next() * 75),
	}));
	const touchpoints = FEED_TOUCHPOINTS.map((key, slot) => {
		const scale = 40 + (slot % 5) * 90 + next() * 300;
		const weekly = Array.from({ length: WEEKS }, (_, week) => Math.round(scale * (0.4 + 0.6 * (week / WEEKS)) * (0.7 + next() * 0.6)));
		const share = 0.15 + next() * 0.8;
		const touched = roster.flatMap((_, index) => (next() < share ? [index] : []));
		return {
			key,
			contacts: weekly.reduce((sum, value) => sum + value, 0),
			weekly,
			students: touched.length,
			touched,
			change: Math.round((next() - 0.5) * 60),
			records30: Math.round(next() * 40),
			flagged30: Math.round(next() * 6),
		};
	});
	return {
		day: Date.UTC(2026, 11, 12),
		week: 14,
		students: roster,
		touchpoints,
		employability: { average: 58, onTrack: 171, finalYears: 60, finalYearsPlaced: 22 },
	};
}
