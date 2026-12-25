// Adapted from blocks.so file-upload-01 (21st.dev/@ephraimduncan/components/file-upload-1), MIT licence.
import { useEffect, useMemo, useRef, useState } from "react"
import { FileText, Trash2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { fileSize } from "@/lib/labels"
import { cn } from "@/lib/utils"

const TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"]
const LIMIT = 10 * 1024 * 1024

export function FileUpload({ file, onChange, error, onError }: { file: File | null; onChange: (file: File | null) => void; error?: string; onError: (message: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const url = useMemo(() => (file?.type.startsWith("image/") ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  const choose = (next: File | undefined) => {
    if (!next) return
    if (!TYPES.includes(next.type)) return onError("Choose a PNG, JPG, WebP, GIF or PDF file.")
    if (next.size > LIMIT) return onError("The file is larger than 10 MB.")
    onError("")
    onChange(next)
  }

  return (
    <div>
      <input ref={input} id="design-file" type="file" accept={TYPES.join(",")} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = "" }} />
      {file ? (
        <div className="flex items-center gap-3 rounded-lg border p-2">
          <div className="grid h-14 w-18 shrink-0 place-items-center overflow-hidden rounded-sm bg-muted">
            {url ? <img src={url} alt="" className="size-full object-cover" /> : <FileText className="size-5 text-muted-foreground" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm">{file.name}</p>
            <p className="text-sm text-muted-foreground">{fileSize(file.size)}</p>
          </div>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove file" onClick={() => onChange(null)}><Trash2 /></Button>
        </div>
      ) : (
        <button
          type="button" aria-describedby={error ? "design-file-error" : undefined}
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files[0]) }}
          className={cn("flex w-full flex-col items-center rounded-lg border-2 border-dashed p-8 text-center transition-colors hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", over && "border-foreground bg-accent/60", error && "border-destructive")}
        >
          <span className="mb-3 rounded-full bg-muted p-3"><Upload className="size-5 text-muted-foreground" /></span>
          <span className="text-sm font-medium">Drop a file here, or choose one</span>
          <span className="mt-1 text-sm text-muted-foreground">Image or PDF, up to 10 MB</span>
        </button>
      )}
      {error && <p id="design-file-error" role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  )
}
