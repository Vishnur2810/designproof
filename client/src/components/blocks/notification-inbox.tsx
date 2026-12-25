// Adapted from Ruixen UI notification-inbox-popover (21st.dev/@ruixen.ui), MIT licence. Sound and hover lift were removed.
import { AnimatePresence, motion } from "motion/react"
import { Bell } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { api } from "@/lib/api"
import { useAction } from "@/lib/hooks"
import { ago, EVENT } from "@/lib/labels"
import type { Notifications } from "@/lib/types"
import { cn } from "@/lib/utils"

export function NotificationInbox() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { data } = useQuery({ queryKey: ["notifications"], queryFn: () => api.get<Notifications>("/notifications"), refetchInterval: 30_000 })
  const read = useAction((id?: string) => api.post("/notifications/read", { id }))
  const unread = data?.unread ?? 0

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
          <Bell />
          <AnimatePresence>
            {unread > 0 && (
              <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }}
                className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-foreground px-1 text-[10px] font-semibold text-background tabular-nums">{unread > 99 ? "99+" : unread}</motion.span>
            )}
          </AnimatePresence>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-2rem))] gap-0 p-0">
        <div className="flex h-12 items-center justify-between border-b px-4">
          <h2 className="text-sm font-medium">Notifications</h2>
          {unread > 0 && <Button variant="ghost" size="sm" onClick={() => read.mutate(undefined)}>Mark all as read</Button>}
        </div>
        <ul className="max-h-96 divide-y overflow-y-auto">
          {data?.items.map((n) => {
            const { icon: Icon } = EVENT[n.type]
            return (
              <li key={n.id}>
                <button type="button" className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                  onClick={() => { if (!n.readAt) read.mutate(n.id); setOpen(false); void navigate(n.link) }}>
                  <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-sm", n.readAt ? "text-muted-foreground" : "font-medium")}>{n.text}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{ago(n.createdAt)}</span>
                  </span>
                  {!n.readAt && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-foreground"><span className="sr-only">Unread</span></span>}
                </button>
              </li>
            )
          })}
          {data?.items.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted-foreground">Nothing yet. New versions, feedback and decisions show up here.</li>}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
