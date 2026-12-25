import { Archive, ArchiveRestore, Images, Pencil, Plus, UserPlus } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Link, useParams } from "react-router"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { ListCard } from "@/components/blocks/dashboard-cards"
import { ActivityList } from "@/components/activity-list"
import { AccountForm, ProjectForm, UploadDesign } from "@/components/record-forms"
import { DesignGrid, Empty, Loaded, PageHeader } from "@/components/shared"
import { api } from "@/lib/api"
import { useAction, useAuth } from "@/lib/hooks"
import { formatDate } from "@/lib/labels"
import type { Activity, ProjectFull } from "@/lib/types"

function Access({ project: p }: { project: ProjectFull }) {
  const save = useAction((userIds: string[]) => api.put(`/projects/${p.id}/access`, { userIds }), "Access updated")
  const shared = p.reviewers.filter((r) => r.hasAccess).map((r) => r.id)
  return (
    <ListCard title="Who can open this" description={`Only people ticked here, from ${p.client.companyName}`}>
      <ul className="divide-y">
        {p.reviewers.map((r) => (
          <li key={r.id}>
            <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 hover:bg-accent/60">
              <Checkbox checked={r.hasAccess} disabled={save.isPending} onCheckedChange={(on) => save.mutate(on ? [...shared, r.id] : shared.filter((id) => id !== r.id))} />
              <span className="min-w-0 text-sm"><span className="block truncate font-medium">{r.name}{!r.isActive && " (sign-in off)"}</span><span className="block truncate text-muted-foreground">{r.email}</span></span>
            </label>
          </li>
        ))}
        {!p.reviewers.length && <li className="px-4 py-6 text-sm text-muted-foreground">{p.client.companyName} has no accounts yet.</li>}
      </ul>
      <div className="border-t p-2"><AccountForm clientId={p.client.id} projects={[{ id: p.id, title: p.title }]} trigger={<Button variant="ghost" className="w-full"><UserPlus /> Add a client account</Button>} /></div>
    </ListCard>
  )
}

export default function ProjectPage() {
  const { id = "" } = useParams()
  const { user } = useAuth()
  const isTeam = user?.role !== "CLIENT"
  const query = useQuery({ queryKey: ["project", id], queryFn: () => api.get<ProjectFull>(`/projects/${id}`) })
  const activity = useQuery({ queryKey: ["activity", id], queryFn: () => api.get<Activity[]>(`/activity?projectId=${id}`) })
  const archive = useAction((isArchived: boolean) => api.post(`/projects/${id}/archive`, { isArchived }), (_, on) => (on ? "Project archived" : "Project restored"))
  return (
    <Loaded query={query}>
      {(p) => {
        const add = <UploadDesign projectId={p.id} trigger={<Button><Plus /> Add design</Button>} />
        return (
          <>
            <PageHeader title={p.title} description={<><p>{isTeam ? <Link to={`/clients/${p.client.id}`} className="underline underline-offset-4">{p.client.companyName}</Link> : p.client.companyName}{p.dueDate && `, due ${formatDate(p.dueDate)}`}</p>{p.description && <p className="mt-1">{p.description}</p>}</>}
              actions={isTeam && (
                <>
                  <ProjectForm project={p} trigger={<Button variant="outline"><Pencil /> Edit</Button>} />
                  <Button variant="outline" disabled={archive.isPending} onClick={() => archive.mutate(!p.isArchived)}>{p.isArchived ? <><ArchiveRestore /> Restore</> : <><Archive /> Archive</>}</Button>
                  {!p.isArchived && add}
                </>
              )} />
            {p.isArchived ? <Empty icon={Archive} title="This project is archived">Clients cannot open it. Restore it to see its designs again.</Empty>
              : p.designs.length ? <DesignGrid designs={p.designs} showProject={false} />
              : <Empty icon={Images} title="No designs yet" action={isTeam && add}>{isTeam ? "Add an image or a PDF to start the first review." : "You will be notified when the first design is ready."}</Empty>}
            <div className="grid items-start gap-4 lg:grid-cols-3">
              <ListCard title="Activity" className={isTeam ? "lg:col-span-2" : "lg:col-span-3"}><div className="p-4">{activity.data && <ActivityList items={activity.data.slice(0, 12)} />}</div></ListCard>
              {isTeam && <Access project={p} />}
            </div>
          </>
        )
      }}
    </Loaded>
  )
}
