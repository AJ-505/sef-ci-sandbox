import type { Id, TableNames } from "@convex/_generated/dataModel";
import { notFound } from "@tanstack/react-router";

export function idParam<K extends string, T extends TableNames>(
	key: K,
	_table: T,
) {
	return {
		parse: (raw: Record<K, string>) =>
			({ [key]: raw[key] }) as Record<K, Id<T>>,
		stringify: (params: Record<K, Id<T>>) =>
			({ [key]: String(params[key]) }) as Record<K, string>,
	};
}

export function keyParam<K extends string, V extends string>(
	key: K,
	allowed: ReadonlyArray<V>,
) {
	return {
		parse: (raw: Record<K, string>) => {
			const value = allowed.find((each) => each === raw[key]);
			if (!value) throw notFound();
			return { [key]: value } as Record<K, V>;
		},
		stringify: (params: Record<K, V>) =>
			({ [key]: String(params[key]) }) as Record<K, string>,
	};
}
