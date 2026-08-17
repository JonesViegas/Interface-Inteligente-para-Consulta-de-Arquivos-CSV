/**
 * Módulo de processamento de dados (Interface A).
 * Lê o ZIP, extrai CSVs + dicionário de dados e infere o esquema das tabelas.
 */
import JSZip from "jszip";
import Papa from "papaparse";

export type ColumnInfo = {
  name: string;
  type: "number" | "date" | "text";
  samples: string[];
  nullRatio: number;
};

export type TableInfo = {
  name: string; // nome sanitizado usado no SQL
  fileName: string;
  rowCount: number;
  columns: ColumnInfo[];
  rows: Record<string, unknown>[];
};

export type Dataset = {
  tables: TableInfo[];
  dictionary: string;
  dictionaryFiles: string[];
  loadedAt: string;
  sourceName: string;
};

const NUMBER_RE = /^-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+([.,]\d+)?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?$|^\d{2}\/\d{2}\/\d{4}$/;

export function sanitizeTableName(fileName: string) {
  const base = fileName.split("/").pop()!.replace(/\.csv$/i, "");
  const clean = base
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return /^[a-z]/.test(clean) ? clean : `t_${clean}`;
}

function parseBRNumber(value: string) {
  const v = value.trim();
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)) return Number(v.replace(/\./g, "").replace(",", "."));
  if (/^-?\d+,\d+$/.test(v)) return Number(v.replace(",", "."));
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function inferColumns(rows: Record<string, string>[], fields: string[]): ColumnInfo[] {
  const sampleRows = rows.slice(0, 300);
  return fields.map((name) => {
    const values = sampleRows.map((r) => (r[name] ?? "").toString().trim());
    const filled = values.filter((v) => v !== "");
    const isNumber = filled.length > 0 && filled.every((v) => NUMBER_RE.test(v));
    const isDate = !isNumber && filled.length > 0 && filled.every((v) => DATE_RE.test(v));
    return {
      name,
      type: isNumber ? "number" : isDate ? "date" : "text",
      samples: Array.from(new Set(filled)).slice(0, 3),
      nullRatio: values.length ? 1 - filled.length / values.length : 1,
    };
  });
}

function coerceRows(rows: Record<string, string>[], columns: ColumnInfo[]) {
  const numericCols = columns.filter((c) => c.type === "number").map((c) => c.name);
  if (numericCols.length === 0) return rows as unknown as Record<string, unknown>[];
  return rows.map((row) => {
    const out: Record<string, unknown> = { ...row };
    for (const col of numericCols) {
      const raw = (row[col] ?? "").toString().trim();
      out[col] = raw === "" ? null : parseBRNumber(raw);
    }
    return out;
  });
}

function decode(buffer: ArrayBuffer) {
  const utf8 = new TextDecoder("utf-8", { fatal: false }).decode(buffer);
  // heurística: muitos caracteres de substituição => arquivo latin-1 (comum em CSVs de NF)
  const bad = (utf8.match(/\uFFFD/g) || []).length;
  if (bad > utf8.length / 500) {
    return new TextDecoder("windows-1252").decode(buffer);
  }
  return utf8;
}

export async function loadZip(file: File): Promise<Dataset> {
  const zip = await JSZip.loadAsync(file);
  const entries = Object.values(zip.files).filter((f) => !f.dir && !f.name.startsWith("__MACOSX"));

  const csvEntries = entries.filter((f) => /\.csv$/i.test(f.name));
  const dictEntries = entries.filter((f) => /\.(txt|md|json|csv)$/i.test(f.name) && /dicion|dictionar|schema|layout/i.test(f.name));

  if (csvEntries.length === 0) {
    throw new Error("Nenhum arquivo .csv encontrado dentro do ZIP.");
  }

  const tables: TableInfo[] = [];
  for (const entry of csvEntries) {
    const text = decode(await entry.async("arraybuffer"));
    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
      delimiter: "",
      transformHeader: (h) => h.trim(),
    });
    const fields = (parsed.meta.fields ?? []).filter(Boolean);
    if (fields.length === 0) continue;
    const rawRows = parsed.data.filter((r) => Object.values(r).some((v) => (v ?? "") !== ""));
    const columns = inferColumns(rawRows, fields);
    tables.push({
      name: sanitizeTableName(entry.name),
      fileName: entry.name,
      rowCount: rawRows.length,
      columns,
      rows: coerceRows(rawRows, columns),
    });
  }

  if (tables.length === 0) throw new Error("Os CSVs do ZIP não puderam ser interpretados.");

  const dictParts: string[] = [];
  for (const entry of dictEntries) {
    const text = decode(await entry.async("arraybuffer"));
    dictParts.push(`### ${entry.name}\n${text.slice(0, 20000)}`);
  }

  return {
    tables,
    dictionary: dictParts.join("\n\n"),
    dictionaryFiles: dictEntries.map((d) => d.name),
    loadedAt: new Date().toISOString(),
    sourceName: file.name,
  };
}

/** Esquema textual enviado ao agente planejador. */
export function buildSchemaPrompt(dataset: Dataset) {
  return dataset.tables
    .map((t) => {
      const cols = t.columns
        .map(
          (c) =>
            `  - \`${c.name}\` (${c.type})${c.samples.length ? ` ex.: ${c.samples.map((s) => JSON.stringify(s)).join(", ")}` : ""}`,
        )
        .join("\n");
      return `TABELA \`${t.name}\` (origem: ${t.fileName}, ${t.rowCount} linhas)\n${cols}`;
    })
    .join("\n\n");
}
