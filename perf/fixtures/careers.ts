import type { Id } from "@convex/_generated/dataModel";
import type { Careers } from "@/careers/CareersPage";

const DATA: Careers = {
	average: 55,
	bands: [
		{
			band: "ahead",
			count: 92,
			label: "Ahead of peers",
		},
		{
			band: "on_track",
			count: 91,
			label: "On track",
		},
		{
			band: "nudge",
			count: 49,
			label: "Needs a nudge",
		},
		{
			band: "support",
			count: 68,
			label: "Needs support",
		},
	],
	bySchool: [
		{
			average: 56,
			placed: 0.15789473684210525,
			school: "School of Management and Social Sciences",
			students: 93,
		},
		{
			average: 55,
			placed: 0.3958333333333333,
			school: "School of Media and Communication",
			students: 85,
		},
		{
			average: 54,
			placed: 0.16666666666666666,
			school: "School of Science and Technology",
			students: 122,
		},
	],
	byYear: [
		{
			average: 44,
			cvReady: 0.38095238095238093,
			expected: 40,
			experience: 0,
			placed: 0,
			students: 63,
			year: 2,
		},
		{
			average: 53,
			cvReady: 0.45,
			expected: 52,
			experience: 0.7,
			placed: 0,
			students: 60,
			year: 3,
		},
		{
			average: 59,
			cvReady: 0.46621621621621623,
			expected: 62,
			experience: 0.9797297297297297,
			placed: 0.25,
			students: 148,
			year: 4,
		},
		{
			average: 59,
			cvReady: 0.3793103448275862,
			expected: 66,
			experience: 1,
			placed: 0.10344827586206896,
			students: 29,
			year: 5,
		},
	],
	dimensions: [
		{
			key: "academic",
			label: "Academic standing",
			score: 65,
		},
		{
			key: "experience",
			label: "Work experience",
			score: 55,
		},
		{
			key: "leadership",
			label: "Leadership",
			score: 30,
		},
		{
			key: "service",
			label: "Service",
			score: 58,
		},
		{
			key: "readiness",
			label: "Career readiness",
			score: 57,
		},
		{
			key: "network",
			label: "Network",
			score: 59,
		},
	],
	eligible: 237,
	employers: [
		{
			name: "Flutterwave",
			students: 23,
		},
		{
			name: "Channels Television",
			students: 22,
		},
		{
			name: "Access Bank",
			students: 16,
		},
		{
			name: "MTN Nigeria",
			students: 13,
		},
		{
			name: "Moniepoint",
			students: 12,
		},
		{
			name: "PwC Nigeria",
			students: 10,
		},
		{
			name: "Stanbic IBTC",
			students: 10,
		},
		{
			name: "Andela",
			students: 9,
		},
		{
			name: "GTCO",
			students: 9,
		},
		{
			name: "Paystack",
			students: 9,
		},
	],
	events: [
		{
			_id: "n57at3mm8gx77zwev4bdtbxgkd8kz6p8" as Id<"studentEvents">,
			capacity: 200,
			host: "Entrepreneurship Club",
			location: "Enterprise Development Centre",
			registered: 158,
			startsAt: 1797880330381,
			title: "Entrepreneurship Pitch Night",
		},
		{
			_id: "n571e52namnbfxxyfnv7khty8d8kzhp9" as Id<"studentEvents">,
			capacity: 600,
			host: "Career Services",
			location: "Lagos Business School",
			registered: 355,
			startsAt: 1798830730381,
			title: "PAU Career Fair",
		},
		{
			_id: "n574h1hjqhk8sr3xye3xvjbb618kyk94" as Id<"studentEvents">,
			capacity: 150,
			host: "Tech-Innovation Club",
			location: "Innovation Lab",
			registered: 87,
			startsAt: 1799176330381,
			title: "Tech-Innovation Hackathon",
		},
	],
	finalYears: 177,
	histogram: [0, 7, 19, 40, 45, 58, 64, 49, 16, 2],
	milestones: [
		{
			count: 132,
			stage: "CV started",
		},
		{
			count: 80,
			stage: "CV reviewed",
		},
		{
			count: 122,
			stage: "Applied",
		},
		{
			count: 138,
			stage: "Interview practice",
		},
		{
			count: 40,
			stage: "Job offer",
		},
	],
	nudges: [
		{
			_id: "n97fnwv902tqm5cypt9qbjmfb98kycb7" as Id<"students">,
			band: "support",
			expected: 62,
			fullName: "John Okafor",
			index: 17,
			programme: "B.Sc Data Science",
			steps: [
				{
					key: "academic",
					text: "Book an academic support session. A CGPA above 3.50 keeps a Second Class Upper in reach.",
				},
				{
					key: "readiness",
					text: "Start a CV with the Career Services template.",
				},
			],
			yearOfStudy: 4,
		},
		{
			_id: "n97b8ngpv11afgar0sx7rn22ss8kzrq4" as Id<"students">,
			band: "support",
			expected: 62,
			fullName: "Temilade Ezeani",
			index: 24,
			programme: "B.Sc Business Administration",
			steps: [
				{
					key: "academic",
					text: "Book an academic support session. A CGPA above 3.50 keeps a Second Class Upper in reach.",
				},
				{
					key: "readiness",
					text: "Start a CV with the Career Services template.",
				},
			],
			yearOfStudy: 4,
		},
		{
			_id: "n978shb66pa0zksqtt03j9atnd8kznpn" as Id<"students">,
			band: "support",
			expected: 62,
			fullName: "Halima Ali",
			index: 28,
			programme: "B.Sc Economics",
			steps: [
				{
					key: "academic",
					text: "Book an academic support session. A CGPA above 3.50 keeps a Second Class Upper in reach.",
				},
				{
					key: "leadership",
					text: "Take an executive role in a club, or stand for class representative.",
				},
			],
			yearOfStudy: 4,
		},
		{
			_id: "n973t3wxs3hech57gexhe6747s8kyyzm" as Id<"students">,
			band: "support",
			expected: 62,
			fullName: "Esther Adeleke",
			index: 28,
			programme: "B.Sc Mass Communication",
			steps: [
				{
					key: "academic",
					text: "Book an academic support session. A CGPA above 3.50 keeps a Second Class Upper in reach.",
				},
				{
					key: "leadership",
					text: "Take an executive role in a club, or stand for class representative.",
				},
			],
			yearOfStudy: 4,
		},
		{
			_id: "n9799pse62vkjc46kq4mn5djd98kyq5v" as Id<"students">,
			band: "support",
			expected: 52,
			fullName: "Michael Okafor",
			index: 18,
			programme: "B.Eng Electrical and Electronic Engineering",
			steps: [
				{
					key: "experience",
					text: "Secure a SIWES placement. Career Services has open slots with Flutterwave.",
				},
				{
					key: "readiness",
					text: "Book a CV review with Career Services.",
				},
			],
			yearOfStudy: 3,
		},
		{
			_id: "n975n9w6snn7s637k0n94vjxa98kycq6" as Id<"students">,
			band: "support",
			expected: 62,
			fullName: "Chiamaka Khan",
			index: 29,
			programme: "B.Sc Business Administration",
			steps: [
				{
					key: "academic",
					text: "Book an academic support session. A CGPA above 3.50 keeps a Second Class Upper in reach.",
				},
				{
					key: "leadership",
					text: "Take an executive role in a club, or stand for class representative.",
				},
			],
			yearOfStudy: 4,
		},
		{
			_id: "n974pb4bdx0fc7xk48vpjk4h0n8kz9bd" as Id<"students">,
			band: "support",
			expected: 66,
			fullName: "Nneka Fashola",
			index: 33,
			programme: "B.Eng Mechanical Engineering",
			steps: [
				{
					key: "leadership",
					text: "Take an executive role in a club, or stand for class representative.",
				},
				{
					key: "experience",
					text: "Apply for a holiday internship, or a work-study placement on campus.",
				},
			],
			yearOfStudy: 5,
		},
		{
			_id: "n97eqpc7mcn756qe7d53hs6e358ky8kr" as Id<"students">,
			band: "support",
			expected: 62,
			fullName: "Adaeze Cohen",
			index: 29,
			programme: "B.Sc Strategic Communication",
			steps: [
				{
					key: "academic",
					text: "Book an academic support session. A CGPA above 3.50 keeps a Second Class Upper in reach.",
				},
				{
					key: "readiness",
					text: "Start a CV with the Career Services template.",
				},
			],
			yearOfStudy: 4,
		},
	],
	siwes: [
		{
			count: 21,
			status: "seeking",
		},
		{
			count: 52,
			status: "confirmed",
		},
		{
			count: 164,
			status: "completed",
		},
	],
	students: 300,
	unreviewed: 47,
};

export function careersFixture(): Careers {
	return DATA;
}
