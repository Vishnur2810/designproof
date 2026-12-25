import { useMemo, useState } from "react"
import { ArrowLeft, Download, FileText, MoreHorizontal, Pencil, Trash2 } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate, useParams } from "react-router"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ActivityList } from "@/components/activity-list"
import { CommentThread } from "@/components/blocks/comment-thread"
import { Composer } from "@/components/composer"
import { DecisionPanel } from "@/components/decision-panel"
import { DesignCanvas, type Pins } from "@/components/design-canvas"
import { EditDesign } from "@/components/record-forms"
import { Loaded, StatusBadge } from "@/components/shared"
import { api } from "@/lib/api"
import { useAction, useAuth, useFilters } from "@/lib/hooks"
import { ago, fileSize, formatDate } from "@/lib/labels"
import type { DesignFull, Feedback } from "@/lib/types"
import { cn } from "@/lib/utils"

export default function DesignPage() {
  const { id } = useParams()
  const query = useQuery({ queryKey: ["design", id], queryFn: () => api.get<DesignFull>(`/designs/${id}`), refetchInterval: 30_000 })
  return query.data ? <Review key={query.data.id} design={query.data} /> : <div className="p-6"><Loaded query={query}>{() => null}</Loaded></div>
}

function Review({ design }: { design: DesignFull }) {
  const { user } = useAuth()
  const { get, set } = useFilters()
  const navigate = useNavigate()
  const latest = design.versions[0]
  const version = design.versions.find((v) => String(v.number) === get("v")) ?? latest
  const isLatest = version.id === latest.id
  const [active, setActive] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [tab, setTab] = useState("feedback")
  const isTeam = user?.role !== "CLIENT"
  const canComment = isLatest && !design.project.isArchived
  const canRequest = !isTeam && (version.status === "PENDING_REVIEW" || version.status === "CHANGES_REQUESTED")
  const remove = useAction(() => api.delete(`/designs/${design.id}`), "Design deleted")
  const canDelete = isTeam && design.versions.length === 1 && latest.status === "PENDING_REVIEW" && latest.feedback.length === 0

  // Pins are numbered in the order they were added, across every page of the version.
  const pins: Pins = useMemo(() => new Map(version.feedback.filter((f) => f.x !== null).map((f, i) => [f.id, i + 1])), [version.feedback])
  const carried = isLatest ? design.versions.slice(1).flatMap((v) => v.feedback.filter((f) => f.kind === "REVISION" && !f.addressedAt).map((f) => ({ f, number: v.number }))) : []

  const goTo = (number: number) => { setActive(null); setPage(1); set({ v: number === latest.number ? null : String(number) }) }
  const select = (id: string) => {
    setActive(id)
    setTab("feedback")
    const f = version.feedback.find((x) => x.id === id)
    if (f?.x !== null && f) setPage(f.page)
    requestAnimationFrame(() => document.getElementById(`feedback-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }))
  }
  const thread = (f: Feedback) => <CommentThread key={f.id} feedback={f} pin={pins.get(f.id)} active={active === f.id} onSelect={() => select(f.id)} />

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100svh-3.5rem)] lg:flex-none">
      <title>{`${design.title} | DesignProof`}</title>
      <div className="flex shrink-0 items-center gap-3 border-b px-4 py-3">
        <Button asChild variant="ghost" size="icon" aria-label={`Back to ${design.project.title}`}><Link to={`/projects/${design.project.id}`}><ArrowLeft /></Link></Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg leading-tight font-semibold">{design.title}</h1>
          <p className="truncate text-sm text-muted-foreground">{design.project.client.companyName}, {design.project.title}</p>
        </div>
        <Select value={String(version.number)} onValueChange={(v) => goTo(Number(v))}>
          <SelectTrigger aria-label="Version" className="shrink-0"><SelectValue /></SelectTrigger>
          <SelectContent align="end">{design.versions.map((v) => <SelectItem key={v.id} value={String(v.number)}>Version {v.number}</SelectItem>)}</SelectContent>
        </Select>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="More actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onSelect={() => void api.download(`/versions/${version.id}/file`, version.fileName)}><Download /> Download version {version.number}</DropdownMenuItem>
            {isTeam && <EditDesign design={design} trigger={<DropdownMenuItem onSelect={(e) => e.preventDefault()}><Pencil /> Edit title and description</DropdownMenuItem>} />}
            {canDelete && (
              <AlertDialog>
                <AlertDialogTrigger asChild><DropdownMenuItem variant="destructive" onSelect={(e) => e.preventDefault()}><Trash2 /> Delete design</DropdownMenuItem></AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader><AlertDialogTitle>Delete {design.title}?</AlertDialogTitle><AlertDialogDescription>The file is removed for good. This is possible only because nobody has responded yet.</AlertDialogDescription></AlertDialogHeader>
                  <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => remove.mutate(undefined, { onSuccess: () => void navigate(`/projects/${design.project.id}`) })}>Delete</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="flex h-[58svh] min-w-0 flex-col lg:h-auto lg:flex-1">
          {!isLatest && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-muted px-4 py-2 text-sm">
              <span>You are looking at version {version.number}, from {formatDate(version.createdAt)}.</span>
              <Button size="sm" variant="outline" onClick={() => goTo(latest.number)}>Open version {latest.number}</Button>
            </div>
          )}
          <DesignCanvas key={version.id} version={version} title={design.title} pins={pins} page={page} onPage={setPage} active={active} onActive={select} canComment={canComment} canRequest={canRequest} />
        </div>

        <aside aria-label="Review" className="flex min-h-0 flex-col border-t lg:w-96 lg:border-t-0 lg:border-l">
          <DecisionPanel design={design} version={version} onUploaded={() => { setActive(null); setPage(1); set({ v: null }) }} />
          <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col gap-0">
            <div className="shrink-0 border-b px-4 py-3">
              <TabsList className="w-full">
                <TabsTrigger value="feedback">Feedback</TabsTrigger>
                <TabsTrigger value="versions">Versions</TabsTrigger>
                <TabsTrigger value="activity">Activity</TabsTrigger>
              </TabsList>
            </div>
            <TabsContent tabIndex={-1} value="feedback" className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              {version.feedback.map(thread)}
              {!version.feedback.length && <p className="py-4 text-center text-sm text-muted-foreground">{canComment ? "No feedback yet. Select a spot on the design, or write below about the whole design." : "No feedback was left on this version."}</p>}
              {carried.length > 0 && (
                <section className="space-y-3 pt-3">
                  <h2 className="text-sm font-medium">Still open from earlier versions</h2>
                  {carried.map(({ f, number }) => <CommentThread key={f.id} feedback={f} from={`From version ${number}`} />)}
                </section>
              )}
              {canComment && <div className="border-t pt-4"><Composer key={version.id} versionId={version.id} canRequest={canRequest} /></div>}
            </TabsContent>
            <TabsContent tabIndex={-1} value="versions" className="min-h-0 flex-1 overflow-y-auto p-2">
              <ul>
                {design.versions.map((v) => (
                  <li key={v.id}>
                    <button type="button" onClick={() => goTo(v.number)} aria-current={v.id === version.id ? "true" : undefined} className={cn("w-full rounded-lg p-3 text-left transition-colors hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", v.id === version.id && "bg-accent")}>
                      <span className="flex items-center justify-between gap-2"><span className="font-medium">Version {v.number}</span><StatusBadge status={v.status} /></span>
                      {v.note && <span className="mt-1 block text-sm">{v.note}</span>}
                      <span className="mt-1 block text-xs text-muted-foreground">{v.uploadedBy?.name ?? "Former user"}, {ago(v.createdAt)}</span>
                      <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><FileText className="size-3 shrink-0" /><span className="truncate">{v.fileName}</span><span className="shrink-0">{fileSize(v.size)}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
              {design.description && <p className="border-t p-3 text-sm text-muted-foreground">{design.description}</p>}
            </TabsContent>
            <TabsContent tabIndex={-1} value="activity" className="min-h-0 flex-1 overflow-y-auto p-4"><ActivityList items={design.activities} linked={false} /></TabsContent>
          </Tabs>
        </aside>
      </div>
    </div>
  )
}
