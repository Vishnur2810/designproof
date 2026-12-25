import { Building2, Plus, SearchX } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Segmented } from "@/components/ui/segmented"
import { ClientForm } from "@/components/record-forms"
import { SearchBox } from "@/components/search-box"
import { Empty, Loaded, PageHeader } from "@/components/shared"
import { api } from "@/lib/api"
import { useFilters } from "@/lib/hooks"
import type { ClientRow } from "@/lib/types"

export default function ClientsPage() {
  const { params, get, set } = useFilters()
  const query = useQuery({ queryKey: ["clients", params.toString()], queryFn: () => api.get<ClientRow[]>(`/clients?${params}`), placeholderData: (old) => old })
  const add = <ClientForm trigger={<Button><Plus /> New client</Button>} />
  return (
    <>
      <PageHeader title="Clients" actions={add} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Filter clients" value={get("archived") || "false"} onChange={(v) => set({ archived: v === "true" ? v : null })} options={[{ value: "false", label: "Active" }, { value: "true", label: "Archived" }]} />
        <SearchBox label="Search clients" />
      </div>
      <Loaded query={query}>
        {(clients) => clients.length ? (
          <Card className="py-0">
            <Table>
              <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="pl-4">Company</TableHead><TableHead className="hidden md:table-cell">Contact</TableHead><TableHead className="hidden lg:table-cell">Email</TableHead><TableHead className="text-right">Projects</TableHead><TableHead className="pr-4 text-right">Accounts</TableHead></TableRow></TableHeader>
              <TableBody>
                {clients.map((c) => (
                  <TableRow key={c.id} className="relative h-14">
                    <TableCell className="pl-4 font-medium"><Link to={`/clients/${c.id}`} className="after:absolute after:inset-0 hover:underline hover:underline-offset-4">{c.companyName}</Link></TableCell>
                    <TableCell className="hidden md:table-cell">{c.contactName}</TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">{c.email ?? "Not added"}</TableCell>
                    <TableCell className="text-right tabular-nums">{c._count.projects}</TableCell>
                    <TableCell className="pr-4 text-right tabular-nums">{c._count.users}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        ) : params.size ? <Empty icon={SearchX} title="No clients match" action={<Button variant="outline" onClick={() => set({ q: null, archived: null })}>Show active clients</Button>} />
          : <Empty icon={Building2} title="No clients yet" action={add}>Add a company, then create accounts for the people who review its designs.</Empty>}
      </Loaded>
    </>
  )
}
