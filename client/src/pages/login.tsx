import { useState, type FormEvent } from "react"
import { ArrowRight, Loader2 } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Logo } from "@/components/shell"
import { api } from "@/lib/api"
import { useAuth } from "@/lib/hooks"

const PINS = [
  { n: 1, x: 23, y: 58, name: "Priya", text: "Now I can see how to book." },
  { n: 2, x: 70, y: 62, name: "Priya", text: "Make the plate bigger." },
]

export function Login() {
  const { signIn } = useAuth()
  const demo = useQuery({ queryKey: ["demo"], queryFn: () => api.get<{ team: string; client: string; password: string } | null>("/auth/demo"), staleTime: Infinity })
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState("")

  const enter = async (as: string, mail: string, pass: string) => {
    if (busy) return
    setBusy(as)
    setError("")
    try { await signIn(mail, pass) } catch (e) { setError((e as Error).message); setBusy("") }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); if (!email.trim() || !password) return setError("Enter your email and password."); void enter("form", email, password) }

  const preview = (
    <div aria-hidden="true" className="relative w-full max-w-2xl">
      <img src="/sample-home.jpg" alt="" className="w-full rounded-md" />
      {PINS.map((p) => (
        <div key={p.n} className="absolute" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
          <span className="absolute grid size-7 -translate-1/2 place-items-center rounded-full border-2 border-black bg-white text-xs font-bold text-black shadow-[0_0_0_1.5px_white]">{p.n}</span>
          <div className="absolute top-3 left-5 hidden w-52 rounded-lg border bg-popover p-3 text-sm shadow-xl lg:block"><p className="font-medium">{p.name}</p><p className="mt-0.5 text-muted-foreground">{p.text}</p></div>
        </div>
      ))}
    </div>
  )

  return (
    <main className="grid min-h-svh lg:grid-cols-[minmax(26rem,2fr)_3fr]">
      <title>Sign in | DesignProof</title>
      <div className="flex flex-col p-6 md:p-10">
        <Logo />
        <div className="mx-auto my-auto w-full max-w-sm py-8 lg:py-10">
          <div className="mb-8 lg:hidden">{preview}</div>
          <h1 className="text-3xl font-semibold tracking-tight">Review designs in one place</h1>
          <p className="mt-2 text-muted-foreground">Mark a spot, ask for a change, approve the version you want.</p>
          {demo.data && (
            <div className="mt-8 grid gap-2">
              <Button size="lg" className="h-11 justify-between px-4" disabled={Boolean(busy)} onClick={() => void enter("client", demo.data!.client, demo.data!.password)}>View as client {busy === "client" ? <Loader2 className="animate-spin" /> : <ArrowRight />}</Button>
              <Button size="lg" variant="secondary" className="h-11 justify-between px-4" disabled={Boolean(busy)} onClick={() => void enter("team", demo.data!.team, demo.data!.password)}>View as team {busy === "team" ? <Loader2 className="animate-spin" /> : <ArrowRight />}</Button>
              <p className="mt-1 text-sm text-muted-foreground">Demo accounts with sample projects. No password needed.</p>
            </div>
          )}
          <form onSubmit={submit} noValidate className="mt-8 space-y-4 border-t pt-8">
            <div><Label htmlFor="email" className="mb-2">Email</Label><Input id="email" type="email" autoComplete="username" className="h-10" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div><Label htmlFor="password" className="mb-2">Password</Label><Input id="password" type="password" autoComplete="current-password" className="h-10" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" size="lg" variant={demo.data ? "outline" : "default"} className="h-10 w-full" disabled={Boolean(busy)}>{busy === "form" && <Loader2 className="animate-spin" />}Sign in</Button>
          </form>
        </div>
      </div>
      <div className="hidden place-items-center overflow-hidden border-l bg-canvas p-12 lg:grid">{preview}</div>
    </main>
  )
}
