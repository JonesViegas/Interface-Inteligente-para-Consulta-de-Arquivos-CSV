import { useState } from "react";
import { BookOpen, Database, RotateCcw, Table2 } from "lucide-react";
import type { Dataset } from "@/lib/dataset";

export function SchemaPanel({ dataset, onReset }: { dataset: Dataset; onReset: () => void }) {
  const [openTable, setOpenTable] = useState<string | null>(dataset.tables[0]?.name ?? null);
  const [showDict, setShowDict] = useState(false);

  return (
    <aside className="panel flex h-full flex-col p-5">
      <div className="mb-4 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Database className="size-4 text-primary" />
          <div>
            <p className="text-sm font-semibold">Dados carregados</p>
            <p className="truncate text-xs text-muted-foreground">{dataset.sourceName}</p>
          </div>
        </div>
        <button
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/60 hover:text-foreground"
        >
          <RotateCcw className="size-3" /> Trocar
        </button>
      </div>

      <div className="flex-1 space-y-2 overflow-auto pr-1">
        {dataset.tables.map((t) => (
          <div key={t.name} className="rounded-lg border border-border bg-surface/30">
            <button
              onClick={() => setOpenTable(openTable === t.name ? null : t.name)}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
            >
              <span className="flex items-center gap-2 font-mono text-xs text-primary">
                <Table2 className="size-3.5" /> {t.name}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {t.rowCount.toLocaleString("pt-BR")} linhas
              </span>
            </button>
            {openTable === t.name && (
              <ul className="space-y-1 border-t border-border/70 px-3 py-2">
                {t.columns.map((c) => (
                  <li key={c.name} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate font-mono">{c.name}</span>
                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-muted-foreground">
                      {c.type}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      {dataset.dictionary && (
        <div className="mt-3 border-t border-border pt-3">
          <button
            onClick={() => setShowDict((v) => !v)}
            className="flex items-center gap-2 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <BookOpen className="size-3.5" />
            Dicionário de dados ({dataset.dictionaryFiles.length} arquivo(s))
          </button>
          {showDict && (
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-surface/60 p-2 font-mono text-[10px] text-muted-foreground">
              {dataset.dictionary.slice(0, 4000)}
            </pre>
          )}
        </div>
      )}
    </aside>
  );
}
