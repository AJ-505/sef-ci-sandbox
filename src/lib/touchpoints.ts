import type { SignalDomain, TouchpointKey } from "@convex/constants";
import { FEED_TOUCHPOINTS } from "@convex/feeds";
import type { Icon } from "@phosphor-icons/react";
import {
	Bed,
	Briefcase,
	ChartBar,
	ChatsCircle,
	Church,
	FirstAidKit,
	Gavel,
	GraduationCap,
	HandHeart,
	Handshake,
	IdentificationBadge,
	PaintBrush,
	SoccerBall,
	Timer,
	UsersThree,
} from "@phosphor-icons/react";

export const TOUCHPOINT_ICON: Record<TouchpointKey, Icon> = {
	sis: GraduationCap,
	student_affairs: IdentificationBadge,
	guidance_counselling: ChatsCircle,
	medical_centre: FirstAidKit,
	chaplaincy: Church,
	residence_life: Bed,
	student_clubs: UsersThree,
	student_council: Gavel,
	sports_rec: SoccerBall,
	work_study: Timer,
	community_service: HandHeart,
	mentoring: Handshake,
	museum_arts: PaintBrush,
	feedback_surveys: ChartBar,
	careers: Briefcase,
};

export const TOUCHPOINT_TONE: Record<TouchpointKey, string> = {
	sis: "cobalt",
	student_affairs: "indigo",
	guidance_counselling: "periwinkle",
	medical_centre: "coral",
	chaplaincy: "lilac",
	residence_life: "azure",
	student_clubs: "cyan",
	student_council: "royal",
	sports_rec: "teal",
	work_study: "navy",
	community_service: "mint",
	mentoring: "sky",
	museum_arts: "rose",
	feedback_surveys: "slate",
	careers: "sun",
};

export function touchpointColor(key: TouchpointKey): string {
	return `var(--tone-${TOUCHPOINT_TONE[key]})`;
}

export const TOUCHPOINT_GROUP: Record<TouchpointKey, SignalDomain> = {
	sis: "academic",
	student_affairs: "support",
	medical_centre: "wellbeing",
	guidance_counselling: "wellbeing",
	chaplaincy: "wellbeing",
	museum_arts: "co_curricular",
	residence_life: "residence",
	student_clubs: "co_curricular",
	student_council: "engagement",
	sports_rec: "engagement",
	work_study: "financial",
	community_service: "co_curricular",
	mentoring: "support",
	feedback_surveys: "engagement",
	careers: "co_curricular",
};

export function touchpointSearch(search: Record<string, unknown>): { tp?: TouchpointKey } {
	const key = search.tp as TouchpointKey;
	return FEED_TOUCHPOINTS.includes(key) ? { tp: key } : {};
}
