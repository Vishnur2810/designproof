import type { ReactNode } from "react"
import { KeyRound, MoreHorizontal, Power } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ResetPassword } from "@/components/record-forms"
import { PersonAvatar } from "@/components/shared"
import { api } from "@/lib/api"
import { useAction } from "@/lib/hooks"
import type { Account } from "@/lib/types"

export function AccountRow({ account: a, path, detail, locked }: { account: Account; path: string; detail: ReactNode; locked?: boolean }) {
  const toggle = useAction(() => api.patch(path, { isActive: !a.isActive }), a.isActive ? "Sign-in turned off" : "Sign-in turned on")
  return (
    <li className="flex min-h-16 items-center gap-3 px-4 py-3">
      <PersonAvatar name={a.name} />
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate font-medium">{a.name}{!a.isActive && <span className="font-normal text-muted-foreground"> (sign-in off)</span>}</p>
        <p className="truncate text-muted-foreground">{a.email}</p>
      </div>
      <span className="text-right text-sm text-muted-foreground max-sm:hidden">{detail}</span>
      {locked ? <span className="w-8" /> : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Actions for ${a.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <ResetPassword path={path} name={a.name} trigger={<DropdownMenuItem onSelect={(e) => e.preventDefault()}><KeyRound /> Set a new password</DropdownMenuItem>} />
            <DropdownMenuItem onSelect={() => toggle.mutate()}><Power /> {a.isActive ? "Turn off sign-in" : "Turn on sign-in"}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  )
}
