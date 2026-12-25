// Adapted from the free Efferd dashboard-3 template (21st.dev/@shaban/templates/dashboard-3): stats, chart and list cards.
import type { ReactNode } from "react"
import { ArrowRight } from "lucide-react"
import { Link } from "react-router"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Button } from "@/components/ui/button"
import { STATUS, STATUSES } from "@/lib/labels"
import type { Dashboard, Status } from "@/lib/types"
import { cn } from "@/lib/utils"

export function StatCard({ label, value, footnote, to }: { label: string; value: ReactNode; footnote: string; to: string }) {
  return (
    <Link to={to} className="rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
      <Card className="h-full gap-2 transition-colors hover:bg-accent/60">
        <CardHeader><CardTitle className="text-sm font-normal text-muted-foreground">{label}</CardTitle></CardHeader>
        <CardContent>
          <p className="text-3xl font-semibold tabular-nums">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{footnote}</p>
        </CardContent>
      </Card>
    </Link>
  )
}

const config = { sent: { label: "Versions sent", color: "var(--chart-2)" }, approved: { label: "Approved", color: "var(--chart-1)" } } satisfies ChartConfig
const month = (value: string, style: "short" | "long") => new Date(`${value}-15T00:00:00`).toLocaleDateString("en-GB", { month: style })

export function VersionsChart({ months, className }: { months: Dashboard["months"]; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader><CardTitle>Versions sent and approved</CardTitle><CardDescription>Last six months</CardDescription></CardHeader>
      <CardContent className="mt-auto">
        <ChartContainer config={config} className="aspect-auto h-60 w-full">
          <BarChart accessibilityLayer data={months} barGap={4} margin={{ left: 0, right: 0, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" axisLine={false} tickLine={false} tickMargin={8} tickFormatter={(v: string) => month(v, "short")} />
            <YAxis axisLine={false} tickLine={false} width={24} allowDecimals={false} />
            <ChartTooltip cursor={{ fill: "var(--accent)", opacity: 0.4 }} content={<ChartTooltipContent labelFormatter={(v) => month(String(v), "long")} />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="sent" fill="var(--color-sent)" radius={3} maxBarSize={26} />
            <Bar dataKey="approved" fill="var(--color-approved)" radius={3} maxBarSize={26} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

export function StatusBreakdown({ counts, className }: { counts: Record<Status, number>; className?: string }) {
  const total = STATUSES.reduce((n, s) => n + counts[s], 0)
  return (
    <Card className={className}>
      <CardHeader><CardTitle>Where designs stand</CardTitle><CardDescription>Newest version of each design</CardDescription></CardHeader>
      <CardContent>
        <div aria-hidden="true" className="flex h-2.5 gap-1 overflow-hidden rounded-full bg-muted">
          {STATUSES.filter((s) => counts[s]).map((s) => <span key={s} className={cn("rounded-full", STATUS[s].bar)} style={{ flexGrow: counts[s] / total }} />)}
        </div>
        <ul className="mt-4 divide-y">
          {STATUSES.map((s) => {
            const { icon: Icon, label, tone } = STATUS[s]
            return (
              <li key={s}>
                <Link to={`/reviews?status=${s}`} className="-mx-2 flex min-h-11 items-center gap-3 rounded-md px-2 text-sm hover:bg-accent">
                  <Icon aria-hidden="true" className={cn("size-4", tone)} /><span className="flex-1">{label}</span><span className="font-medium tabular-nums">{counts[s]}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}

export function ListCard({ title, description, to, more, className, children }: { title: string; description?: string; to?: string; more?: string; className?: string; children: ReactNode }) {
  return (
    <Card className={cn("gap-0 pb-0", className)}>
      <CardHeader className="border-b"><CardTitle>{title}</CardTitle>{description && <CardDescription>{description}</CardDescription>}</CardHeader>
      <CardContent className="flex-1 p-0">{children}</CardContent>
      {to && <div className="flex justify-center border-t py-2"><Button asChild variant="ghost" size="sm"><Link to={to}>{more} <ArrowRight /></Link></Button></div>}
    </Card>
  )
}
