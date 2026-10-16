import { ConvexError } from "convex/values";

export function errorText(error: unknown) {
	if (error instanceof ConvexError && typeof error.data === "string")
		return error.data;
	return "Something went wrong. Please try again.";
}
