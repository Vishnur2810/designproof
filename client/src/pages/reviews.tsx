import { Images, SearchX } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { SearchBox } from "@/components/search-box"
import { DesignGrid, Empty, Loaded, PageHeader } from "@/components/shared"
import { api } from "@/lib/api"
import { useFilters } from "@/lib/hooks"
import { STATUS, STATUSES } from "@/lib/labels"
import type { DesignCard } from "@/lib/types"

export default function ReviewsPage() {
  const { params, get, set } = useFilters()
  const query = useQuery({ queryKey: ["reviews", params.toString()], queryFn: () => api.get<DesignCard[]>(`/reviews?${params}`), placeholderData: (old) => old })
  const tab = get("open") ? "OPEN" : get("status") || "ALL"
  return (
    <>
      <PageHeader title="Designs" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="-mx-4 max-w-[calc(100%+2rem)] overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:max-w-full md:px-0">
          <Segmented label="Filter designs" value={tab} onChange={(v) => set({ status: v === "ALL" || v === "OPEN" ? null : v, open: v === "OPEN" ? "true" : null })}
            options={[{ value: "ALL", label: "All" }, ...STATUSES.map((s) => ({ value: s as string, label: STATUS[s].label })), { value: "OPEN", label: "Open requests" }]} />
        </div>
        <SearchBox label="Search designs" />
      </div>
      <Loaded query={query}>
        {(designs) => designs.length ? <DesignGrid designs={designs} /> : params.size
          ? <Empty icon={SearchX} title="No designs match" action={<Button variant="outline" onClick={() => set({ q: null, status: null, open: null })}>Show all designs</Button>} />
          : <Empty icon={Images} title="No designs yet">Designs appear here as soon as they are sent for review.</Empty>}
      </Loaded>
    </>
  )
}
