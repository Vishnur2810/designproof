import { useEffect, useRef, useState } from "react"
import type { PDFDocumentProxy } from "pdfjs-dist"
import { cn } from "@/lib/utils"

/** pdf.js is large, so it is loaded only when somebody opens a PDF. */
const load = async (blob: Blob) => {
  const pdfjs = await import("pdfjs-dist")
  pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default
  return pdfjs.getDocument({ data: await blob.arrayBuffer() }).promise
}
const documents = new WeakMap<Blob, Promise<PDFDocumentProxy>>()
export const openPdf = (blob: Blob) => {
  let doc = documents.get(blob)
  if (!doc) documents.set(blob, (doc = load(blob)))
  return doc
}

export function PdfPage({ blob, page, width, className }: { blob: Blob; page: number; width: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let stopped = false
    let cancel = () => {}
    void (async () => {
      try {
        const sheet = await (await openPdf(blob)).getPage(page)
        const target = canvas.current
        if (stopped || !target) return
        const scale = (width * Math.min(devicePixelRatio, 2)) / sheet.getViewport({ scale: 1 }).width
        const viewport = sheet.getViewport({ scale })
        target.width = viewport.width
        target.height = viewport.height
        const task = sheet.render({ canvas: target, viewport })
        cancel = () => task.cancel()
        await task.promise
      } catch (error) {
        if (!stopped && (error as Error).name !== "RenderingCancelledException") setFailed(true)
      }
    })()
    return () => { stopped = true; cancel() }
  }, [blob, page, width])
  if (failed) return <p className="p-6 text-center text-sm text-muted-foreground">This PDF cannot be shown here. Download it to open it.</p>
  return <canvas ref={canvas} className={cn("block", className)} />
}
