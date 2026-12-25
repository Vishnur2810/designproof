import { Plus } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { Button } from "@/components/ui/button"
import { ListCard, StatCard, StatusBreakdown, VersionsChart } from "@/components/blocks/dashboard-cards"
import { DecisionInbox } from "@/components/blocks/decision-inbox"
import { ActivityList } from "@/components/activity-list"
import { ProjectForm } from "@/components/record-forms"
import { DesignGrid, Loaded, PageHeader, Thumb } from "@/components/shared"
import { api } from "@/lib/api"
import { useAuth } from "@/lib/hooks"
import { ago, hoursText, since } from "@/lib/labels"
import type { Activity, Dashboard } from "@/lib/types"

export default function DashboardPage() {
  const { user } = useAuth()
  const isClient = user?.role === "CLIENT"
  const query = useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/dashboard"), refetchInterval: 60_000 })
  const activity = useQuery({ queryKey: ["activity", ""], queryFn: () => api.get<Activity[]>("/activity") })

  return (
    <>
      <PageHeader title={isClient ? `Hello, ${user?.name.split(" ")[0]}` : "Dashboard"} description={isClient ? `Designs for ${user?.company}` : undefined}
        actions={!isClient && <ProjectForm trigger={<Button><Plus /> New project</Button>} />} />
      <Loaded query={query}>
        {(d) => isClient ? (
          <>
            <DecisionInbox designs={d.waiting} />
            <div className="grid items-start gap-4 lg:grid-cols-3">
              <StatusBreakdown counts={{ PENDING_REVIEW: d.pending, CHANGES_REQUESTED: d.changes, APPROVED: d.approved, REJECTED: d.rejected }} />
              <ListCard className="lg:col-span-2" title="Latest activity" to="/activity" more="All activity"><div className="p-4">{activity.data && <ActivityList items={activity.data.slice(0, 5)} />}</div></ListCard>
            </div>
            {d.recent.length > 0 && <section><h2 className="mb-3 text-base font-medium">Your designs</h2><DesignGrid designs={d.recent} /></section>}
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard label="Pending review" value={d.pending} footnote="Waiting on a client" to="/reviews?status=PENDING_REVIEW" />
              <StatCard label="Open change requests" value={d.openRequests} footnote="For the team to address" to="/reviews?open=true" />
              <StatCard label="Approved" value={d.approved} footnote="Newest version signed off" to="/reviews?status=APPROVED" />
              <StatCard label="Time to a decision" value={d.averageDecisionHours === null ? "None yet" : hoursText(d.averageDecisionHours)} footnote="Average for all versions" to="/reports" />
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              <ListCard className="lg:col-span-2" title="Waiting on clients" description="Longest wait first" to="/reviews?status=PENDING_REVIEW" more="All pending designs">
                <ul className="divide-y">
                  {d.waiting.slice(0, 5).map((w) => (
                    <li key={w.id}>
                      <Link to={`/designs/${w.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-accent/60">
                        <Thumb version={w.latest} className="h-14 w-20 shrink-0 rounded-md" />
                        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{w.title}, version {w.latest.number}</span><span className="block truncate text-sm text-muted-foreground">{w.project.client.companyName}</span></span>
                        <span className="shrink-0 text-sm text-muted-foreground">{since(w.latest.createdAt)}</span>
                      </Link>
                    </li>
                  ))}
                  {!d.waiting.length && <li className="px-4 py-10 text-center text-sm text-muted-foreground">No client owes you a decision.</li>}
                </ul>
              </ListCard>
              <ListCard title="Changes to make" description="Oldest request first" to="/reviews?open=true" more="All open requests">
                <ul className="divide-y">
                  {d.requests.slice(0, 4).map((r) => (
                    <li key={r.id}>
                      <Link to={`/designs/${r.version.design.id}?v=${r.version.number}`} className="block px-4 py-3 hover:bg-accent/60">
                        <span className="line-clamp-2 text-sm">{r.body}</span>
                        <span className="mt-1 block text-xs text-muted-foreground">{r.version.design.title}, {r.author?.name ?? "Former user"}, {ago(r.createdAt)}</span>
                      </Link>
                    </li>
                  ))}
                  {!d.requests.length && <li className="px-4 py-10 text-center text-sm text-muted-foreground">Every change request is addressed.</li>}
                </ul>
              </ListCard>
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              <VersionsChart months={d.months} className="lg:col-span-2" />
              <StatusBreakdown counts={{ PENDING_REVIEW: d.pending, CHANGES_REQUESTED: d.changes, APPROVED: d.approved, REJECTED: d.rejected }} />
            </div>
            <ListCard title="Latest activity" to="/activity" more="All activity"><div className="p-4">{activity.data && <ActivityList items={activity.data.slice(0, 5)} />}</div></ListCard>
            {d.hasSample && <p className="text-sm text-muted-foreground">Saffron & Salt, Northbank Cycles and Fern Clinic are invented clients with sample work.</p>}
          </>
        )}
      </Loaded>
    </>
  )
}
