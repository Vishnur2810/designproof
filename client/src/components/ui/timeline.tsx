// Adapted from the ReUI Timeline (21st.dev/@sean0205), MIT licence. Steps were removed: this one lists past events.
import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

export const Timeline = ({ className, ...props }: ComponentProps<"ol">) => <ol data-slot="timeline" className={cn("flex flex-col", className)} {...props} />

export const TimelineItem = ({ className, ...props }: ComponentProps<"li">) => <li data-slot="timeline-item" className={cn("group/timeline-item relative flex gap-3 pb-6 last:pb-0", className)} {...props} />

export function TimelineIndicator({ className, ...props }: ComponentProps<"span">) {
  return (
    <>
      <span aria-hidden="true" className="absolute top-9 bottom-1 left-3.5 w-px bg-border group-last/timeline-item:hidden" />
      <span data-slot="timeline-indicator" aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-full border bg-card text-muted-foreground [&_svg]:size-3.5", className)} {...props} />
    </>
  )
}
export const TimelineContent = ({ className, ...props }: ComponentProps<"div">) => <div data-slot="timeline-content" className={cn("min-w-0 flex-1 pt-1 text-sm", className)} {...props} />
export const TimelineDate = ({ className, ...props }: ComponentProps<"time">) => <time data-slot="timeline-date" className={cn("mt-1 block text-xs text-muted-foreground", className)} {...props} />
