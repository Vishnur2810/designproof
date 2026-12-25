import { ToggleGroup } from "radix-ui"
import { cn } from "@/lib/utils"

/** One choice out of a few. Looks like tabs, but filters what is already on the page. */
export function Segmented<T extends string>({ label, value, onChange, options, className }: { label: string; value: T; onChange: (value: T) => void; options: { value: T; label: string }[]; className?: string }) {
  return (
    <ToggleGroup.Root type="single" aria-label={label} value={value} onValueChange={(v) => { if (v) onChange(v as T) }} className={cn("inline-flex w-fit min-w-max rounded-lg bg-muted p-0.75", className)}>
      {options.map((o) => (
        <ToggleGroup.Item key={o.value} value={o.value} className="inline-flex h-7.5 flex-auto shrink-0 items-center justify-center rounded-sm border border-transparent px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none data-[state=on]:border-input data-[state=on]:bg-input/40 data-[state=on]:text-foreground pointer-coarse:h-11 pointer-coarse:px-4">{o.label}</ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}
