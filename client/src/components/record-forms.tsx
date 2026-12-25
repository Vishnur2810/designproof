import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router"
import { toast } from "sonner"
import { FormDialog, type FieldDef, type Values } from "./form-dialog"
import { api } from "@/lib/api"
import type { Client, ClientRow } from "@/lib/types"

const form = (values: Values) => {
  const data = new FormData()
  for (const [k, v] of Object.entries(values)) if (v instanceof File || typeof v === "string") data.append(k, v)
  return data
}

export function UploadDesign({ projectId, trigger }: { projectId: string; trigger: ReactNode }) {
  const navigate = useNavigate()
  return (
    <FormDialog trigger={trigger} title="Add a design" description="Everyone with access to this project is told that it is ready to review." submitLabel="Send for review"
      fields={[{ name: "file", label: "File", type: "file" }, { name: "title", label: "Design title", hint: "For example: Home page" }, { name: "description", label: "Description", type: "textarea", optional: true }]}
      onSubmit={async (v) => { const d = await api.post<{ id: string }>(`/projects/${projectId}/designs`, form(v)); toast.success("Sent for review"); void navigate(`/designs/${d.id}`) }} />
  )
}

export function UploadVersion({ designId, number, trigger, onDone }: { designId: string; number: number; trigger: ReactNode; onDone: () => void }) {
  return (
    <FormDialog trigger={trigger} title={`Upload version ${number}`} description="This starts a new review. Earlier versions keep their files, feedback and decisions." submitLabel="Send for review"
      fields={[{ name: "file", label: "File", type: "file" }, { name: "note", label: "What changed", type: "textarea", optional: true }]}
      onSubmit={async (v) => { await api.post(`/designs/${designId}/versions`, form(v)); toast.success(`Version ${number} sent for review`); onDone() }} />
  )
}

export function EditDesign({ design, trigger }: { design: { id: string; title: string; description: string | null }; trigger: ReactNode }) {
  return <FormDialog trigger={trigger} title="Edit design" submitLabel="Save changes" initial={{ title: design.title, description: design.description ?? "" }}
    fields={[{ name: "title", label: "Design title" }, { name: "description", label: "Description", type: "textarea", optional: true }]} onSubmit={(v) => api.put(`/designs/${design.id}`, v)} />
}

export function ProjectForm({ project, clientId, trigger }: { project?: { id: string; title: string; description: string | null; dueDate: string | null; client: { id: string } }; clientId?: string; trigger: ReactNode }) {
  const navigate = useNavigate()
  const clients = useQuery({ queryKey: ["clients", ""], queryFn: () => api.get<ClientRow[]>("/clients"), enabled: !project })
  const fields: FieldDef[] = [
    { name: "title", label: "Project title" },
    ...(project ? [] : [{ name: "clientId", label: "Client", type: "select" as const, options: clients.data?.map((c) => ({ value: c.id, label: c.companyName })) ?? [] }]),
    { name: "description", label: "Description", type: "textarea", optional: true },
    { name: "dueDate", label: "Due date", type: "date", optional: true },
  ]
  return (
    <FormDialog trigger={trigger} title={project ? "Edit project" : "New project"} submitLabel={project ? "Save changes" : "Create project"} fields={fields}
      initial={project ? { title: project.title, description: project.description ?? "", dueDate: project.dueDate?.slice(0, 10) ?? "" } : { clientId: clientId ?? "" }}
      onSubmit={async (v) => {
        if (project) return api.put(`/projects/${project.id}`, { ...v, clientId: project.client.id })
        const made = await api.post<{ id: string }>("/projects", v)
        toast.success("Project created")
        void navigate(`/projects/${made.id}`)
      }} />
  )
}

export function ClientForm({ client, trigger }: { client?: Client; trigger: ReactNode }) {
  const navigate = useNavigate()
  return (
    <FormDialog trigger={trigger} title={client ? "Edit client" : "New client"} submitLabel={client ? "Save changes" : "Add client"}
      initial={client && { companyName: client.companyName, contactName: client.contactName, email: client.email ?? "", phone: client.phone ?? "", notes: client.notes ?? "" }}
      fields={[{ name: "companyName", label: "Company name" }, { name: "contactName", label: "Contact name" }, { name: "email", label: "Email", type: "email", optional: true }, { name: "phone", label: "Phone", type: "tel", optional: true }, { name: "notes", label: "Notes for the team", type: "textarea", optional: true, hint: "Clients never see this." }]}
      onSubmit={async (v) => { if (client) return api.put(`/clients/${client.id}`, v); const made = await api.post<{ id: string }>("/clients", v); toast.success("Client added"); void navigate(`/clients/${made.id}`) }} />
  )
}

const passwordField: FieldDef = { name: "password", label: "First password", type: "password", autoComplete: "new-password", hint: "8 characters or more. Share it with them privately." }

export function AccountForm({ clientId, projects, trigger }: { clientId: string; projects: { id: string; title: string }[]; trigger: ReactNode }) {
  return (
    <FormDialog trigger={trigger} title="Add a client account" description="This person can sign in, review designs and decide on them." submitLabel="Create account"
      fields={[{ name: "name", label: "Name" }, { name: "email", label: "Email", type: "email" }, passwordField, ...(projects.length ? [{ name: "projectIds", label: "Projects they can open", type: "checks" as const, optional: true, options: projects.map((p) => ({ value: p.id, label: p.title })) }] : [])]}
      onSubmit={async (v) => { await api.post(`/clients/${clientId}/accounts`, v); toast.success("Account created") }} />
  )
}

export function TeammateForm({ trigger }: { trigger: ReactNode }) {
  return (
    <FormDialog trigger={trigger} title="Add a teammate" submitLabel="Create account" initial={{ role: "TEAM" }}
      fields={[{ name: "name", label: "Name" }, { name: "email", label: "Email", type: "email" }, passwordField, { name: "role", label: "Role", type: "select", options: [{ value: "TEAM", label: "Team member" }, { value: "ADMIN", label: "Admin, also manages teammates" }] }]}
      onSubmit={async (v) => { await api.post("/users", v); toast.success("Account created") }} />
  )
}

export function ResetPassword({ path, name, trigger }: { path: string; name: string; trigger: ReactNode }) {
  return <FormDialog trigger={trigger} title={`Set a new password for ${name}`} submitLabel="Save password" fields={[{ ...passwordField, label: "New password" }]} onSubmit={async (v) => { await api.patch(path, v); toast.success("Password changed") }} />
}

export function OwnPassword({ trigger }: { trigger: ReactNode }) {
  return <FormDialog trigger={trigger} title="Change your password" submitLabel="Save password"
    fields={[{ name: "currentPassword", label: "Current password", type: "password", autoComplete: "current-password" }, { name: "newPassword", label: "New password", type: "password", autoComplete: "new-password", hint: "8 characters or more." }]}
    onSubmit={async (v) => { await api.post("/auth/password", v); toast.success("Password changed") }} />
}
