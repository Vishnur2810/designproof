import { Plus } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { AccountRow } from "@/components/account-row"
import { TeammateForm } from "@/components/record-forms"
import { Loaded, PageHeader } from "@/components/shared"
import { api } from "@/lib/api"
import { useAuth } from "@/lib/hooks"
import type { Account } from "@/lib/types"

export default function TeamPage() {
  const { user } = useAuth()
  const query = useQuery({ queryKey: ["users"], queryFn: () => api.get<Account[]>("/users") })
  return (
    <>
      <PageHeader title="Team" description="Teammates see every client and project." actions={<TeammateForm trigger={<Button><Plus /> Add teammate</Button>} />} />
      <Loaded query={query}>{(people) => <Card className="py-0"><ul className="divide-y">{people.map((p) => <AccountRow key={p.id} account={p} path={`/users/${p.id}`} locked={p.id === user?.id} detail={p.id === user?.id ? "You" : p.role === "ADMIN" ? "Admin" : "Team member"} />)}</ul></Card>}</Loaded>
    </>
  )
}
