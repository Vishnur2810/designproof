import { useEffect, useRef, type ReactNode } from "react"
import { FileText, ImageOff, type LucideIcon } from "lucide-react"
import type { UseQueryResult } from "@tanstack/react-query"
import { Link } from "react-router"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { PdfPage } from "@/components/pdf-page"
import { useFile } from "@/lib/hooks"
import { ago, initials, plural, STATUS } from "@/lib/labels"
import type { DesignCard as Design, Status, Version } from "@/lib/types"
import { cn } from "@/lib/utils"

export const PersonAvatar = ({ name }: { name: string }) => <Avatar size="sm" aria-hidden="true"><AvatarFallback className="text-[10px]">{initials(name)}</AvatarFallback></Avatar>

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const { icon: Icon, label, tone } = STATUS[status]
  return <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-sm font-medium whitespace-nowrap", tone, className)}><Icon aria-hidden="true" className="size-4" />{label}</span>
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { document.title = `${title} | DesignProof` }, [title])
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 ref={heading} className="text-2xl font-semibold tracking-tight break-words">{title}</h1>
        {description && <div className="mt-1 max-w-prose text-sm text-muted-foreground">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Empty({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center">
      <Icon aria-hidden="true" className="size-6 text-muted-foreground" />
      <p className="mt-4 font-medium">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Shows a loading shape, or the reason something failed with a way to retry, or the content. */
export function Loaded<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return <>{children(query.data)}</>
  if (query.isError) {
    return (
      <div role="alert" className="flex flex-col items-center rounded-xl border px-6 py-16 text-center">
        <p className="font-medium">{query.error.message}</p>
        <Button variant="outline" className="mt-4" onClick={() => void query.refetch()}>Try again</Button>
      </div>
    )
  }
  return <div role="status" aria-label="Loading" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-44 rounded-xl" />)}</div>
}

/** A private preview. PDFs show their first page. */
export function Thumb({ version, className, badge }: { version: Pick<Version, "id" | "mimeType">; className?: string; badge?: boolean }) {
  const pdf = version.mimeType === "application/pdf"
  const file = useFile(version.id, pdf ? "file" : "thumb")
  return (
    <div className={cn("relative overflow-hidden bg-canvas", className)}>
      {file.isPending && <Skeleton className="size-full rounded-none" />}
      {file.isError && <div className="grid size-full place-items-center text-muted-foreground"><ImageOff className="size-5" /><span className="sr-only">Preview not available</span></div>}
      {file.data && (pdf
        ? <><PdfPage blob={file.data.blob} page={1} width={420} className="w-full" />{badge && <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-background/85 px-2 py-1 text-xs"><FileText className="size-3" /> PDF</span>}</>
        : <img src={file.data.url} alt="" className="size-full object-cover object-left-top" />)}
    </div>
  )
}

export function DesignTile({ design: d, showProject = true }: { design: Design; showProject?: boolean }) {
  return (
    <Link to={`/designs/${d.id}`} className="group flex flex-col overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 transition-shadow hover:ring-foreground/35 focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none">
      <Thumb version={d.latest} className="aspect-4/3 border-b" badge />
      <div className="flex flex-1 flex-col p-4">
        <h2 className="font-medium">{d.title}</h2>
        {showProject && <p className="mt-0.5 truncate text-sm text-muted-foreground">{d.project.client.companyName}, {d.project.title}</p>}
        {d.openRequests > 0 && <p className="mt-1 text-sm text-changes">{plural(d.openRequests, "open change request")}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-4">
          <StatusBadge status={d.latest.status} />
          <span className="text-xs text-muted-foreground">Version {d.latest.number}, {ago(d.latest.createdAt)}</span>
        </div>
      </div>
    </Link>
  )
}

export const DesignGrid = ({ designs, showProject }: { designs: Design[]; showProject?: boolean }) => (
  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{designs.map((d) => <DesignTile key={d.id} design={d} showProject={showProject} />)}</div>
)
