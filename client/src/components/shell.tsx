import type { CSSProperties } from "react"
import { Activity, ChevronsUpDown, FileBarChart, FolderOpen, Images, KeyRound, LayoutDashboard, LogOut, Building2, UsersRound, type LucideIcon } from "lucide-react"
import { Link, Outlet, useLocation } from "react-router"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar"
import { NotificationInbox } from "@/components/blocks/notification-inbox"
import { OwnPassword } from "@/components/record-forms"
import { PersonAvatar } from "@/components/shared"
import { useAuth } from "@/lib/hooks"

export const Logo = () => <span className="flex items-center gap-2 text-base font-semibold tracking-tight"><img src="/favicon.svg" alt="" className="size-7" />DesignProof</span>

interface Item { to: string; label: string; icon: LucideIcon; also?: string }

function Navigation() {
  const { user, signOut } = useAuth()
  const { pathname } = useLocation()
  const { setOpenMobile } = useSidebar()
  const isClient = user?.role === "CLIENT"
  const groups: { label: string; items: Item[] }[] = [
    { label: "Review", items: [{ to: "/", label: "Dashboard", icon: LayoutDashboard }, { to: "/reviews", label: "Designs", icon: Images, also: "/designs" }, { to: "/activity", label: "Activity", icon: Activity }] },
    { label: isClient ? "Your work" : "Work", items: [{ to: "/projects", label: "Projects", icon: FolderOpen }, ...(isClient ? [] : [{ to: "/clients", label: "Clients", icon: Building2 }]), { to: "/reports", label: "Reports", icon: FileBarChart }] },
    ...(user?.role === "ADMIN" ? [{ label: "Admin", items: [{ to: "/team", label: "Team", icon: UsersRound }] }] : []),
  ]
  const active = (i: Item) => (i.to === "/" ? pathname === "/" : pathname.startsWith(i.to) || Boolean(i.also && pathname.startsWith(i.also)))
  return (
    <Sidebar>
      <SidebarHeader role="banner" className="h-14 justify-center border-b px-2"><Link to="/" className="flex h-9 items-center rounded-md px-2 pointer-coarse:h-11" onClick={() => setOpenMobile(false)} aria-label="DesignProof dashboard"><Logo /></Link></SidebarHeader>
      <SidebarContent>
        <nav aria-label="Main">
          {groups.map((g) => (
            <SidebarGroup key={g.label}>
              <SidebarGroupLabel>{g.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {g.items.map((i) => (
                    <SidebarMenuItem key={i.to}>
                      <SidebarMenuButton asChild isActive={active(i)} className="h-9"><Link to={i.to} aria-current={active(i) ? "page" : undefined} onClick={() => setOpenMobile(false)}><i.icon /><span>{i.label}</span></Link></SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter className="border-t">
        {user && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton size="lg" className="h-12">
                <PersonAvatar name={user.name} />
                <span className="grid min-w-0 flex-1 text-left leading-tight"><span className="truncate text-sm font-medium">{user.name}</span><span className="truncate text-xs text-muted-foreground">{user.company ?? (user.role === "ADMIN" ? "Admin" : "Design team")}</span></span>
                <ChevronsUpDown className="size-4" />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-(--radix-dropdown-menu-trigger-width)">
              <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{user.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <OwnPassword trigger={<DropdownMenuItem onSelect={(e) => e.preventDefault()}><KeyRound /> Change password</DropdownMenuItem>} />
              <DropdownMenuItem onSelect={signOut}><LogOut /> Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </SidebarFooter>
    </Sidebar>
  )
}

export function Shell() {
  const { pathname } = useLocation()
  const review = pathname.startsWith("/designs/")
  return (
    <SidebarProvider style={{ "--sidebar-width": "15rem" } as CSSProperties}>
      <Button asChild className="fixed top-2 left-2 z-50 not-focus:-translate-y-20"><a href="#main">Skip to content</a></Button>
      <Navigation />
      <SidebarInset className="min-w-0" id="main" tabIndex={-1}>
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-background px-4">
          <SidebarTrigger />
          <NotificationInbox />
        </header>
        <div className={review ? "flex min-h-0 flex-1 flex-col" : "mx-auto w-full max-w-7xl space-y-6 p-4 pb-12 md:p-6 md:pb-16"}><Outlet /></div>
      </SidebarInset>
    </SidebarProvider>
  )
}
