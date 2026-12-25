import { Archive, ArchiveRestore, Pencil, Plus, UserPlus } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Link, useParams } from "react-router"
import { Button } from "@/components/ui/button"
import { AccountRow } from "@/components/account-row"
import { ListCard } from "@/components/blocks/dashboard-cards"
import { AccountForm, ClientForm, ProjectForm } from "@/components/record-forms"
import { Loaded, PageHeader } from "@/components/shared"
import { api } from "@/lib/api"
import { useAction } from "@/lib/hooks"
import { formatDate, plural } from "@/lib/labels"
import type { ClientFull } from "@/lib/types"

export default function ClientPage() {
  const { id = "" } = useParams()
  const query = useQuery({ queryKey: ["client", id], queryFn: () => api.get<ClientFull>(`/clients/${id}`) })
  const archive = useAction((isArchived: boolean) => api.post(`/clients/${id}/archive`, { isArchived }), (_, on) => (on ? "Client archived. Its accounts can no longer sign in." : "Client restored"))
  return (
    <Loaded query={query}>
      {(c) => (
        <>
          <PageHeader title={c.companyName} description={<><p>{[c.contactName, c.email, c.phone].filter(Boolean).join(", ")}</p>{c.notes && <p className="mt-1">{c.notes}</p>}</>}
            actions={<><ClientForm client={c} trigger={<Button variant="outline"><Pencil /> Edit</Button>} /><Button variant="outline" disabled={archive.isPending} onClick={() => archive.mutate(!c.isArchived)}>{c.isArchived ? <><ArchiveRestore /> Restore</> : <><Archive /> Archive</>}</Button></>} />
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <ListCard title="Projects">
              <ul className="divide-y">
                {c.projects.map((p) => (
                  <li key={p.id}><Link to={`/projects/${p.id}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 text-sm hover:bg-accent/60"><span className="min-w-0"><span className="block truncate font-medium">{p.title}</span><span className="text-muted-foreground">{p.isArchived ? "Archived" : p.dueDate ? `Due ${formatDate(p.dueDate)}` : "No due date"}</span></span><span className="shrink-0 text-muted-foreground">{plural(p._count.designs, "design")}</span></Link></li>
                ))}
                {!c.projects.length && <li className="px-4 py-6 text-sm text-muted-foreground">No projects yet.</li>}
              </ul>
              {!c.isArchived && <div className="border-t p-2"><ProjectForm clientId={c.id} trigger={<Button variant="ghost" className="w-full"><Plus /> New project</Button>} /></div>}
            </ListCard>
            <ListCard title="Accounts" description="People who can sign in and review">
              <ul className="divide-y">
                {c.users.map((u) => <AccountRow key={u.id} account={u} path={`/accounts/${u.id}`} detail={plural(u.access?.length ?? 0, "project")} />)}
                {!c.users.length && <li className="px-4 py-6 text-sm text-muted-foreground">Nobody from {c.companyName} can sign in yet.</li>}
              </ul>
              {!c.isArchived && <div className="border-t p-2"><AccountForm clientId={c.id} projects={c.projects.filter((p) => !p.isArchived)} trigger={<Button variant="ghost" className="w-full"><UserPlus /> Add account</Button>} /></div>}
            </ListCard>
          </div>
        </>
      )}
    </Loaded>
  )
}
