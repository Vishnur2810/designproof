import { useEffect, useRef, useState, type MouseEvent } from "react"
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { Composer } from "@/components/composer"
import { openPdf, PdfPage } from "@/components/pdf-page"
import { useIsMobile } from "@/hooks/use-mobile"
import { useFile } from "@/lib/hooks"
import type { Feedback, VersionFull } from "@/lib/types"
import { cn } from "@/lib/utils"

const ZOOM = [1, 1.5, 2, 3]
export type Pins = Map<string, number>

interface Props {
  version: VersionFull; title: string; pins: Pins; page: number; onPage: (page: number) => void
  active: string | null; onActive: (id: string) => void; canComment: boolean; canRequest: boolean
}

export function DesignCanvas({ version, title, pins, page, onPage, active, onActive, canComment, canRequest }: Props) {
  const file = useFile(version.id, "file")
  const pdf = version.mimeType === "application/pdf"
  const box = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState({ width: 0, height: 0 })
  const [zoom, setZoom] = useState(0)
  const [draft, setDraft] = useState<{ x: number; y: number } | null>(null)
  const [sheet, setSheet] = useState<{ pages: number; width: number; height: number } | null>(null)
  const blob = file.data?.blob
  const isMobile = useIsMobile()

  useEffect(() => {
    if (!box.current) return
    const watch = new ResizeObserver(([entry]) => setArea({ width: entry.contentRect.width, height: entry.contentRect.height }))
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [])

  useEffect(() => {
    if (!pdf || !blob) return
    let stopped = false
    void openPdf(blob).then(async (doc) => {
      const { width, height } = (await doc.getPage(Math.min(page, doc.numPages))).getViewport({ scale: 1.6 })
      if (!stopped) setSheet({ pages: doc.numPages, width, height })
    }).catch(() => { if (!stopped) setSheet({ pages: 1, width: 600, height: 300 }) })
    return () => { stopped = true }
  }, [pdf, blob, page])

  const natural = pdf ? sheet : { width: version.width ?? 1200, height: version.height ?? 800, pages: 1 }
  // The whole design fits the space first. Zoom grows from there.
  const fit = natural && area.width ? Math.min(area.width, natural.width, area.height * (natural.width / natural.height)) : 0
  const width = Math.round(fit * ZOOM[zoom])
  const pages = natural?.pages ?? 1
  const shown = version.feedback.filter((f): f is Feedback & { x: number; y: number } => f.x !== null && f.y !== null && f.page === page)

  const place = (e: MouseEvent<HTMLDivElement>) => {
    if (!canComment || draft) return
    const r = e.currentTarget.getBoundingClientRect()
    const share = (n: number) => Math.min(1, Math.max(0, Math.round(n * 10_000) / 10_000))
    setDraft({ x: share((e.clientX - r.left) / r.width), y: share((e.clientY - r.top) / r.height) })
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-canvas">
      <div className="min-h-0 flex-1 overflow-auto p-4 md:p-8">
        <div ref={box} className="flex size-full min-h-60">
          {file.isError && <div role="alert" className="m-auto text-center text-sm"><p>{file.error.message}</p><Button variant="outline" className="mt-3" onClick={() => void file.refetch()}>Try again</Button></div>}
          {file.isPending && <Skeleton className="m-auto h-3/4 w-3/4" />}
          {file.data && width > 0 && natural && (
            <div className={cn("relative m-auto shrink-0", canComment && "cursor-crosshair")} style={{ width, height: width * (natural.height / natural.width) }} onClick={place}>
              {pdf ? <PdfPage blob={file.data.blob} page={page} width={width} className="size-full" /> : <img src={file.data.url} alt={`${title}, version ${version.number}`} className="size-full" draggable={false} />}
              {shown.map((f) => (
                <button key={f.id} type="button" aria-label={`Pin ${pins.get(f.id)}: ${f.body}`} aria-pressed={active === f.id}
                  onClick={(e) => { e.stopPropagation(); onActive(f.id) }} style={{ left: `${f.x * 100}%`, top: `${f.y * 100}%` }}
                  className={cn("absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-black bg-white text-xs font-bold text-black tabular-nums shadow-[0_0_0_1.5px_white] transition-transform after:absolute after:-inset-2 hover:scale-110 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-white", f.addressedAt && "bg-neutral-300", active === f.id && "z-10 scale-125 bg-black text-white")}>
                  {pins.get(f.id)}
                </button>
              ))}
              {draft && (
                <Popover open onOpenChange={(open) => { if (!open) setDraft(null) }}>
                  <PopoverAnchor asChild><span className="absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-black bg-white shadow-[0_0_0_1.5px_white]" style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }} /></PopoverAnchor>
                  <PopoverContent side={isMobile ? "bottom" : "right"} align={isMobile ? "center" : "start"} collisionPadding={16} onInteractOutside={(e) => e.preventDefault()} aria-label="Feedback on this spot" className="w-80 max-w-[calc(100vw-2rem)]" onClick={(e) => e.stopPropagation()}>
                    <Composer versionId={version.id} canRequest={canRequest} at={{ ...draft, page }} autoFocus onDone={(id) => { setDraft(null); if (id) onActive(id) }} onCancel={() => setDraft(null)} />
                  </PopoverContent>
                </Popover>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t bg-background px-3 py-2">
        <p className={cn("text-sm text-muted-foreground max-sm:text-xs", pages > 1 && "max-sm:sr-only")}>{canComment ? "Select a spot on the design to leave feedback." : "Feedback is closed on this version."}</p>
        <div className={cn("flex shrink-0 items-center gap-1", pages > 1 && "max-sm:w-full max-sm:justify-between")}>
          {pages > 1 && (
            <div className="flex items-center gap-1 sm:mr-4">
              <Button variant="ghost" size="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => { setDraft(null); onPage(page - 1) }}><ChevronLeft /></Button>
              <span className="min-w-20 text-center text-sm tabular-nums">Page {page} of {pages}</span>
              <Button variant="ghost" size="icon" aria-label="Next page" disabled={page >= pages} onClick={() => { setDraft(null); onPage(page + 1) }}><ChevronRight /></Button>
            </div>
          )}
          <div className="flex items-center gap-1 max-sm:ml-auto">
            <Button variant="ghost" size="icon" aria-label="Zoom out" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}><Minus /></Button>
            <span className="min-w-12 text-center text-sm tabular-nums">{zoom === 0 ? "Fit" : `${ZOOM[zoom] * 100}%`}</span>
            <Button variant="ghost" size="icon" aria-label="Zoom in" disabled={zoom === ZOOM.length - 1} onClick={() => setZoom(zoom + 1)}><Plus /></Button>
          </div>
        </div>
      </div>
    </div>
  )
}
