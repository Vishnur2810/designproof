import { CheckCircle2, CircleDashed, FileUp, FolderPlus, KeyRound, Layers, ListChecks, MessageSquare, PencilLine, Reply, Stamp, XCircle, type LucideIcon } from "lucide-react"
import type { EventType, Status } from "./types"

export const STATUS: Record<Status, { label: string; icon: LucideIcon; tone: string; bar: string }> = {
  PENDING_REVIEW: { label: "Pending review", icon: CircleDashed, tone: "text-foreground", bar: "bg-foreground" },
  CHANGES_REQUESTED: { label: "Changes requested", icon: PencilLine, tone: "text-changes", bar: "bg-changes" },
  APPROVED: { label: "Approved", icon: CheckCircle2, tone: "text-approved", bar: "bg-approved" },
  REJECTED: { label: "Rejected", icon: XCircle, tone: "text-rejected", bar: "bg-rejected" },
}
export const STATUSES = Object.keys(STATUS) as Status[]

export const EVENT: Record<EventType, { icon: LucideIcon; label: string }> = {
  PROJECT: { icon: FolderPlus, label: "Projects" }, UPLOAD: { icon: FileUp, label: "Uploads" }, VERSION: { icon: Layers, label: "New versions" },
  COMMENT: { icon: MessageSquare, label: "Comments" }, REVISION: { icon: PencilLine, label: "Change requests" }, REPLY: { icon: Reply, label: "Replies" },
  ADDRESSED: { icon: ListChecks, label: "Requests addressed" }, DECISION: { icon: Stamp, label: "Decisions" }, ACCESS: { icon: KeyRound, label: "Access" },
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", ...(iso.endsWith("T00:00:00.000Z") && { timeZone: "UTC" }) })
export const formatDateTime = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })

/** "3 hours", "2 days": how long ago something happened. */
export function since(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
  if (minutes < 60) return plural(Math.max(1, minutes), "minute")
  const hours = Math.round(minutes / 60)
  if (hours < 24) return plural(hours, "hour")
  const days = Math.round(hours / 24)
  return days < 60 ? plural(days, "day") : plural(Math.round(days / 30), "month")
}
export const ago = (iso: string) => (Date.now() - new Date(iso).getTime() < 60_000 ? "Just now" : `${since(iso)} ago`)
export const hoursText = (hours: number) => (hours < 1 ? "Under 1 hour" : hours < 48 ? plural(hours, "hour") : plural(Math.round(hours / 24), "day"))
export const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)
export const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase()
