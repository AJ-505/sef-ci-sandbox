import type { api } from "@convex/_generated/api";
import { useConvexMutation } from "@convex-dev/react-query";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import type { FunctionReturnType } from "convex/server";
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

export async function signInAs(staffId: string) {
	const response = await fetch(
		`${import.meta.env.VITE_CONVEX_URL}/api/mutation`,
		{
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				path: "session:signIn",
				args: { staffId },
				format: "json",
			}),
		},
	);
	const payload = (await response.json()) as {
		status: string;
		value?: string | null;
		errorMessage?: string;
	};
	if (payload.status !== "success" || !payload.value)
		throw new Error(payload.errorMessage ?? "That person is not available.");
	writeToken(payload.value);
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

export function firstName(fullName: string) {
	const parts = fullName.replace(/^(Prof|Dr|Mrs|Mr|Ms)\.\s+/, "").split(" ");
	return parts[0];
}
