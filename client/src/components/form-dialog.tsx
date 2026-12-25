import { useRef, useState, type FormEvent, type ReactNode } from "react"
import { Loader2 } from "lucide-react"
import { useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { FileUpload } from "@/components/blocks/file-upload"
import { ApiError } from "@/lib/api"
import { refresh } from "@/lib/hooks"

type Value = string | string[] | File | null
export type Values = Record<string, Value>
export interface FieldDef {
  name: string
  label: string
  type?: "text" | "email" | "tel" | "password" | "textarea" | "select" | "date" | "checks" | "file"
  options?: { value: string; label: string }[]
  optional?: boolean
  hint?: string
  autoComplete?: string
}
interface Props {
  trigger: ReactNode
  title: string
  description?: string
  fields: FieldDef[]
  initial?: Values
  submitLabel: string
  /** Empty boxes arrive as null. Errors thrown here are shown beside their fields. */
  onSubmit: (values: Values) => Promise<unknown>
}

export function FormDialog(props: Props) {
  const [open, setOpen] = useState(false)
  const dirty = useRef(false)
  return (
    <Dialog open={open} onOpenChange={(next) => { dirty.current = false; setOpen(next) }}>
      <DialogTrigger asChild>{props.trigger}</DialogTrigger>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-lg"
        // A stray click outside must not throw away what was typed.
        onInteractOutside={(e) => { if (dirty.current) e.preventDefault() }}
        {...(!props.description && { "aria-describedby": undefined })}>
        <DialogHeader className="border-b p-5 pr-12 text-left">
          <DialogTitle className="text-lg">{props.title}</DialogTitle>
          {props.description && <DialogDescription>{props.description}</DialogDescription>}
        </DialogHeader>
        <FormBody {...props} onDirty={() => { dirty.current = true }} close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function FormBody({ fields, initial, submitLabel, onSubmit, onDirty, close }: Props & { onDirty: () => void; close: () => void }) {
  const client = useQueryClient()
  const [values, setValues] = useState<Values>(() => Object.fromEntries(fields.map((f) => [f.name, initial?.[f.name] ?? (f.type === "checks" ? [] : f.type === "file" ? null : "")])))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState("")
  const [saving, setSaving] = useState(false)
  const busy = useRef(false)
  const form = useRef<HTMLFormElement>(null)

  const setError = (name: string, message: string) => setErrors((e) => ({ ...e, [name]: message }))
  const change = (name: string, value: Value) => { onDirty(); setValues((v) => ({ ...v, [name]: value })); setError(name, "") }
  const fail = (found: Record<string, string>, message: string) => {
    setErrors(found)
    const first = fields.find((f) => found[f.name])
    setFailure(first ? "" : message)
    if (first) requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`#field-${first.name}`)?.focus())
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy.current) return
    const missing = fields.filter((f) => !f.optional && f.type !== "checks" && (typeof values[f.name] === "string" ? !String(values[f.name]).trim() : !values[f.name]))
    if (missing.length) return fail(Object.fromEntries(missing.map((f) => [f.name, f.type === "file" ? "Choose a file." : f.type === "select" ? `Choose a ${f.label.toLowerCase()}.` : `${f.label} is required.`])), "")
    busy.current = true
    setSaving(true)
    setFailure("")
    try {
      await onSubmit(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === "" ? null : v])))
      void refresh(client)
      close()
    } catch (error) {
      const known = error instanceof ApiError ? error : new ApiError("Something went wrong. Try again.", 0)
      fail(known.fields, known.message)
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  return (
    <form ref={form} noValidate onSubmit={submit} className="flex min-h-0 flex-col">
      <div className="space-y-4 overflow-y-auto p-5">
        {fields.map((f) => {
          const id = `field-${f.name}`
          const value = values[f.name]
          const text = typeof value === "string" ? value : ""
          const shared = { id, "aria-invalid": Boolean(errors[f.name]), "aria-describedby": errors[f.name] ? `${id}-error` : f.hint ? `${id}-hint` : undefined }
          return (
            <div key={f.name}>
              {f.type !== "file" && <Label htmlFor={id} className="mb-2">{f.label}{f.optional && <span className="font-normal text-muted-foreground"> (optional)</span>}</Label>}
              {f.type === "file" ? (
                <div {...shared} tabIndex={-1} className="outline-none"><FileUpload file={value as File | null} onChange={(file) => change(f.name, file)} error={errors[f.name]} onError={(message) => setError(f.name, message)} /></div>
              ) : f.type === "textarea" ? (
                <Textarea {...shared} value={text} onChange={(e) => change(f.name, e.target.value)} />
              ) : f.type === "select" ? (
                <Select value={text} onValueChange={(v) => change(f.name, v)}>
                  <SelectTrigger {...shared} className="w-full"><SelectValue placeholder="Choose one" /></SelectTrigger>
                  <SelectContent>{f.options?.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                </Select>
              ) : f.type === "checks" ? (
                <div id={id} role="group" aria-label={f.label} className="space-y-1">
                  {f.options?.map((o) => (
                    <label key={o.value} className="flex min-h-9 items-center gap-2.5 text-sm">
                      <Checkbox checked={(value as string[]).includes(o.value)} onCheckedChange={(on) => change(f.name, on ? [...(value as string[]), o.value] : (value as string[]).filter((v) => v !== o.value))} />{o.label}
                    </label>
                  ))}
                </div>
              ) : (
                <Input {...shared} type={f.type ?? "text"} autoComplete={f.autoComplete ?? "off"} value={text} onChange={(e) => change(f.name, e.target.value)} />
              )}
              {f.type !== "file" && errors[f.name] && <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-destructive">{errors[f.name]}</p>}
              {f.hint && !errors[f.name] && <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted-foreground">{f.hint}</p>}
            </div>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t p-4">
        {failure && <p role="alert" className="w-full text-sm text-destructive">{failure}</p>}
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />}{submitLabel}</Button>
      </div>
    </form>
  )
}
