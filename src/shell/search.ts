export type Kind =
	| "page"
	| "touchpoint"
	| "student"
	| "issue"
	| "staff"
	| "action";

export type Entry<T = unknown> = {
	id: string;
	kind: Kind;
	title: string;
	detail: string;
	terms: string[];
	target: T;
	boost?: number;
};

export type Prepared<T = unknown> = Entry<T> & {
	lowerTitle: string;
	lowerDetail: string;
	lowerTerms: string[];
};

export type Hit<T = unknown> = {
	entry: Prepared<T>;
	score: number;
	marks: number[];
	because?: string;
};

type Match = { score: number; marks: number[] };

const FIELD_WEIGHT = { title: 1, detail: 0.62, term: 0.5 };

export function prepare<T>(entries: Entry<T>[]): Prepared<T>[] {
	return entries.map((entry) => ({
		...entry,
		lowerTitle: entry.title.toLowerCase(),
		lowerDetail: entry.detail.toLowerCase(),
		lowerTerms: entry.terms.map((term) => term.toLowerCase()),
	}));
}

function isBoundary(text: string, index: number): boolean {
	if (index === 0) return true;
	const before = text.charCodeAt(index - 1);
	const isLetterOrDigit =
		(before >= 97 && before <= 122) || (before >= 48 && before <= 57);
	return !isLetterOrDigit;
}

function range(start: number, length: number): number[] {
	return Array.from({ length }, (_, offset) => start + offset);
}

function substringMatch(token: string, text: string): Match | null {
	let index = text.indexOf(token);
	let best: Match | null = null;
	while (index !== -1) {
		const score =
			index === 0 ? 100 : isBoundary(text, index) ? 82 : 54 - index * 0.05;
		if (!best || score > best.score) {
			best = { score: score + token.length * 2, marks: range(index, token.length) };
		}
		if (index === 0) break;
		index = text.indexOf(token, index + 1);
	}
	return best;
}

function sequenceMatch(token: string, text: string): Match | null {
	const marks: number[] = [];
	let score = 0;
	let cursor = 0;
	let previous = -2;
	for (const char of token) {
		const index = text.indexOf(char, cursor);
		if (index === -1) return null;
		const together = index === previous + 1;
		score += together ? 6 : isBoundary(text, index) ? 5 : 1;
		score -= Math.min(4, (index - cursor) * 0.25);
		marks.push(index);
		previous = index;
		cursor = index + 1;
	}
	if (token.length > 1 && score < token.length * 2) return null;
	return { score: 12 + score, marks };
}

export function matchToken(token: string, text: string): Match | null {
	if (!token) return { score: 0, marks: [] };
	return substringMatch(token, text) ?? sequenceMatch(token, text);
}

function bestTerm(
	token: string,
	terms: string[],
): { score: number; index: number } | null {
	let best: { score: number; index: number } | null = null;
	terms.forEach((term, index) => {
		const match = substringMatch(token, term);
		if (match && (!best || match.score > best.score)) {
			best = { score: match.score, index };
		}
	});
	return best;
}

export function scoreEntry<T>(entry: Prepared<T>, tokens: string[]): Hit<T> | null {
	let total = 0;
	const marks: number[] = [];
	let because: string | undefined;
	for (const token of tokens) {
		const title = matchToken(token, entry.lowerTitle);
		const detail = substringMatch(token, entry.lowerDetail);
		const term = bestTerm(token, entry.lowerTerms);
		const options = [
			title ? title.score * FIELD_WEIGHT.title : 0,
			detail ? detail.score * FIELD_WEIGHT.detail : 0,
			term ? term.score * FIELD_WEIGHT.term : 0,
		];
		const best = Math.max(...options);
		if (best <= 0) return null;
		total += best;
		if (title && options[0] === best) marks.push(...title.marks);
		else if (term && options[2] === best && !because) {
			because = entry.terms[term.index];
		}
	}
	return {
		entry,
		score: total + (entry.boost ?? 0),
		marks: [...new Set(marks)].sort((a, b) => a - b),
		because,
	};
}

export function tokensOf(query: string): string[] {
	return query.toLowerCase().trim().split(/\s+/).filter(Boolean);
}

export function search<T>(
	entries: Prepared<T>[],
	query: string,
	limit = 40,
): Hit<T>[] {
	const tokens = tokensOf(query);
	if (tokens.length === 0) return [];
	const hits: Hit<T>[] = [];
	for (const entry of entries) {
		const hit = scoreEntry(entry, tokens);
		if (hit) hits.push(hit);
	}
	hits.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
	return hits.slice(0, limit);
}

export function groupHits<T>(
	hits: Hit<T>[],
	perKind: number,
): Array<{ kind: Kind; hits: Hit<T>[] }> {
	const groups = new Map<Kind, Hit<T>[]>();
	for (const hit of hits) {
		const list = groups.get(hit.entry.kind) ?? [];
		if (list.length < perKind) list.push(hit);
		groups.set(hit.entry.kind, list);
	}
	return [...groups.entries()]
		.map(([kind, list]) => ({ kind, hits: list }))
		.sort((a, b) => b.hits[0].score - a.hits[0].score);
}

export function splitMarks(
	text: string,
	marks: number[],
): Array<{ text: string; marked: boolean }> {
	if (marks.length === 0) return [{ text, marked: false }];
	const marked = new Set(marks);
	const parts: Array<{ text: string; marked: boolean }> = [];
	for (let index = 0; index < text.length; index++) {
		const isMarked = marked.has(index);
		const last = parts[parts.length - 1];
		if (last && last.marked === isMarked) last.text += text[index];
		else parts.push({ text: text[index], marked: isMarked });
	}
	return parts;
}
