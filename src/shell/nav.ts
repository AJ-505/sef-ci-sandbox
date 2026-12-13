import type { Icon } from "@phosphor-icons/react";
import {
	Bell,
	Briefcase,
	Buildings,
	ChartLineUp,
	ClipboardText,
	FileArrowUp,
	FileText,
	HandHeart,
	Handshake,
	House,
	Megaphone,
	NotePencil,
	PlugsConnected,
	Pulse,
	Tray,
	Users,
	Waves,
} from "@phosphor-icons/react";

export type Page = {
	to: string;
	label: string;
	hint: string;
	icon: Icon;
	count?: "desk" | "unread";
};

export const TABS: Page[] = [
	{
		to: "/",
		label: "Pulse",
		hint: "Every touchpoint at a glance",
		icon: Pulse,
	},
	{
		to: "/students",
		label: "Students",
		hint: "Every student and their journey",
		icon: Users,
	},
	{
		to: "/careers",
		label: "Careers",
		hint: "Employability and placements",
		icon: Briefcase,
	},
	{
		to: "/issues",
		label: "Issues",
		hint: "Concerns being handled",
		icon: Tray,
		count: "desk",
	},
	{
		to: "/inbox",
		label: "Inbox",
		hint: "What came back to you",
		icon: Bell,
		count: "unread",
	},
	{
		to: "/log",
		label: "Record",
		hint: "Write down a visit or note",
		icon: NotePencil,
	},
	{
		to: "/reports",
		label: "Reports",
		hint: "Printable summaries",
		icon: FileText,
	},
	{
		to: "/touchpoints",
		label: "Touchpoints",
		hint: "Where records come from",
		icon: Waves,
	},
];

export const MORE: Page[] = [
	{
		to: "/assignment",
		label: "Assign work",
		hint: "Give waiting issues to officers",
		icon: ClipboardText,
	},
	{
		to: "/sources",
		label: "Forms and sources",
		hint: "Connected forms and feeds",
		icon: PlugsConnected,
	},
	{
		to: "/import",
		label: "Bring in a file",
		hint: "Upload a spreadsheet",
		icon: FileArrowUp,
	},
	{
		to: "/mentorship",
		label: "Mentorship",
		hint: "Mentors and requests",
		icon: Handshake,
	},
	{
		to: "/residence",
		label: "Residence life",
		hint: "Halls, rooms and repairs",
		icon: House,
	},
	{
		to: "/student-life",
		label: "Student life",
		hint: "Clubs, events and elections",
		icon: Megaphone,
	},
	{
		to: "/schools",
		label: "Schools",
		hint: "Each school side by side",
		icon: Buildings,
	},
	{
		to: "/analytics",
		label: "Trends",
		hint: "Patterns over months",
		icon: ChartLineUp,
	},
	{
		to: "/support",
		label: "Support given",
		hint: "Actions and outcomes",
		icon: HandHeart,
	},
];

export const PAGES: Page[] = [...TABS, ...MORE];

export const MORE_SLOT = TABS.length;

export function slotOf(pathname: string): number {
	const tab = TABS.findIndex((page) =>
		page.to === "/" ? pathname === "/" : pathname.startsWith(page.to),
	);
	if (tab >= 0) return tab;
	return MORE.some((page) => pathname.startsWith(page.to)) ? MORE_SLOT : -1;
}

export function pageOf(pathname: string): Page | undefined {
	return PAGES.find((page) =>
		page.to === "/" ? pathname === "/" : pathname.startsWith(page.to),
	);
}

export function depthOf(pathname: string): number {
	return pathname.split("/").filter(Boolean).length;
}

export function transitionTypes({
	fromLocation,
	toLocation,
	pathChanged,
}: {
	fromLocation?: { pathname: string };
	toLocation: { pathname: string };
	pathChanged: boolean;
}): string[] | false {
	if (!fromLocation || !pathChanged) return false;
	const from = slotOf(fromLocation.pathname);
	const to = slotOf(toLocation.pathname);
	if (from === to) {
		return [
			depthOf(toLocation.pathname) >= depthOf(fromLocation.pathname)
				? "deeper"
				: "shallower",
		];
	}
	return [to > from ? "forward" : "back"];
}
