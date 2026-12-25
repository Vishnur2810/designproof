import { FolderOpen, Plus, SearchX } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { ProjectForm } from "@/components/record-forms"
import { SearchBox } from "@/components/search-box"
import { Empty, Loaded, PageHeader, Thumb } from "@/components/shared"
import { api } from "@/lib/api"
import { useAuth, useFilters } from "@/lib/hooks"
import { formatDate, plural, STATUS } from "@/lib/labels"
import type { Project, Status } from "@/lib/types"
import { cn } from "@/lib/utils"

const Counts = ({ p }: { p: Project }) => {
  const all: [Status, number, string][] = [["PENDING_REVIEW", p.pending, "pending"], ["CHANGES_REQUESTED", p.changes, "to change"], ["APPROVED", p.approved, "approved"], ["REJECTED", p.rejected, "rejected"]]
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {all.filter(([, n]) => n).map(([s, n, word]) => { const { icon: Icon, tone } = STATUS[s]; return <span key={s} className="inline-flex items-center gap-1.5"><Icon aria-hidden="true" className={cn("size-3.5", tone)} />{n} {word}</span> })}
      {!p.designCount && <span className="text-muted-foreground">No designs yet</span>}
    </div>
  )
}

export default function ProjectsPage() {
  const { user } = useAuth()
  const isTeam = user?.role !== "CLIENT"
  const { params, get, set } = useFilters()
  const query = useQuery({ queryKey: ["projects", params.toString()], queryFn: () => api.get<Project[]>(`/projects?${params}`), placeholderData: (old) => old })
  const create = isTeam && <ProjectForm trigger={<Button><Plus /> New project</Button>} />
  return (
    <>
      <PageHeader title="Projects" actions={create} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {isTeam && <Segmented label="Filter projects" value={get("archived") || "false"} onChange={(v) => set({ archived: v === "true" ? v : null })} options={[{ value: "false", label: "Active" }, { value: "true", label: "Archived" }]} />}
        <SearchBox label="Search projects" />
      </div>
      <Loaded query={query}>
        {(projects) => projects.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((p) => (
              <Link key={p.id} to={`/projects/${p.id}`} className="flex flex-col overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 transition-shadow hover:ring-foreground/35 focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none">
                <div className="flex h-36 gap-px border-b bg-border">
                  {p.covers.length ? p.covers.map((c) => <Thumb key={c.id} version={c} className="h-full min-w-0 flex-1" />) : <div className="grid flex-1 place-items-center bg-canvas"><FolderOpen className="size-6 text-muted-foreground" /></div>}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div><h2 className="font-medium">{p.title}</h2><p className="mt-0.5 text-sm text-muted-foreground">{p.client.companyName}</p></div>
                  <Counts p={p} />
                  <p className="mt-auto text-xs text-muted-foreground">{[p.dueDate && `Due ${formatDate(p.dueDate)}`, isTeam && (p.reviewerCount ? `Shared with ${plural(p.reviewerCount, "person", "people")}` : "Not shared yet")].filter(Boolean).join(". ")}</p>
                </div>
              </Link>
            ))}
          </div>
        ) : params.size ? <Empty icon={SearchX} title="No projects match" action={<Button variant="outline" onClick={() => set({ q: null, archived: null })}>Show active projects</Button>} />
          : <Empty icon={FolderOpen} title="No projects yet" action={create}>{isTeam ? "Create one, share it with a client and add the first design." : "The design team will share your projects here."}</Empty>}
      </Loaded>
    </>
  )
}
