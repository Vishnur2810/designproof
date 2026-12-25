import { Link } from "react-router"
import { Timeline, TimelineContent, TimelineDate, TimelineIndicator, TimelineItem } from "@/components/ui/timeline"
import { ago, EVENT, formatDateTime } from "@/lib/labels"
import type { Activity } from "@/lib/types"

export function ActivityList({ items, linked = true }: { items: Activity[]; linked?: boolean }) {
  return (
    <Timeline>
      {items.map((a) => {
        const { icon: Icon } = EVENT[a.type]
        const text = <><span className="font-medium">{a.user?.name ?? "Former user"}</span> <span className="text-foreground/85">{a.summary}</span></>
        const to = a.designId ? `/designs/${a.designId}` : a.project && `/projects/${a.project.id}`
        return (
          <TimelineItem key={a.id}>
            <TimelineIndicator><Icon /></TimelineIndicator>
            <TimelineContent>
              {linked && to ? <Link to={to} className="after:absolute after:inset-x-0 after:top-0 after:bottom-3 after:rounded-md hover:underline hover:underline-offset-4">{text}</Link> : <p>{text}</p>}
              <TimelineDate dateTime={a.createdAt} title={formatDateTime(a.createdAt)}>{ago(a.createdAt)}{a.project && `, ${a.project.client.companyName}`}</TimelineDate>
            </TimelineContent>
          </TimelineItem>
        )
      })}
    </Timeline>
  )
}
