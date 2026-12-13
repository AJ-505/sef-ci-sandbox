import type {
	RiskType,
	Severity,
	SignalDomain,
	SupportUnit,
} from "@convex/constants";

export const RISK_CHIP: Record<Severity, string> = {
	low: "bg-risk-low-soft text-risk-low",
	medium: "bg-risk-medium-soft text-risk-medium",
	high: "bg-risk-high-soft text-risk-high",
	critical: "bg-risk-critical-soft text-risk-critical",
};

export const RISK_TEXT: Record<Severity, string> = {
	low: "text-risk-low",
	medium: "text-risk-medium",
	high: "text-risk-high",
	critical: "text-risk-critical",
};

export const RISK_BG: Record<Severity, string> = {
	low: "bg-risk-low",
	medium: "bg-risk-medium",
	high: "bg-risk-high",
	critical: "bg-risk-critical",
};

export const RISK_STROKE: Record<Severity, string> = {
	low: "stroke-risk-low",
	medium: "stroke-risk-medium",
	high: "stroke-risk-high",
	critical: "stroke-risk-critical",
};

export const DOMAIN_COLOR_VAR: Record<SignalDomain, string> = {
	academic: "var(--tone-cobalt)",
	engagement: "var(--tone-cyan)",
	wellbeing: "var(--tone-sun)",
	support: "var(--tone-indigo)",
	financial: "var(--tone-ember)",
	residence: "var(--tone-azure)",
	co_curricular: "var(--tone-lilac)",
};

export const RISK_COLOR_VAR: Record<RiskType, string> = {
	attendance: "var(--tone-cobalt)",
	academic: "var(--tone-azure)",
	wellbeing: "var(--tone-sun)",
	financial: "var(--tone-ember)",
	residence: "var(--tone-lilac)",
	engagement: "var(--tone-cyan)",
};

export const UNIT_COLOR_VAR: Record<SupportUnit, string> = {
	guidance_counselling: "var(--tone-periwinkle)",
	medical_centre: "var(--tone-coral)",
	residence_life: "var(--tone-azure)",
	academic_support: "var(--tone-cobalt)",
	mentoring: "var(--tone-sky)",
	student_affairs: "var(--tone-indigo)",
	finance: "var(--tone-sun)",
};
