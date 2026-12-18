import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, RefreshCw } from "lucide-react";
import { Section } from "@/components/layout/Section";
import { Button } from "@/components/ui/button";
import { getSecurityCenter } from "@/lib/security-center.functions";
import type { Status } from "@/lib/security-center";

export const Route = createFileRoute("/_authenticated/admin/security-center")({
  head: () => ({
    meta: [
      { title: "Security Center — Admin" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "description", content: "Private overview of the site's verified security status." },
      { property: "og:title", content: "Security Center — Dibya Mishra" },
      { property: "og:description", content: "Private overview of the site's verified security status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SecurityCenter,
});

const STATUS_LABEL: Record<Status, string> = {
  green: "Green",
  amber: "Amber",
  red: "Red",
  unavailable: "Not available",
};

const STATUS_SURFACE: Record<Status, string> = {
  green: "border-success-border bg-success-soft",
  amber: "border-warning-border bg-warning-soft",
  red: "border-danger-border bg-danger-soft",
  unavailable: "border-border bg-muted",
};

const STATUS_DOT: Record<Status, string> = {
  green: "bg-success",
  amber: "bg-warning",
  red: "bg-danger",
  unavailable: "bg-muted-foreground",
};

const OVERALL_TEXT: Record<Status, string> = {
  green: "Everything the site can verify is in good order.",
  amber: "Nothing is failing, but at least one protection is not switched on yet.",
  red: "At least one check is failing and needs attention.",
  unavailable: "Status could not be verified just now.",
};

function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold text-foreground ${STATUS_SURFACE[status]}`}
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${STATUS_DOT[status]}`} />
      {STATUS_LABEL[status]}
    </span>
  );
}

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function SecurityCenter() {
  const load = useServerFn(getSecurityCenter);
  const query = useQuery({ queryKey: ["security-center"], queryFn: () => load() });
  const data = query.data;

  return (
    <Section className="pt-20 lg:pt-28">
      <div className="mx-auto w-full max-w-6xl space-y-8">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
              Security Center
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Only what the site can verify itself is shown here. Anything it cannot see is marked
              “Not available” instead of estimated.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            disabled={query.isFetching}
            onClick={() => query.refetch()}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </header>

        {query.isLoading && (
          <div className="grid min-h-40 place-items-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
          </div>
        )}

        {query.isError && (
          <p role="alert" className="rounded-2xl border border-danger-border bg-danger-soft p-4 text-sm text-foreground">
            The security overview could not be loaded. Use Refresh to try again.
          </p>
        )}

        {data && (
          <>
            <section
              aria-labelledby="overall-heading"
              className={`rounded-2xl border p-6 ${STATUS_SURFACE[data.overall]}`}
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
                <div className="min-w-0">
                  <h2 id="overall-heading" className="font-display text-lg font-semibold text-foreground">
                    Overall status
                  </h2>
                  <p className="mt-1 text-sm text-foreground">{OVERALL_TEXT[data.overall]}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Checked {formatWhen(data.generatedAt)}
                  </p>
                </div>
                <StatusBadge status={data.overall} />
              </div>
            </section>

            <section aria-labelledby="checks-heading" className="space-y-3">
              <h2 id="checks-heading" className="font-display text-lg font-semibold text-foreground">
                Verified checks
              </h2>
              <ul className="grid gap-3 md:grid-cols-2">
                {data.indicators.map((item) => (
                  <li key={item.id} className="rounded-2xl border border-border bg-card p-5">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                      <h3 className="min-w-0 text-sm font-semibold text-foreground">{item.label}</h3>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="mt-3 text-sm text-foreground">{item.summary}</p>
                    <p className="mt-2 text-xs text-muted-foreground">{item.detail}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="activity-heading" className="space-y-3">
              <h2 id="activity-heading" className="font-display text-lg font-semibold text-foreground">
                Recorded activity
              </h2>
              {data.activity ? (
                <div className="overflow-x-auto rounded-2xl border border-border bg-card">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th scope="col" className="px-5 py-3 font-medium">Signal</th>
                        <th scope="col" className="px-5 py-3 text-right font-medium">Last 24 hours</th>
                        <th scope="col" className="px-5 py-3 text-right font-medium">Last 7 days</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-foreground">
                      {(
                        [
                          ["Failed sign-ins", data.activity.failedLogins24h, data.activity.failedLogins7d],
                          ["Lockouts after repeated failed sign-ins", data.activity.signInLockouts24h, data.activity.signInLockouts7d],
                          ["Automated probes refused", data.activity.scannerProbes24h, data.activity.scannerProbes7d],
                          ["Requests refused from blocked addresses", data.activity.blockedRequests24h, data.activity.blockedRequests7d],
                          ["Requests refused for skipping the gateway", data.activity.gatewayBypass24h, data.activity.gatewayBypass7d],
                        ] as const
                      ).map(([label, dayCount, weekCount]) => (
                        <tr key={label}>
                          <th scope="row" className="px-5 py-3 font-normal">{label}</th>
                          <td className="px-5 py-3 text-right font-mono tabular-nums">{dayCount}</td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums">{weekCount}</td>
                        </tr>
                      ))}
                      <tr>
                        <th scope="row" className="px-5 py-3 font-normal">Network addresses blocked right now</th>
                        <td colSpan={2} className="px-5 py-3 text-right font-mono tabular-nums">
                          {data.activity.activeIpBlocks}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="rounded-2xl border border-border bg-muted p-4 text-sm text-foreground">
                  Not available — the security log could not be read just now.
                </p>
              )}
              {data.originMode !== "enforcing" && (
                <p className="text-xs text-muted-foreground">
                  Gateway-only access is not switched on, so no request is refused for skipping the gateway.
                </p>
              )}
            </section>

            <section aria-labelledby="events-heading" className="space-y-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <h2 id="events-heading" className="font-display text-lg font-semibold text-foreground">
                  Latest security records
                </h2>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/admin/security-events">Full security log</Link>
                </Button>
              </div>
              <div className="overflow-x-auto rounded-2xl border border-border bg-card">
                <table className="w-full text-left text-xs">
                  <thead className="uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-5 py-3 font-medium">When</th>
                      <th scope="col" className="px-5 py-3 font-medium">Level</th>
                      <th scope="col" className="px-5 py-3 font-medium">Type</th>
                      <th scope="col" className="px-5 py-3 font-medium">Address</th>
                      <th scope="col" className="px-5 py-3 font-medium">Target</th>
                      <th scope="col" className="px-5 py-3 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-foreground">
                    {data.recentEvents.map((event) => (
                      <tr key={event.id}>
                        <td className="whitespace-nowrap px-5 py-3">{formatWhen(event.createdAt)}</td>
                        <td className="px-5 py-3">{event.severity}</td>
                        <td className="px-5 py-3">{event.eventType}</td>
                        <td className="px-5 py-3 font-mono">{event.ip ?? "—"}</td>
                        <td className="max-w-48 truncate px-5 py-3">{event.targetPath ?? "—"}</td>
                        <td className="px-5 py-3 text-muted-foreground">{event.actionTaken ?? "—"}</td>
                      </tr>
                    ))}
                    {data.recentEvents.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-5 py-6 text-center text-muted-foreground">
                          No security records yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section aria-labelledby="unavailable-heading" className="space-y-3">
              <h2 id="unavailable-heading" className="font-display text-lg font-semibold text-foreground">
                Not visible from here
              </h2>
              <ul className="grid gap-3 md:grid-cols-2">
                {data.unavailable.map((item) => (
                  <li key={item.label} className="rounded-2xl border border-border bg-card p-5">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                      <h3 className="min-w-0 text-sm font-semibold text-foreground">{item.label}</h3>
                      <StatusBadge status="unavailable" />
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">{item.reason}</p>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
    </Section>
  );
}
