import { Activity as Icon } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ActivityList } from "@/components/activity-list"
import { Empty, Loaded, PageHeader } from "@/components/shared"
import { api } from "@/lib/api"
import { useAuth, useFilters } from "@/lib/hooks"
import { EVENT } from "@/lib/labels"
import type { Activity, EventType, Project } from "@/lib/types"

export default function ActivityPage() {
  const { user } = useAuth()
  const { get, set } = useFilters()
  const projectId = get("projectId")
  const type = get("type")
  const projects = useQuery({ queryKey: ["projects", ""], queryFn: () => api.get<Project[]>("/projects") })
  const query = useQuery({ queryKey: ["activity", projectId], queryFn: () => api.get<Activity[]>(`/activity${projectId ? `?projectId=${projectId}` : ""}`) })
  const types = (Object.keys(EVENT) as EventType[]).filter((t) => t !== "ACCESS" || user?.role !== "CLIENT")
  return (
    <>
      <PageHeader title="Activity" description="Uploads, feedback and decisions, newest first" />
      <div className="flex flex-wrap gap-3">
        <Select value={projectId || "all"} onValueChange={(v) => set({ projectId: v === "all" ? null : v })}>
          <SelectTrigger aria-label="Project" className="w-full sm:w-56"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All projects</SelectItem>{projects.data?.map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={type || "all"} onValueChange={(v) => set({ type: v === "all" ? null : v })}>
          <SelectTrigger aria-label="Kind of activity" className="w-full sm:w-56"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Everything</SelectItem>{types.map((t) => <SelectItem key={t} value={t}>{EVENT[t].label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <Loaded query={query}>
        {(all) => { const items = all.filter((a) => !type || a.type === type); return items.length ? <Card><CardContent><ActivityList items={items} /></CardContent></Card> : <Empty icon={Icon} title="Nothing to show">Try another project or kind of activity.</Empty> }}
      </Loaded>
    </>
  )
}
