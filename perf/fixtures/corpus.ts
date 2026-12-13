import type { RiskType, StaffLayer, SupportUnit } from "@convex/constants";
import type { Id } from "@convex/_generated/dataModel";
import type { Corpus } from "@/shell/Palette";
import { pick, random, severity } from "./random";

const FIRST = ["Ada", "Chidi", "Tobi", "Ngozi", "Emeka", "Funke", "Ifeoma", "Kunle", "Amaka", "Segun", "Zainab", "Obinna", "Yetunde", "Ibrahim", "Chiamaka", "Tunde"];
const LAST = ["Okafor", "Adeyemi", "Balogun", "Eze", "Nwosu", "Okonkwo", "Bello", "Afolabi", "Obi", "Adebayo", "Umeh", "Lawal", "Ogunleye", "Ihejirika"];
const PROGRAMMES = ["Accounting", "Computer Science", "Mass Communication", "Economics", "Philosophy", "Law", "Electrical Engineering", "Business Administration"];
const SCHOOLS = ["Business School", "Science and Technology", "Media and Communication", "Humanities", "Law"];
const FACTS = ["Hall: Faith", "Hall: Hope", "Club: Debate", "Club: Robotics", "Chaplaincy: Thursday mass", "Clinic: Malaria follow-up", "Bursary: Instalment plan", "Internship: Access Bank", "Mentor: Dr. Ajayi", "Sport: Football"];
const TYPES: RiskType[] = ["attendance", "academic", "wellbeing", "financial", "residence", "engagement"];
const LAYERS: StaffLayer[] = ["vc", "director", "officer"];
const UNITS: SupportUnit[] = ["guidance_counselling", "medical_centre", "residence_life", "academic_support", "mentoring", "student_affairs", "finance"];

export function corpusFixture(students = 3000): Corpus {
	const next = random(7);
	const roster = Array.from({ length: students }, (_, index) => ({
		_id: `student${index}` as Id<"students">,
		fullName: `${pick(next, FIRST)} ${pick(next, LAST)}`,
		studentNumber: `PAU/${21 + (index % 5)}/${String(index).padStart(5, "0")}`,
		programme: pick(next, PROGRAMMES),
		school: pick(next, SCHOOLS),
		yearOfStudy: 1 + (index % 5),
		risk: severity(next()),
		facts: Array.from({ length: 4 }, () => pick(next, FACTS)),
	}));
	const issues = Array.from({ length: 240 }, (_, index) => {
		const student = pick(next, roster);
		const type = pick(next, TYPES);
		return {
			_id: `alert${index}` as Id<"alerts">,
			summary: `${type[0].toUpperCase()}${type.slice(1)} concern for ${student.fullName}`,
			severity: severity(next()),
			layer: pick(next, LAYERS),
			type,
			studentName: student.fullName,
		};
	});
	const staff = Array.from({ length: 80 }, (_, index) => ({
		_id: `staff${index}` as Id<"staff">,
		fullName: `${pick(next, FIRST)} ${pick(next, LAST)}`,
		title: "Student Affairs Officer",
		layer: pick(next, LAYERS),
		unit: index % 4 === 0 ? null : pick(next, UNITS),
	}));
	return { students: roster, issues, staff };
}
