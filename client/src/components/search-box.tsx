import { useEffect, useState } from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { useFilters } from "@/lib/hooks"

/** Waits for a pause in typing before it filters. */
export function SearchBox({ label }: { label: string }) {
  const { get, set } = useFilters()
  const current = get("q")
  const [text, setText] = useState(current)
  useEffect(() => { if (text === current) return; const t = setTimeout(() => set({ q: text }), 250); return () => clearTimeout(t) }, [text, current, set])
  return (
    <div className="relative w-full sm:w-72">
      <Search aria-hidden="true" className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" aria-label={label} placeholder={label} value={text} onChange={(e) => setText(e.target.value)} className="h-9 pl-8" />
    </div>
  )
}
