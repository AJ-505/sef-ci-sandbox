import type { Id } from "@convex/_generated/dataModel";

function siteUrl() {
	const site = import.meta.env.VITE_CONVEX_SITE_URL as string | undefined;
	if (site) return site;
	const cloud = (import.meta.env.VITE_CONVEX_URL as string | undefined) ?? "";
	return cloud.replace(/\.convex\.cloud\/?$/, ".convex.site");
}

export function webhookUrl(sourceId: Id<"dataSources">) {
	return `${siteUrl()}/ingest/ms-forms?source=${sourceId}`;
}
