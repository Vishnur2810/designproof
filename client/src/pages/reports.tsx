import { Download, FileSpreadsheet, SearchX } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Empty, Loaded, PageHeader, StatusBadge } from "@/components/shared"
import { api } from "@/lib/api"
import { useAction, useFilters } from "@/lib/hooks"
import { formatDate, STATUS, STATUSES } from "@/lib/labels"
import type { DesignCard, Project } from "@/lib/types"

export default function ReportsPage() {
  const { params, get, set } = useFilters()
  const query = useQuery({ queryKey: ["reviews", params.toString()], queryFn: () => api.get<DesignCard[]>(`/reviews?${params}`), placeholderData: (old) => old })
  const projects = useQuery({ queryKey: ["projects", ""], queryFn: () => api.get<Project[]>("/projects") })
  const save = useAction((format: "csv" | "pdf") => { const p = new URLSearchParams(params); p.set("format", format); return api.download(`/reports/export?${p}`, `designproof-reviews.${format}`) })
  const count = (d: DesignCard[], s: string) => d.filter((x) => x.latest.status === s).length

  return (
    <>
      <PageHeader title="Reports" description="Where every design stands, by its newest version"
        actions={<><Button variant="outline" disabled={save.isPending || !query.data?.length} onClick={() => save.mutate("csv")}><FileSpreadsheet /> Download CSV</Button><Button disabled={save.isPending || !query.data?.length} onClick={() => save.mutate("pdf")}><Download /> Download PDF</Button></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="max-sm:col-span-2"><Label className="mb-2" htmlFor="r-project">Project</Label>
          <Select value={get("projectId") || "all"} onValueChange={(v) => set({ projectId: v === "all" ? null : v })}><SelectTrigger id="r-project" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All projects</SelectItem>{projects.data?.map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}</SelectContent></Select></div>
        <div className="max-sm:col-span-2"><Label className="mb-2" htmlFor="r-status">Status</Label>
          <Select value={get("status") || "all"} onValueChange={(v) => set({ status: v === "all" ? null : v })}><SelectTrigger id="r-status" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{STATUSES.map((s) => <SelectItem key={s} value={s}>{STATUS[s].label}</SelectItem>)}</SelectContent></Select></div>
        <div><Label className="mb-2" htmlFor="r-from">Submitted from</Label><Input id="r-from" type="date" value={get("from")} max={get("to") || undefined} onChange={(e) => set({ from: e.target.value })} /></div>
        <div><Label className="mb-2" htmlFor="r-to">Submitted to</Label><Input id="r-to" type="date" value={get("to")} min={get("from") || undefined} onChange={(e) => set({ to: e.target.value })} /></div>
      </div>
      <Loaded query={query}>
        {(d) => d.length ? (
          <>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-4">
              {[["Designs", d.length], ["Pending review", count(d, "PENDING_REVIEW")], ["Approved", count(d, "APPROVED")], ["Open change requests", d.reduce((n, x) => n + x.openRequests, 0)]].map(([k, v]) => <div key={k} className="bg-card p-4"><dt className="text-sm text-muted-foreground">{k}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{v}</dd></div>)}
            </dl>
            <Card className="py-0">
              <Table>
                <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="pl-4">Design</TableHead><TableHead className="hidden lg:table-cell">Project</TableHead><TableHead>Status</TableHead><TableHead className="hidden md:table-cell">Submitted</TableHead><TableHead className="hidden xl:table-cell">Decided</TableHead><TableHead className="hidden pr-4 text-right sm:table-cell">Open requests</TableHead></TableRow></TableHeader>
                <TableBody>
                  {d.map((x) => (
                    <TableRow key={x.id} className="relative h-14">
                      <TableCell className="pl-4 whitespace-normal"><Link to={`/designs/${x.id}`} className="font-medium after:absolute after:inset-0 hover:underline hover:underline-offset-4">{x.title}</Link><span className="block text-xs text-muted-foreground">Version {x.latest.number}</span></TableCell>
                      <TableCell className="hidden lg:table-cell">{x.project.title}<span className="block text-xs text-muted-foreground">{x.project.client.companyName}</span></TableCell>
                      <TableCell><StatusBadge status={x.latest.status} /></TableCell>
                      <TableCell className="hidden tabular-nums md:table-cell">{formatDate(x.latest.createdAt)}</TableCell>
                      <TableCell className="hidden tabular-nums xl:table-cell">{x.latest.decidedAt ? formatDate(x.latest.decidedAt) : <span className="text-muted-foreground">Not yet</span>}</TableCell>
                      <TableCell className="hidden pr-4 text-right tabular-nums sm:table-cell">{x.openRequests}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </>
        ) : <Empty icon={SearchX} title="No designs match" action={params.size > 0 && <Button variant="outline" onClick={() => set({ projectId: null, status: null, from: null, to: null })}>Clear filters</Button>} />}
      </Loaded>
    </>
  )
}
