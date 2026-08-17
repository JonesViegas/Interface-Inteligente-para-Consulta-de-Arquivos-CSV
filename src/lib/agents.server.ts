/**
 * Camada de agentes (server-only) para o provedor Lovable AI Gateway.
 *
 * Framework: LangChain (JS) — ChatOpenAI + JsonOutputParser/StringOutputParser,
 * apontando para o Lovable AI Gateway (compatível com a API OpenAI).
 *
 * Os provedores locais escolhidos pelo usuário (Ollama / OpenAI-compatível) são
 * chamados direto do navegador em src/lib/llm.ts, reutilizando os mesmos prompts.
 */
import { ChatOpenAI } from "@langchain/openai";
import { JsonOutputParser, StringOutputParser } from "@langchain/core/output_parsers";
import {
  EXPLAINER_SYSTEM,
  PLANNER_SYSTEM,
  explainerUserMessage,
  plannerUserMessage,
  type PlannerOutput,
} from "./prompts";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";
const DEFAULT_MODEL = "google/gemini-3.6-flash";

export type { PlannerOutput };

function model(modelName: string, temperature = 0) {
  return new ChatOpenAI({
    model: modelName || DEFAULT_MODEL,
    temperature,
    apiKey: process.env["LOVABLE_API_KEY"]!,
    configuration: { baseURL: GATEWAY_URL },
  });
}

export async function runPlanner(input: {
  question: string;
  schema: string;
  dictionary: string;
  history: string;
  repair?: string | undefined;
  model?: string | undefined;
}): Promise<PlannerOutput> {
  const chain = model(input.model ?? DEFAULT_MODEL, 0).pipe(new JsonOutputParser<PlannerOutput>());
  const out = await chain.invoke([
    { role: "system", content: PLANNER_SYSTEM },
    { role: "user", content: plannerUserMessage(input) },
  ]);
  return {
    reasoning: out?.reasoning ?? "",
    sql: (out?.sql ?? "").trim(),
    chart: out?.chart ?? { type: "none" },
    answerHint: out?.answerHint ?? "",
  };
}

export async function runExplainer(input: {
  question: string;
  hint: string;
  sql: string;
  rows: unknown[];
  rowCount: number;
  model?: string | undefined;
}): Promise<string> {
  const chain = model(input.model ?? DEFAULT_MODEL, 0.2).pipe(new StringOutputParser());
  return chain.invoke([
    { role: "system", content: EXPLAINER_SYSTEM },
    { role: "user", content: explainerUserMessage(input) },
  ]);
}
