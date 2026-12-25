import { lazy, Suspense, useEffect } from "react"
import { Loader2 } from "lucide-react"
import { Navigate, Route, Routes, useLocation } from "react-router"
import { Button } from "@/components/ui/button"
import { Shell } from "@/components/shell"
import { useAuth } from "@/lib/hooks"
import { Login } from "@/pages/login"

const Dashboard = lazy(() => import("@/pages/dashboard"))
const Reviews = lazy(() => import("@/pages/reviews"))
const Design = lazy(() => import("@/pages/design"))
const Projects = lazy(() => import("@/pages/projects"))
const Project = lazy(() => import("@/pages/project"))
const Clients = lazy(() => import("@/pages/clients"))
const Client = lazy(() => import("@/pages/client"))
const Activity = lazy(() => import("@/pages/activity"))
const Reports = lazy(() => import("@/pages/reports"))
const Team = lazy(() => import("@/pages/team"))

const Wait = () => <div role="status" aria-label="Loading" className="grid min-h-60 flex-1 place-items-center"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>

export function App() {
  const { user, loading, error, signOut } = useAuth()
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  if (loading) return <div className="grid min-h-svh"><Wait /></div>
  if (!user && error) return <div role="alert" className="grid min-h-svh place-content-center gap-4 p-6 text-center"><p>{error.message}</p><Button onClick={() => location.reload()}>Try again</Button><Button variant="ghost" onClick={signOut}>Sign in again</Button></div>
  if (!user) return <Login />
  const team = user.role !== "CLIENT"
  return (
    <Suspense fallback={<Wait />}>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="reviews" element={<Reviews />} />
          <Route path="designs/:id" element={<Design />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:id" element={<Project />} />
          <Route path="activity" element={<Activity />} />
          <Route path="reports" element={<Reports />} />
          {team && <Route path="clients" element={<Clients />} />}
          {team && <Route path="clients/:id" element={<Client />} />}
          {user.role === "ADMIN" && <Route path="team" element={<Team />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
