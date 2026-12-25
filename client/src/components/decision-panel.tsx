import { useState } from "react"
import { Check, PencilLine, Upload, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { StatusBadge } from "@/components/shared"
import { UploadVersion } from "@/components/record-forms"
import { api } from "@/lib/api"
import { useAction, useAuth } from "@/lib/hooks"
import { formatDate, plural, since } from "@/lib/labels"
import type { DesignFull, VersionFull } from "@/lib/types"

type Decision = "APPROVED" | "CHANGES_REQUESTED" | "REJECTED"
const COPY: Record<Decision, { title: string; text: string; action: string; done: string }> = {
  APPROVED: { title: "Approve this version?", text: "The team will treat it as final. A decision cannot be changed afterwards.", action: "Approve", done: "Design approved" },
  CHANGES_REQUESTED: { title: "Request changes?", text: "The team will work on your open requests and send a new version.", action: "Request changes", done: "Changes requested" },
  REJECTED: { title: "Reject this version?", text: "Use this when the direction is wrong. A decision cannot be changed afterwards.", action: "Reject", done: "Version rejected" },
}

export function DecisionPanel({ design, version, onUploaded }: { design: DesignFull; version: VersionFull; onUploaded: () => void }) {
  const { user } = useAuth()
  const [asking, setAsking] = useState<Decision | null>(null)
  const [note, setNote] = useState("")
  const decide = useAction((status: Decision) => api.post(`/versions/${version.id}/decision`, { status, note }), (_, status) => COPY[status].done)
  const isLatest = design.versions[0].id === version.id
  const isClient = user?.role === "CLIENT"
  const undecided = version.status === "PENDING_REVIEW" || version.status === "CHANGES_REQUESTED"
  const open = version.feedback.filter((f) => f.kind === "REVISION" && !f.addressedAt).length
  const needsNote = asking === "REJECTED" || (asking === "CHANGES_REQUESTED" && open === 0)

  return (
    <section aria-label="Decision" className="border-b p-4">
      <StatusBadge status={version.status} className="text-base" />
      {version.decidedAt ? (
        <div className="mt-2 text-sm text-muted-foreground">
          {version.decisionNote && <p className="mb-1 text-foreground">“{version.decisionNote}”</p>}
          <p>{version.decidedBy?.name ?? "Former user"}, {formatDate(version.decidedAt)}</p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{!isLatest ? "Replaced by a newer version before a decision." : isClient ? `Waiting for your decision for ${since(version.createdAt)}.` : `Waiting on ${design.project.client.companyName} for ${since(version.createdAt)}.`}</p>
      )}
      {isClient && isLatest && undecided && !design.project.isArchived && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button size="lg" onClick={() => setAsking("APPROVED")}><Check /> Approve</Button>
          {version.status === "PENDING_REVIEW" ? <Button size="lg" variant="secondary" onClick={() => setAsking("CHANGES_REQUESTED")}><PencilLine /> Request changes</Button> : <Button size="lg" variant="secondary" onClick={() => setAsking("REJECTED")}><X /> Reject</Button>}
          {version.status === "PENDING_REVIEW" && <Button variant="ghost" className="col-span-2 text-muted-foreground" onClick={() => setAsking("REJECTED")}>Reject this version</Button>}
        </div>
      )}
      {!isClient && isLatest && !design.project.isArchived && (
        <div className="mt-4"><UploadVersion designId={design.id} number={version.number + 1} onDone={onUploaded} trigger={<Button size="lg" className="w-full" variant={version.status === "CHANGES_REQUESTED" ? "default" : "secondary"}><Upload /> Upload version {version.number + 1}</Button>} /></div>
      )}
      <Dialog open={asking !== null} onOpenChange={(next) => { if (!next) { setAsking(null); setNote("") } }}>
        {asking && (
          <DialogContent>
            <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (!decide.isPending && !(needsNote && !note.trim())) decide.mutate(asking, { onSuccess: () => { setAsking(null); setNote("") } }) }}>
              <DialogHeader>
                <DialogTitle>{COPY[asking].title}</DialogTitle>
                <DialogDescription>{design.title}, version {version.number}. {COPY[asking].text}</DialogDescription>
              </DialogHeader>
              {asking !== "REJECTED" && open > 0 && <p className="text-sm text-changes">{asking === "APPROVED" ? `${plural(open, "change request")} on this version ${open === 1 ? "is" : "are"} still open.` : `${plural(open, "change request")} will go to the team.`}</p>}
              <div>
                <Label htmlFor="decision-note" className="mb-2">{asking === "REJECTED" ? "Why are you rejecting it?" : asking === "CHANGES_REQUESTED" ? "Message to the team" : "Message"}{!needsNote && <span className="font-normal text-muted-foreground"> (optional)</span>}</Label>
                <Textarea id="decision-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAsking(null)}>Cancel</Button>
                <Button type="submit" variant={asking === "REJECTED" ? "destructive" : "default"} disabled={decide.isPending || (needsNote && !note.trim())}>{COPY[asking].action}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </section>
  )
}
