/**
 * Ferramenta (tool) do agente: execução de SQL em memória com AlaSQL.
 * Roda somente no navegador — o import é dinâmico para não quebrar o SSR.
 */
import type { Dataset } from "./dataset";

type AlaSQL = ((sql: string, params?: unknown[]) => unknown) & {
  tables: Record<string, unknown>;
  options: Record<string, unknown>;
};

let alasqlPromise: Promise<AlaSQL> | null = null;
let loadedSignature = "";

async function getAlaSQL() {
  if (!alasqlPromise) {
    alasqlPromise = import("alasql").then((m) => (m.default ?? m) as unknown as AlaSQL);
  }
  return alasqlPromise;
}

const FORBIDDEN = /\b(insert|update|delete|drop|alter|create|attach|truncate)\b/i;

export async function registerDataset(dataset: Dataset) {
  const db = await getAlaSQL();
  const signature = `${dataset.sourceName}:${dataset.loadedAt}`;
  if (signature === loadedSignature) return;
  for (const table of dataset.tables) {
    db(`DROP TABLE IF EXISTS \`${table.name}\``);
    db(`CREATE TABLE \`${table.name}\``);
    (db.tables[table.name] as { data: unknown[] }).data = table.rows;
  }
  loadedSignature = signature;
}

export async function runSql(dataset: Dataset, sql: string) {
  if (!sql.trim()) throw new Error("Consulta vazia.");
  if (FORBIDDEN.test(sql)) throw new Error("Somente consultas SELECT são permitidas.");
  await registerDataset(dataset);
  const db = await getAlaSQL();
  const result = db(sql) as unknown;
  const rows = Array.isArray(result) ? (result as Record<string, unknown>[]) : [];
  return rows;
}
