import type {
	SignalDomain,
	SourceProvider,
	TouchpointKey,
} from "@convex/constants";
import {
	DOMAIN_LABELS,
	SIGNAL_DOMAINS,
	SOURCE_PROVIDER_DESCRIPTIONS,
	SOURCE_PROVIDER_LABELS,
	SOURCE_STATUS_LABELS,
	TOUCHPOINT_KEYS,
	TOUCHPOINT_LABELS,
} from "@convex/constants";
import { DEMO_TEMPLATES } from "@convex/demoForms";
import { useConvexAction, useConvexMutation } from "@convex-dev/react-query";
import {
	ArrowsClockwise,
	CheckCircle,
	CloudArrowDown,
	Copy,
	FileArrowUp,
	Lightning,
	PencilSimple,
	Plus,
	X,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { MetricCard } from "@/design-system/metrics";
import {
	Badge,
	Button,
	cx,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
	Select,
} from "@/design-system/ui";
import { formatCompact, formatPercent, relativeTime } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { useActor } from "@/lib/session";
import { PageBody, PageHeader } from "@/shell/AppShell";

const PROVIDER_ICON: Record<
	SourceProvider,
	React.ComponentType<{
		size?: number;
		weight?: "regular" | "fill" | "duotone";
		className?: string;
	}>
> = {
	microsoft_forms: CloudArrowDown,
	power_automate: Lightning,
	csv_upload: FileArrowUp,
	manual: PencilSimple,
};

export function SourcesPage() {
	const { data: summary } = useSuspenseQuery(
		convexQuery(api.dataSources.summary, {}),
	);
	const { data: sources } = useSuspenseQuery(
		convexQuery(api.dataSources.list, {}),
	);
	const [showConnect, setShowConnect] = useState(false);

	return (
		<>
			<PageHeader
				title="Forms and sources"
				description="Every form and feed that brings in student records. Each response is sorted for you."
				actions={
					<Button
						variant="primary"
						onClick={() => setShowConnect((value) => !value)}
					>
						<Plus size={15} weight="bold" />
						Connect a source
					</Button>
				}
			/>
			<PageBody className="flex flex-col gap-5">
				<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
					<MetricCard
						label="Sources"
						value={`${summary.activeSources} / ${summary.sources}`}
						caption="Connected and healthy"
					/>
					<MetricCard
						label="Responses received"
						value={formatCompact(summary.responses)}
						caption="Across every form"
					/>
					<MetricCard
						label="Sorted for you"
						value={formatPercent(summary.classifiedRate)}
						caption={`${formatCompact(summary.classified)} sorted for you`}
						tone="accent"
					/>
					<MetricCard
						label="Needs review"
						value={formatCompact(summary.needsReview)}
						caption="We could not place these"
						tone={summary.needsReview > 0 ? "warn" : "default"}
					/>
				</div>

				{showConnect ? (
					<ConnectSourcePanel onClose={() => setShowConnect(false)} />
				) : null}

				{sources.length === 0 ? (
					<Panel>
						<PanelBody className="pt-4">
							<EmptyState
								title="No forms or sources yet"
								description="Connect a Microsoft Form, a Power Automate webhook or a CSV export to begin."
							/>
						</PanelBody>
					</Panel>
				) : (
					<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
						{sources.map(({ source, stats }) => (
							<SourceCard key={source._id} source={source} stats={stats} />
						))}
					</div>
				)}
			</PageBody>
		</>
	);
}

interface SourceRow {
	_id: string;
	name: string;
	provider: SourceProvider;
	description: string;
	touchpoint: TouchpointKey;
	defaultDomain: SignalDomain;
	status: keyof typeof SOURCE_STATUS_LABELS;
	responseCount: number;
	signalCount: number;
	lastSyncedAt?: number;
	config: { formTitle?: string; formUrl?: string; formId?: string };
}

interface SourceStats {
	responses: number;
	negative: number;
	needsReview: number;
	unmatched: number;
}

function SourceCard({
	source,
	stats,
}: {
	source: SourceRow;
	stats: SourceStats;
}) {
	const Icon = PROVIDER_ICON[source.provider];
	const healthy = source.status === "connected";
	return (
		<Link
			to="/sources/$sourceId"
			params={{ sourceId: source._id }}
			className="block transition-opacity hover:opacity-90"
		>
			<Panel className="h-full">
				<PanelBody className="flex h-full flex-col pt-4">
					<div className="flex items-start justify-between gap-3">
						<div className="flex items-center gap-2.5">
							<span className="grid size-8 place-items-center rounded-md bg-accent-soft text-accent">
								<Icon size={17} weight="duotone" />
							</span>
							<div className="min-w-0">
								<p className="truncate text-sm font-medium text-ink">
									{source.name}
								</p>
								<p className="text-[11px] text-muted">
									{SOURCE_PROVIDER_LABELS[source.provider]}
								</p>
							</div>
						</div>
						<Badge
							tone={
								healthy
									? "accent"
									: source.status === "error"
										? "neutral"
										: "outline"
							}
						>
							{SOURCE_STATUS_LABELS[source.status]}
						</Badge>
					</div>

					<p className="mt-3 line-clamp-2 text-xs text-muted">
						{source.description}
					</p>

					<div className="mt-3 flex flex-wrap gap-1.5">
						<Badge tone="neutral">{TOUCHPOINT_LABELS[source.touchpoint]}</Badge>
						<Badge tone="outline">{DOMAIN_LABELS[source.defaultDomain]}</Badge>
					</div>

					<div className="mt-auto grid grid-cols-3 gap-2 pt-4">
						<Stat label="Responses" value={formatCompact(stats.responses)} />
						<Stat
							label="Flagged"
							value={formatCompact(stats.negative)}
							tone="text-risk-high"
						/>
						<Stat
							label="Review"
							value={formatCompact(stats.needsReview)}
							tone={stats.needsReview > 0 ? "text-risk-medium" : undefined}
						/>
					</div>
					<p className="mt-2 text-[11px] text-faint">
						{source.lastSyncedAt
							? `Last sync ${relativeTime(source.lastSyncedAt)}`
							: "Never synced"}
					</p>
				</PanelBody>
			</Panel>
		</Link>
	);
}

function Stat({
	label,
	value,
	tone,
}: {
	label: string;
	value: string;
	tone?: string;
}) {
	return (
		<div>
			<p className={cx("numeric text-lg font-semibold", tone ?? "text-ink")}>
				{value}
			</p>
			<p className="text-[11px] text-muted">{label}</p>
		</div>
	);
}

function TextInput({
	label,
	value,
	onChange,
	placeholder,
	type = "text",
}: {
	label: string;
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
	type?: string;
}) {
	return (
		<label className="flex flex-col gap-1">
			<span className="text-[11px] font-medium tracking-wide text-muted uppercase">
				{label}
			</span>
			<input
				type={type}
				value={value}
				placeholder={placeholder}
				onChange={(event) => onChange(event.target.value)}
				className="h-9 rounded-md border border-border bg-panel px-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
			/>
		</label>
	);
}

const PROVIDER_ORDER: SourceProvider[] = [
	"microsoft_forms",
	"power_automate",
	"csv_upload",
	"manual",
];

function ConnectSourcePanel({ onClose }: { onClose: () => void }) {
	const { token, actor } = useActor();
	const [provider, setProvider] = useState<SourceProvider>("microsoft_forms");
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [touchpoint, setTouchpoint] =
		useState<TouchpointKey>("student_affairs");
	const [defaultDomain, setDefaultDomain] = useState<SignalDomain>("support");
	const [form, setForm] = useState<{ id: string; title: string } | null>(null);
	const [created, setCreated] = useState<{
		id: string;
		webhookSecret: string | null;
	} | null>(null);

	const create = useMutation({
		mutationFn: useConvexMutation(api.dataSources.create),
	});
	const connectDemo = useMutation({
		mutationFn: useConvexAction(api.forms.connectDemo),
	});

	const canSubmit =
		name.trim().length > 0 &&
		(provider !== "microsoft_forms" || Boolean(form?.id.trim()));

	function submit() {
		if (!canSubmit) return;
		create.mutate(
			{
				token,
				name: name.trim(),
				provider,
				description:
					description.trim() || SOURCE_PROVIDER_DESCRIPTIONS[provider],
				touchpoint,
				defaultDomain,
				config:
					provider === "microsoft_forms" && form
						? { formId: form.id, formTitle: form.title || name.trim() }
						: {},
				fieldMapping: [],
			},
			{
				onSuccess: (result) =>
					setCreated({ id: result.id, webhookSecret: result.webhookSecret }),
			},
		);
	}

	if (created) {
		return (
			<CreatedPanel created={created} provider={provider} onClose={onClose} />
		);
	}

	return (
		<Panel>
			<PanelHeader
				title="Connect a form or source"
				description="Pick where the records come from. They all land in the same list."
				action={
					<Button variant="ghost" onClick={onClose} aria-label="Close">
						<X size={15} />
					</Button>
				}
			/>
			<PanelBody className="flex flex-col gap-4">
				<div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
					{PROVIDER_ORDER.map((key) => {
						const Icon = PROVIDER_ICON[key];
						return (
							<button
								key={key}
								type="button"
								onClick={() => setProvider(key)}
								className={cx(
									"flex items-start gap-2 rounded-md border p-3 text-left transition-colors",
									provider === key
										? "border-accent bg-accent-soft"
										: "border-border bg-panel hover:border-border-strong",
								)}
							>
								<Icon
									size={16}
									weight="duotone"
									className={provider === key ? "text-accent" : "text-muted"}
								/>
								<span className="flex flex-col">
									<span className="text-xs font-medium text-ink">
										{SOURCE_PROVIDER_LABELS[key]}
									</span>
									<span className="text-[11px] text-muted">
										{SOURCE_PROVIDER_DESCRIPTIONS[key]}
									</span>
								</span>
							</button>
						);
					})}
				</div>

				<div className="grid grid-cols-1 gap-3 md:grid-cols-2">
					<TextInput
						label="Source name"
						value={name}
						onChange={setName}
						placeholder="Student Welfare Check-in"
					/>
					<div className="flex flex-col gap-1">
						<span className="text-[11px] font-medium tracking-wide text-muted uppercase">
							Where it comes from
						</span>
						<Select
							ariaLabel="Where it comes from"
							value={touchpoint}
							onChange={(value) => setTouchpoint(value as TouchpointKey)}
							options={TOUCHPOINT_KEYS.map((key) => ({
								value: key,
								label: TOUCHPOINT_LABELS[key],
							}))}
							className="h-9"
						/>
					</div>
					<div className="flex flex-col gap-1">
						<span className="text-[11px] font-medium tracking-wide text-muted uppercase">
							Default domain
						</span>
						<Select
							ariaLabel="Default domain"
							value={defaultDomain}
							onChange={(value) => setDefaultDomain(value as SignalDomain)}
							options={SIGNAL_DOMAINS.map((key) => ({
								value: key,
								label: DOMAIN_LABELS[key],
							}))}
							className="h-9"
						/>
					</div>
					<TextInput
						label="Description (optional)"
						value={description}
						onChange={setDescription}
						placeholder="What this form collects"
					/>
				</div>

				{provider === "microsoft_forms" ? (
					<MicrosoftFormsPick
						canSetUp={actor.layer !== "officer"}
						value={form}
						onChange={(picked) => {
							setForm(picked);
							setName((current) =>
								current.trim().length === 0 ? picked.title : current,
							);
						}}
					/>
				) : null}

				<div className="flex flex-wrap items-center justify-between gap-2">
					<p className="text-[11px] text-faint">
						Or try a demo form with realistic responses right now.
					</p>
					<div className="flex flex-wrap gap-1.5">
						{DEMO_TEMPLATES.map((template) => (
							<Button
								key={template.key}
								variant="outline"
								disabled={connectDemo.isPending}
								onClick={() =>
									connectDemo.mutate({ token, templateKey: template.key })
								}
							>
								<CloudArrowDown size={14} />
								{template.formTitle}
							</Button>
						))}
					</div>
				</div>

				<div className="flex items-center justify-end gap-2 border-t border-border pt-3">
					<Button variant="ghost" onClick={onClose}>
						Cancel
					</Button>
					<Button
						variant="primary"
						onClick={submit}
						disabled={!canSubmit || create.isPending}
					>
						{create.isPending ? "Connecting" : "Connect source"}
					</Button>
				</div>
				{create.isError ? (
					<p className="text-xs text-risk-high">
						Could not create the source. Check the fields and try again.
					</p>
				) : null}
			</PanelBody>
		</Panel>
	);
}

interface OfficeConnection {
	configured: boolean;
	ownerLabel?: string;
	secretRef: string;
	secretPresent: boolean;
}

function MicrosoftFormsPick({
	canSetUp,
	value,
	onChange,
}: {
	canSetUp: boolean;
	value: { id: string; title: string } | null;
	onChange: (picked: { id: string; title: string }) => void;
}) {
	const { data } = useQuery(convexQuery(api.forms.officeConnection, {}));
	const connection = data as OfficeConnection | undefined;

	if (!connection) {
		return (
			<Shell>
				<p className="text-xs text-muted">Checking the office connection.</p>
			</Shell>
		);
	}
	if (!connection.configured) {
		return <FormsOfficeSetup canSetUp={canSetUp} connection={connection} />;
	}
	return (
		<FormChooser connection={connection} value={value} onChange={onChange} />
	);
}

function Shell({ children }: { children: React.ReactNode }) {
	return (
		<div className="flex flex-col gap-3 rounded-md border border-dashed border-border p-3">
			{children}
		</div>
	);
}

function FormsOfficeSetup({
	canSetUp,
	connection,
}: {
	canSetUp: boolean;
	connection: OfficeConnection;
}) {
	const { token } = useActor();
	const save = useMutation({
		mutationFn: useConvexMutation(api.forms.saveOfficeConnection),
	});
	const [open, setOpen] = useState(false);
	const [tenantId, setTenantId] = useState("");
	const [clientId, setClientId] = useState("");
	const [ownerId, setOwnerId] = useState("");
	const [ownerLabel, setOwnerLabel] = useState("Student Affairs forms account");
	const [ownerType, setOwnerType] = useState<"user" | "group">("user");
	const [copied, setCopied] = useState(false);

	const canSave =
		tenantId.trim().length > 0 &&
		clientId.trim().length > 0 &&
		ownerId.trim().length > 0;

	const envCommand = `npx convex env set ${connection.secretRef} <the client secret>`;

	if (!canSetUp) {
		return (
			<Shell>
				<p className="text-xs text-muted">
					Microsoft Forms is not switched on yet. Ask the Director&apos;s office
					to set it up once, then every form here can be picked from a list.
				</p>
			</Shell>
		);
	}

	return (
		<Shell>
			<div className="flex items-start justify-between gap-3">
				<p className="text-xs text-muted">
					Every Microsoft Form is read through one office connection. It is set
					up once, then anyone can pick a form from the list.
				</p>
				<Button
					variant="outline"
					className="shrink-0"
					onClick={() => setOpen((current) => !current)}
				>
					{open ? "Close" : "Set it up"}
				</Button>
			</div>

			{open ? (
				<div className="flex flex-col gap-3 border-t border-border pt-3">
					<div className="grid grid-cols-1 gap-3 md:grid-cols-2">
						<TextInput
							label="Directory (tenant) id"
							value={tenantId}
							onChange={setTenantId}
							placeholder="From the Azure app registration"
						/>
						<TextInput
							label="Application (client) id"
							value={clientId}
							onChange={setClientId}
							placeholder="From the Azure app registration"
						/>
						<TextInput
							label="Forms owner object id"
							value={ownerId}
							onChange={setOwnerId}
							placeholder="Entra object id of the account that owns the forms"
						/>
						<div className="flex flex-col gap-1">
							<span className="text-[11px] font-medium tracking-wide text-muted uppercase">
								Owner is
							</span>
							<Select
								ariaLabel="Owner is"
								value={ownerType}
								onChange={(next) => setOwnerType(next as "user" | "group")}
								options={[
									{ value: "user", label: "One account" },
									{ value: "group", label: "A shared mailbox or group" },
								]}
								className="h-9"
							/>
						</div>
						<TextInput
							label="Name staff will see"
							value={ownerLabel}
							onChange={setOwnerLabel}
							placeholder="Student Affairs forms account"
						/>
					</div>

					<div className="flex flex-col gap-1.5 rounded-md border border-border bg-panel-muted p-2.5">
						<p className="text-[11px] text-muted">
							The client secret stays out of this screen. It lives in the
							deployment environment variable{" "}
							<code className="text-ink-soft">{connection.secretRef}</code>
							{connection.secretPresent
								? " and it is set."
								: " and it is not set yet."}
						</p>
						<code className="break-all text-[11px] text-ink-soft">
							{envCommand}
						</code>
						<Button
							className="w-fit"
							onClick={async () => {
								try {
									await navigator.clipboard.writeText(envCommand);
									setCopied(true);
									setTimeout(() => setCopied(false), 1500);
								} catch {
									setCopied(false);
								}
							}}
						>
							<Copy size={14} />
							{copied ? "Copied" : "Copy the command"}
						</Button>
					</div>

					<div className="flex items-center gap-2">
						<Button
							variant="primary"
							disabled={!canSave || save.isPending}
							onClick={() =>
								save.mutate({
									token,
									tenantId: tenantId.trim(),
									clientId: clientId.trim(),
									ownerType,
									ownerId: ownerId.trim(),
									ownerLabel: ownerLabel.trim(),
								})
							}
						>
							{save.isPending ? "Saving" : "Save the connection"}
						</Button>
						{save.isError ? (
							<p className="text-xs text-risk-high">
								Could not save. Only the Director&apos;s office can set this up.
							</p>
						) : null}
					</div>
				</div>
			) : null}
		</Shell>
	);
}

function FormChooser({
	connection,
	value,
	onChange,
}: {
	connection: OfficeConnection;
	value: { id: string; title: string } | null;
	onChange: (picked: { id: string; title: string }) => void;
}) {
	const { token } = useActor();
	const load = useMutation({
		mutationFn: useConvexAction(api.forms.availableForms),
	});
	const { mutate } = load;
	const [manual, setManual] = useState(false);

	useEffect(() => {
		mutate({ token });
	}, [mutate, token]);

	const result = load.data as
		| {
				ok: true;
				ownerLabel: string;
				forms: Array<{ id: string; title: string; rowCount: number }>;
		  }
		| { ok: false; message: string; detail: string }
		| undefined;
	const forms = result?.ok ? result.forms : [];
	const options = [
		{
			value: "",
			label: load.isPending ? "Reading the forms" : "Choose a form",
		},
		...(value && !forms.some((item) => item.id === value.id)
			? [{ value: value.id, label: value.title || value.id }]
			: []),
		...forms.map((item) => ({
			value: item.id,
			label: `${item.title} (${item.rowCount} answers)`,
		})),
	];

	return (
		<Shell>
			<div className="flex items-start justify-between gap-3">
				<p className="text-xs text-muted">
					Reading every form on{" "}
					<span className="text-ink-soft">{connection.ownerLabel}</span>.
				</p>
				<Button
					variant="ghost"
					className="shrink-0"
					disabled={load.isPending}
					onClick={() => mutate({ token })}
				>
					<ArrowsClockwise size={14} />
					{load.isPending ? "Reading" : "Refresh"}
				</Button>
			</div>

			{manual ? (
				<TextInput
					label="Form id"
					value={value?.id ?? ""}
					onChange={(next) => onChange({ id: next.trim(), title: "" })}
					placeholder="Paste the form id"
				/>
			) : (
				<div className="flex flex-col gap-1">
					<span className="text-[11px] font-medium tracking-wide text-muted uppercase">
						Microsoft Form
					</span>
					<Select
						ariaLabel="Microsoft Form"
						value={value?.id ?? ""}
						onChange={(next) => {
							const picked = forms.find((item) => item.id === next);
							if (picked) onChange({ id: picked.id, title: picked.title });
						}}
						options={options}
						className="h-9"
					/>
				</div>
			)}

			{load.isError ? (
				<p className="text-xs text-risk-high">
					Could not read the forms. Refresh, or paste the form id by hand.
				</p>
			) : null}

			{result && !result.ok ? (
				<div className="flex flex-col gap-1">
					<p className="text-xs text-risk-high">{result.message}</p>
					{result.detail ? (
						<p className="text-[11px] text-muted">{result.detail}</p>
					) : null}
					<p className="text-[11px] text-muted">
						Check the office connection, then refresh, or paste the form id by
						hand.
					</p>
				</div>
			) : null}

			<button
				type="button"
				onClick={() => setManual((current) => !current)}
				className="w-fit text-[11px] text-muted underline hover:text-ink"
			>
				{manual ? "Pick from the list instead" : "Enter the form id by hand"}
			</button>
		</Shell>
	);
}

function CreatedPanel({
	created,
	provider,
	onClose,
}: {
	created: { id: string; webhookSecret: string | null };
	provider: SourceProvider;
	onClose: () => void;
}) {
	const [copied, setCopied] = useState<string | null>(null);
	const siteUrl =
		(import.meta.env.VITE_CONVEX_SITE_URL as string | undefined) ?? "";
	const webhookUrl = `${siteUrl}/ingest/ms-forms?source=${created.id}`;
	const secret = created.webhookSecret ?? "";

	async function copy(value: string, key: string) {
		try {
			await navigator.clipboard.writeText(value);
			setCopied(key);
			setTimeout(() => setCopied(null), 1500);
		} catch {
			setCopied(null);
		}
	}

	return (
		<Panel>
			<PanelHeader
				title="Source connected"
				description="Every response is sorted for you automatically."
				action={
					<Button variant="ghost" onClick={onClose} aria-label="Close">
						<X size={15} />
					</Button>
				}
			/>
			<PanelBody className="flex flex-col gap-3">
				<div className="flex items-center gap-2 text-sm text-ink">
					<CheckCircle size={18} weight="fill" className="text-risk-low" />
					{SOURCE_PROVIDER_LABELS[provider]} source created.
				</div>
				{provider === "power_automate" ? (
					<div className="flex flex-col gap-3 rounded-md border border-border bg-panel-muted p-3">
						<div className="flex flex-col gap-1">
							<p className="text-[11px] font-medium tracking-wide text-muted uppercase">
								Webhook URL for Power Automate
							</p>
							<code className="break-all text-xs text-ink-soft">
								{webhookUrl}
							</code>
						</div>
						<div className="flex flex-col gap-1">
							<p className="text-[11px] font-medium tracking-wide text-muted uppercase">
								Header the flow must send
							</p>
							<code className="break-all text-xs text-ink-soft">
								x-webhook-secret: {secret || "(no secret on this source)"}
							</code>
						</div>
						<div className="flex flex-wrap gap-2">
							<Button onClick={() => copy(webhookUrl, "url")}>
								<Copy size={14} />
								{copied === "url" ? "Copied" : "Copy URL"}
							</Button>
							{secret ? (
								<Button
									variant="outline"
									onClick={() => copy(secret, "secret")}
								>
									<Copy size={14} />
									{copied === "secret" ? "Copied" : "Copy the secret"}
								</Button>
							) : null}
							<Link to="/sources/$sourceId" params={{ sourceId: created.id }}>
								<Button variant="outline">
									<ArrowsClockwise size={14} />
									Open source
								</Button>
							</Link>
						</div>
						<p className="text-[11px] text-muted">
							In Power Automate, add the trigger “When a new response is
							submitted”, then an HTTP action that POSTs the answers to this URL
							with the header above. The secret stays out of the URL on purpose,
							because a URL is written to every log it passes.
						</p>
					</div>
				) : (
					<Link to="/sources/$sourceId" params={{ sourceId: created.id }}>
						<Button variant="primary">
							<ArrowsClockwise size={14} />
							Open source and sync
						</Button>
					</Link>
				)}
			</PanelBody>
		</Panel>
	);
}
