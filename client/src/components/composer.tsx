import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/lib/api"
import { useAction } from "@/lib/hooks"

interface Props { versionId: string; canRequest: boolean; at?: { x: number; y: number; page: number }; autoFocus?: boolean; onDone?: (id: string) => void; onCancel?: () => void }

/** Writes feedback on a version. With "at" it is pinned to that spot. */
export function Composer({ versionId, canRequest, at, autoFocus, onDone, onCancel }: Props) {
  const id = useId()
  const [kind, setKind] = useState<"REVISION" | "COMMENT">(canRequest ? "REVISION" : "COMMENT")
  const [body, setBody] = useState("")
  const actual = canRequest ? kind : "COMMENT"
  const send = useAction(() => api.post<{ id: string }>(`/versions/${versionId}/feedback`, { kind: actual, body, ...at }), actual === "REVISION" ? "Change request added" : "Comment added")
  const submit = () => { if (body.trim() && !send.isPending) send.mutate(undefined, { onSuccess: (f) => { setBody(""); onDone?.(f.id) } }) }
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit() }}>
      {canRequest && (
        <Segmented label="Kind of feedback" value={kind} onChange={setKind} className="mb-3 flex w-full" options={[{ value: "REVISION", label: "Request a change" }, { value: "COMMENT", label: "Comment" }]} />
      )}
      <label htmlFor={id} className="sr-only">{actual === "REVISION" ? "What should change?" : "Your comment"}</label>
      <Textarea id={id} value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} autoFocus={autoFocus} placeholder={actual === "REVISION" ? "What should change?" : at ? "Comment on this spot" : "Comment on the whole design"}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit() }} className="min-h-20" />
      <div className="mt-3 flex justify-end gap-2">
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" variant={at ? "default" : "secondary"} disabled={!body.trim() || send.isPending}>{actual === "REVISION" ? "Add request" : "Add comment"}</Button>
      </div>
    </form>
  )
}
