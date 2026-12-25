// Adapted from AffectUI comment-thread (21st.dev/@flohoeller/components/comment-thread), MIT licence.
// The assistant was removed. Numbered pins, change requests and "addressed" were added.
import { useState } from "react"
import { ArrowUp, Check, PencilLine, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PersonAvatar } from "@/components/shared"
import { api } from "@/lib/api"
import { useAction, useAuth } from "@/lib/hooks"
import { ago, formatDateTime } from "@/lib/labels"
import type { Feedback, Person } from "@/lib/types"
import { cn } from "@/lib/utils"

function Message({ author, at, body }: { author: Person | null; at: string; body: string }) {
  return (
    <div>
      <div className="flex items-center gap-2 text-sm">
        <PersonAvatar name={author?.name ?? "Former user"} />
        <span className="truncate font-medium">{author?.name ?? "Former user"}</span>
        <time dateTime={at} title={formatDateTime(at)} className="shrink-0 text-xs text-muted-foreground">{ago(at)}</time>
      </div>
      <p className="mt-1.5 pl-8 text-sm break-words whitespace-pre-wrap">{body}</p>
    </div>
  )
}

export function CommentThread({ feedback: f, pin, active, onSelect, from }: { feedback: Feedback; pin?: number; active?: boolean; onSelect?: () => void; from?: string }) {
  const { user } = useAuth()
  const [draft, setDraft] = useState("")
  const reply = useAction((body: string) => api.post(`/feedback/${f.id}/replies`, { body }))
  const address = useAction((isAddressed: boolean) => api.patch(`/feedback/${f.id}`, { isAddressed }), (_, done) => (done ? "Marked as addressed" : "Request reopened"))
  const revision = f.kind === "REVISION"
  const done = Boolean(f.addressedAt)
  const isTeam = user?.role !== "CLIENT"

  return (
    <article id={`feedback-${f.id}`} className={cn("scroll-mt-4 rounded-lg border bg-card p-3 transition-colors", active && "border-foreground/60")}>
      {(revision || pin || from) && (
        <div className="mb-3 flex min-h-6 flex-wrap items-center gap-2 text-xs">
          {pin && <button type="button" onClick={onSelect} aria-label={`Show pin ${pin} on the design`} className={cn("relative grid size-6 after:absolute after:-inset-2.5 place-items-center rounded-full bg-secondary font-semibold tabular-nums hover:bg-foreground hover:text-background", active && "bg-foreground text-background")}>{pin}</button>}
          {revision && <span className={cn("inline-flex items-center gap-1 font-medium", done ? "text-approved" : "text-changes")}>{done ? <Check className="size-3.5" /> : <PencilLine className="size-3.5" />}{done ? `Addressed by ${f.addressedBy?.name ?? "the team"}` : "Change request, open"}</span>}
          {!revision && pin && <span className="text-muted-foreground">Comment</span>}
          {from && <span className="text-muted-foreground">{from}</span>}
        </div>
      )}
      <Message author={f.author} at={f.createdAt} body={f.body} />
      {f.replies.length > 0 && <div className="mt-3 ml-3 space-y-3 border-l pl-4">{f.replies.map((r) => <Message key={r.id} author={r.author} at={r.createdAt} body={r.body} />)}</div>}
      <form className="mt-3 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (draft.trim() && !reply.isPending) reply.mutate(draft, { onSuccess: () => setDraft("") }) }}>
        <Input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={2000} placeholder="Reply" aria-label={`Reply to ${f.author?.name ?? "this feedback"}`} />
        {draft.trim() ? (
          <Button type="submit" size="icon" aria-label="Send reply" disabled={reply.isPending}><ArrowUp /></Button>
        ) : revision && isTeam && !done ? (
          <Button type="button" variant="outline" disabled={address.isPending} onClick={() => address.mutate(true)}><Check /> Mark as addressed</Button>
        ) : revision && done ? (
          <Button type="button" variant="ghost" disabled={address.isPending} onClick={() => address.mutate(false)}><RotateCcw /> Reopen</Button>
        ) : null}
      </form>
    </article>
  )
}
