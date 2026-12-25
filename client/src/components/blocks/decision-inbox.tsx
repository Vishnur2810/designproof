// Adapted from AffectUI decision-inbox (21st.dev/@flohoeller/components/decision-inbox), MIT licence.
// Decisions open the review instead of being answered here, so nobody approves a design unseen.
import { ArrowRight, CheckCircle2, CircleDashed } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@/components/ui/button"
import { Thumb } from "@/components/shared"
import { plural, since } from "@/lib/labels"
import type { DesignCard } from "@/lib/types"

export function DecisionInbox({ designs }: { designs: DesignCard[] }) {
  return (
    <section className="rounded-xl bg-muted p-1" aria-labelledby="decisions-title">
      <header className="flex items-start gap-2 px-3 pt-2 pb-3">
        {designs.length ? <CircleDashed aria-hidden="true" className="my-1 size-4 shrink-0" /> : <CheckCircle2 aria-hidden="true" className="my-1 size-4 shrink-0 text-approved" />}
        <h2 id="decisions-title" className="text-base font-medium">{designs.length ? `${plural(designs.length, "design")} ${designs.length === 1 ? "needs" : "need"} your decision` : "Nothing needs your decision"}</h2>
      </header>
      <ul className="divide-y overflow-hidden rounded-sm bg-card">
        {designs.map((d, i) => (
          <li key={d.id} className="flex flex-wrap items-center gap-4 p-4">
            <Thumb version={d.latest} className="h-20 w-28 shrink-0 rounded-md" />
            <div className="min-w-0 flex-1 basis-40">
              <p className="font-medium">{d.title}, version {d.latest.number}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{d.project.title}. Waiting for {since(d.latest.createdAt)}.</p>
            </div>
            <Button asChild variant={i === 0 ? "default" : "secondary"} className="max-sm:w-full"><Link to={`/designs/${d.id}`}>Review<span className="sr-only"> {d.title}</span> <ArrowRight /></Link></Button>
          </li>
        ))}
        {!designs.length && <li className="p-4 text-sm text-muted-foreground">New designs and versions appear here when they are ready for you.</li>}
      </ul>
    </section>
  )
}
