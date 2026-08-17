import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartSpec } from "@/lib/orchestrator";

const CHART_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
];

function formatCell(value: unknown) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number")
    return value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  return String(value);
}

export function ResultTable({ rows }: { rows: Record<string, unknown>[] }) {
  if (rows.length === 0) return null;
  const columns = Object.keys(rows[0]!);
  const visible = rows.slice(0, 50);

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="max-h-80 overflow-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 bg-surface">
            <tr>
              {columns.map((c) => (
                <th key={c} className="whitespace-nowrap px-3 py-2 font-medium text-muted-foreground">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, i) => (
              <tr key={i} className="border-t border-border/70 odd:bg-surface/30">
                {columns.map((c) => (
                  <td key={c} className="whitespace-nowrap px-3 py-2 font-mono text-xs">
                    {formatCell(row[c])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > visible.length && (
        <p className="border-t border-border bg-surface/60 px-3 py-1.5 text-xs text-muted-foreground">
          Exibindo {visible.length} de {rows.length} linhas.
        </p>
      )}
    </div>
  );
}

export function ResultChart({
  spec,
  rows,
}: {
  spec: ChartSpec;
  rows: Record<string, unknown>[];
}) {
  if (!spec || spec.type === "none" || rows.length < 2) return null;
  const keys = Object.keys(rows[0]!);
  const xKey = spec.xKey && keys.includes(spec.xKey) ? spec.xKey : keys[0]!;
  const yKey =
    spec.yKey && keys.includes(spec.yKey)
      ? spec.yKey
      : keys.find((k) => k !== xKey && typeof rows[0]![k] === "number");
  if (!yKey) return null;

  const data = rows.slice(0, 20).map((r) => ({ ...r, [xKey]: String(r[xKey] ?? "—") }));

  return (
    <div className="rounded-lg border border-border bg-surface/30 p-3">
      {spec.title && <p className="mb-2 text-xs font-medium text-muted-foreground">{spec.title}</p>}
      <ResponsiveContainer width="100%" height={260}>
        {spec.type === "line" ? (
          <LineChart data={data} margin={{ left: 8, right: 12, top: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} />
            <YAxis tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} width={72} />
            <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
            <Line type="monotone" dataKey={yKey} stroke="var(--color-chart-1)" strokeWidth={2} dot={false} />
          </LineChart>
        ) : spec.type === "pie" ? (
          <PieChart>
            <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
            <Pie data={data} dataKey={yKey} nameKey={xKey} outerRadius={95} label>
              {data.map((_, i) => (
                <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        ) : (
          <BarChart data={data} margin={{ left: 8, right: 12, top: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
            <XAxis
              dataKey={xKey}
              tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }}
              interval={0}
              angle={-15}
              textAnchor="end"
              height={60}
            />
            <YAxis tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} width={72} />
            <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 8 }} />
            <Bar dataKey={yKey} radius={[4, 4, 0, 0]} fill="var(--color-chart-1)" />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
