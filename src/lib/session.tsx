import type { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { useConvexAction, useConvexMutation } from "@convex-dev/react-query";
import {
	type UseSuspenseQueryOptions,
	useMutation,
	useQuery,
	useSuspenseQuery,
} from "@tanstack/react-query";
import type {
	FunctionArgs,
	FunctionReference,
	FunctionReturnType,
	OptionalRestArgs,
} from "convex/server";
import { ConvexError } from "convex/values";
import {
	createContext,
	useContext,
	useEffect,
	useMemo,
	useSyncExternalStore,
} from "react";
import { api as convexApi, convexQuery } from "@/lib/queries";

const STORAGE_KEY = "sef-session";
const listeners = new Set<() => void>();

export type StaffLayer = "vc" | "director" | "officer";

export type Actor = NonNullable<FunctionReturnType<typeof api.session.whoami>>;

export type Staff = FunctionReturnType<typeof convexApi.issues.staff>[number];

type SessionValue = {
	actor: Actor;
	token: string;
	signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

function readToken() {
	try {
		return localStorage.getItem(STORAGE_KEY);
	} catch {
		return null;
	}
}

function writeToken(token: string | null) {
	try {
		if (token) localStorage.setItem(STORAGE_KEY, token);
		else localStorage.removeItem(STORAGE_KEY);
	} catch {}
	for (const listener of listeners) listener();
}

export function useSessionToken(): string | null | undefined {
	return useSyncExternalStore(subscribe, readToken, () => undefined);
}

export function useSignIn() {
	const signIn = useConvexMutation(convexApi.session.signIn);
	return async (staffId: Id<"staff">) => {
		const token = await signIn({ staffId });
		if (!token) throw new ConvexError("Sign in with a profile is turned off.");
		writeToken(token);
	};
}

export function signOutOfSession() {
	writeToken(null);
}

export function SessionGate({
	children,
	signedOut,
}: {
	children: React.ReactNode;
	signedOut: React.ReactNode;
}) {
	const token = useSessionToken();
	if (token === undefined) return <Booting />;
	if (token) return <SignedIn token={token}>{children}</SignedIn>;
	return <>{signedOut}</>;
}

function SignedIn({
	token,
	children,
}: {
	token: string;
	children: React.ReactNode;
}) {
	const { data: actor } = useSuspenseQuery(
		convexQuery(convexApi.session.whoami, { token }),
	);
	const signOut = useMutation({
		mutationFn: useConvexMutation(convexApi.session.signOut),
	});

	useEffect(() => {
		if (!actor) signOutOfSession();
	}, [actor]);

	const value = useMemo<SessionValue | null>(() => {
		if (!actor) return null;
		return {
			actor,
			token,
			signOut: async () => {
				writeToken(null);
				try {
					await signOut.mutateAsync({ token });
				} catch {}
			},
		};
	}, [actor, token, signOut]);

	if (!value) return <Booting />;
	return (
		<SessionContext.Provider value={value}>{children}</SessionContext.Provider>
	);
}

function Booting() {
	return (
		<div className="flex min-h-[100dvh] items-center justify-center bg-surface">
			<div className="flex flex-col items-center gap-3">
				<img src="/pau-logo.png" alt="" className="h-10 w-auto" />
				<p className="text-sm text-muted">Opening the platform</p>
			</div>
		</div>
	);
}

export function useActor(): SessionValue {
	const value = useContext(SessionContext);
	if (!value) throw new Error("Sign in before you open the platform.");
	return value;
}

type StaffFunction<Kind extends "query" | "mutation" | "action"> =
	FunctionReference<Kind, "public", { token: string }>;

type StaffArgs<F extends StaffFunction<"query" | "mutation" | "action">> = Omit<
	FunctionArgs<F>,
	"token"
>;

type StaffQueryOptions<Q extends StaffFunction<"query">> = Pick<
	UseSuspenseQueryOptions<
		FunctionReturnType<Q>,
		Error,
		FunctionReturnType<Q>,
		["convexQuery", Q, FunctionArgs<Q>]
	>,
	"queryKey" | "queryFn" | "staleTime"
>;

function withToken<F extends StaffFunction<"query" | "mutation" | "action">>(
	args: StaffArgs<F>,
	token: string,
) {
	return { ...args, token } as FunctionArgs<F>;
}

function callArgs<F extends StaffFunction<"mutation" | "action">>(
	args: StaffArgs<F>,
	token: string,
) {
	return [withToken<F>(args, token)] as OptionalRestArgs<F>;
}

export function useStaffQueryOptions<Q extends StaffFunction<"query">>(
	query: Q,
	args: StaffArgs<Q>,
): StaffQueryOptions<Q> {
	const { token } = useActor();
	const options = convexQuery as (
		query: Q,
		args: FunctionArgs<Q>,
	) => StaffQueryOptions<Q>;
	return options(query, withToken<Q>(args, token));
}

export function useStaffQuery<Q extends StaffFunction<"query">>(
	query: Q,
	args: StaffArgs<Q>,
) {
	return useSuspenseQuery(useStaffQueryOptions(query, args));
}

export function useStaffQueryWhen<Q extends StaffFunction<"query">>(
	query: Q,
	args: StaffArgs<Q>,
	enabled: boolean,
) {
	return useQuery({ ...useStaffQueryOptions(query, args), enabled });
}

export function useStaffMutation<M extends StaffFunction<"mutation">>(
	mutation: M,
) {
	const { token } = useActor();
	const run = useConvexMutation(mutation);
	return (args: StaffArgs<M>) => run(...callArgs<M>(args, token));
}

export function useStaffAction<A extends StaffFunction<"action">>(action: A) {
	const { token } = useActor();
	const run = useConvexAction(action);
	return (args: StaffArgs<A>) => run(...callArgs<A>(args, token));
}

export function firstName(fullName: string) {
	const parts = fullName.replace(/^(Prof|Dr|Mrs|Mr|Ms)\.\s+/, "").split(" ");
	return parts[0];
}
