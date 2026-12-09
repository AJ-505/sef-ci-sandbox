import { Link } from "@tanstack/react-router";
import { Button, EmptyState } from "@/design-system/ui";
import { errorText } from "@/lib/errors";
import { PageBody } from "@/shell/AppShell";

export function NotFoundPage() {
	return (
		<PageBody>
			<EmptyState
				title="This page does not exist"
				description="The link may be old or typed wrong."
			/>
			<div className="mt-4 flex justify-center">
				<Link to="/">
					<Button variant="outline" size="md">
						Go to the overview
					</Button>
				</Link>
			</div>
		</PageBody>
	);
}

export function ErrorPage({ error }: { error: unknown }) {
	return (
		<PageBody>
			<EmptyState
				title="This page could not open"
				description={errorText(error)}
			/>
			<div className="mt-4 flex justify-center">
				<Link to="/">
					<Button variant="outline" size="md">
						Go to the overview
					</Button>
				</Link>
			</div>
		</PageBody>
	);
}
