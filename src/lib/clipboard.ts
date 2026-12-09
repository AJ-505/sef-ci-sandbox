import { useState } from "react";

const SHOWN_FOR_MS = 1500;

export function useCopy() {
	const [copied, setCopied] = useState<string | null>(null);
	async function copy(value: string, key = "value") {
		try {
			await navigator.clipboard.writeText(value);
			setCopied(key);
			setTimeout(() => setCopied(null), SHOWN_FOR_MS);
		} catch {
			setCopied(null);
		}
	}
	return { copied, copy };
}
