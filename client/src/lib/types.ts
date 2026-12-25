export type Role = "ADMIN" | "TEAM" | "CLIENT"
export type Status = "PENDING_REVIEW" | "CHANGES_REQUESTED" | "APPROVED" | "REJECTED"
export type EventType = "PROJECT" | "UPLOAD" | "VERSION" | "COMMENT" | "REVISION" | "REPLY" | "ADDRESSED" | "DECISION" | "ACCESS"

export interface User { id: string; name: string; email: string; role: Role; clientId: string | null; company: string | null }
export interface Person { id: string; name: string; role: Role }
export interface Account { id: string; name: string; email: string; role: Role; isActive: boolean; createdAt: string; access?: { projectId: string }[] }
export interface ClientRef { id: string; companyName: string; isSample: boolean }

export interface Version {
  id: string; number: number; fileName: string; mimeType: string; size: number; width: number | null; height: number | null; note: string | null
  status: Status; createdAt: string; decidedAt: string | null; decisionNote: string | null; uploadedBy: Person | null; decidedBy: Person | null
}
export interface Reply { id: string; body: string; createdAt: string; author: Person | null }
export interface Feedback {
  id: string; kind: "COMMENT" | "REVISION"; body: string; x: number | null; y: number | null; page: number; createdAt: string
  author: Person | null; addressedAt: string | null; addressedBy: Person | null; replies: Reply[]
}
export interface VersionFull extends Version { feedback: Feedback[] }
export interface Activity { id: string; type: EventType; summary: string; createdAt: string; designId: string | null; user: Person | null; project?: { id: string; title: string; client: { companyName: string } } }

export interface DesignCard {
  id: string; title: string; description: string | null; createdAt: string; latest: Version; versionCount: number; openRequests: number
  project: { id: string; title: string; dueDate: string | null; client: ClientRef }
}
export interface DesignFull { id: string; title: string; description: string | null; project: { id: string; title: string; isArchived: boolean; client: ClientRef }; versions: VersionFull[]; activities: Activity[] }

export interface Project {
  id: string; title: string; description: string | null; dueDate: string | null; isArchived: boolean; client: ClientRef
  designCount: number; reviewerCount: number; pending: number; changes: number; approved: number; rejected: number; covers: { id: string; mimeType: string }[]
}
export interface ProjectFull { id: string; title: string; description: string | null; dueDate: string | null; isArchived: boolean; client: ClientRef; designs: DesignCard[]; reviewers: { id: string; name: string; email: string; isActive: boolean; hasAccess: boolean }[] }

export interface Client { id: string; companyName: string; contactName: string; email: string | null; phone: string | null; notes: string | null; isArchived: boolean; isSample: boolean }
export interface ClientRow extends Client { _count: { projects: number; users: number } }
export interface ClientFull extends Client { users: Account[]; projects: { id: string; title: string; isArchived: boolean; dueDate: string | null; _count: { designs: number } }[] }

export interface Dashboard {
  pending: number; changes: number; approved: number; rejected: number; openRequests: number; averageDecisionHours: number | null; hasSample: boolean
  months: { month: string; sent: number; approved: number }[]
  requests: { id: string; body: string; createdAt: string; author: { name: string } | null; version: { number: number; design: { id: string; title: string } } }[]
  waiting: DesignCard[]; recent: DesignCard[]
}
export interface Notifications { unread: number; items: { id: string; type: EventType; text: string; link: string; readAt: string | null; createdAt: string }[] }
