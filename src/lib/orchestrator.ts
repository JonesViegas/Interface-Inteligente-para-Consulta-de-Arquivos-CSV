/**
 * Orquestrador do fluxo multi-agente (executado no cliente).
 *
 * pergunta -> [Agente Planejador] -> SQL -> [tool AlaSQL] -> (auto-correção em caso de erro)
 *          -> resultado -> [Agente Analista] -> resposta em linguagem natural + gráfico
 */
import { planWithLlm, explainWithLlm, type LlmConfig } from "./llm";
import { buildSchemaPrompt, type Dataset } from "./dataset";
import { runSql } from "./sql-engine";

export type ChartSpec = {
  type: "none" | "bar" | "line" | "pie";
  xKey?: string;
  yKey?: string;
  title?: string;
};

export type AgentAnswer = {
  answer: string;
  sql: string;
  reasoning: string;
  chart: ChartSpec;
  rows: Record<string, unknown>[];
  rowCount: number;
  attempts: number;
  errors: string[];
};

const MAX_ATTEMPTS = 3;

export async function askAgent(
  dataset: Dataset,
  question: string,
  history: { role: "user" | "assistant"; content: string }[],
  llm: LlmConfig,
): Promise<AgentAnswer> {
  const schema = buildSchemaPrompt(dataset);
  const historyText = history
    .slice(-4)
    .map((m) => `${m.role === "user" ? "Usuário" : "Agente"}: ${m.content}`)
    .join("\n");

  const errors: string[] = [];
  let repair: string | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const plan = await planWithLlm(llm, {
      question,
      schema,
      dictionary: dataset.dictionary.slice(0, 50000),
      history: historyText,
      ...(repair ? { repair } : {}),
    });

    if (!plan.sql) {
      return {
        answer:
          plan.answerHint ||
          "Não consegui responder com os dados carregados. Tente reformular a pergunta usando as colunas disponíveis.",
        sql: "",
        reasoning: plan.reasoning,
        chart: { type: "none" },
        rows: [],
        rowCount: 0,
        attempts: attempt,
        errors,
      };
    }

    try {
      const rows = await runSql(dataset, plan.sql);
      const answer = await explainWithLlm(llm, {
        question,
        hint: plan.answerHint,
        sql: plan.sql,
        rows: rows.slice(0, 30),
        rowCount: rows.length,
      });
      return {
        answer,
        sql: plan.sql,
        reasoning: plan.reasoning,
        chart: plan.chart ?? { type: "none" },
        rows: rows.slice(0, 200),
        rowCount: rows.length,
        attempts: attempt,
        errors,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`${plan.sql} → ${message}`);
      repair = message;
    }
  }

  return {
    answer:
      "Não consegui montar uma consulta válida para essa pergunta após várias tentativas. Tente ser mais específico sobre colunas e período.",
    sql: "",
    reasoning: "",
    chart: { type: "none" },
    rows: [],
    rowCount: 0,
    attempts: MAX_ATTEMPTS,
    errors,
  };
}
