/**
 * Seleção de provedor e modelo de LLM (client-side).
 *
 * Provedores suportados:
 *  - "lovable"  : Lovable AI Gateway (executa no servidor, chave gerenciada)
 *  - "ollama"   : Ollama local do usuário (http://localhost:11434), chamado direto do navegador
 *  - "openai"   : qualquer endpoint compatível com a API OpenAI (LM Studio, Groq, OpenAI, etc.)
 */
import { planQuery, explainResult } from "./agents.functions";
import {
  EXPLAINER_SYSTEM,
  PLANNER_SYSTEM,
  explainerUserMessage,
  parsePlannerJson,
  plannerUserMessage,
  type PlannerOutput,
} from "./prompts";

export type LlmProvider = "lovable" | "ollama" | "openai";

export type LlmConfig = {
  provider: LlmProvider;
  model: string;
  baseUrl: string;
  apiKey: string;
};

export const LOVABLE_MODELS = [
  "google/gemini-3.6-flash",
  "google/gemini-3.5-flash",
  "google/gemini-3.1-flash-lite",
  "google/gemini-3.1-pro-preview",
  "google/gemini-2.5-pro",
  "openai/gpt-5.4-mini",
  "openai/gpt-5.4",
  "openai/gpt-5-nano",
];

export const OLLAMA_SUGGESTED = ["llama3.1", "qwen2.5-coder", "mistral", "phi3", "gemma2"];

export const DEFAULT_CONFIG: LlmConfig = {
  provider: "lovable",
  model: "google/gemini-3.6-flash",
  baseUrl: "http://localhost:11434",
  apiKey: "",
};

const STORAGE_KEY = "csv-agent-llm-config";

export function loadLlmConfig(): LlmConfig {
  if (typeof window === "undefined") return DEFAULT_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as Partial<LlmConfig>) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveLlmConfig(config: LlmConfig) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function providerLabel(provider: LlmProvider) {
  return provider === "lovable"
    ? "Lovable AI Gateway"
    : provider === "ollama"
      ? "Ollama (local)"
      : "OpenAI-compatível";
}

/** Lista os modelos instalados em um servidor Ollama. */
export async function listOllamaModels(baseUrl: string): Promise<string[]> {
  const res = await fetch(`${baseUrl.replace(/\/$/, "")}/api/tags`);
  if (!res.ok) throw new Error(`Ollama respondeu ${res.status}`);
  const json = (await res.json()) as { models?: { name: string }[] };
  return (json.models ?? []).map((m) => m.name);
}

type Msg = { role: "system" | "user"; content: string };

async function callOllama(config: LlmConfig, messages: Msg[], temperature: number, json: boolean) {
  const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: config.model,
      messages,
      stream: false,
      ...(json ? { format: "json" } : {}),
      options: { temperature },
    }),
  });
  if (!res.ok) throw new Error(`Ollama: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as { message?: { content?: string } };
  return data.message?.content ?? "";
}

async function callOpenAICompatible(
  config: LlmConfig,
  messages: Msg[],
  temperature: number,
  json: boolean,
) {
  const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`LLM: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? "";
}

async function callLocal(config: LlmConfig, messages: Msg[], temperature: number, json: boolean) {
  if (!config.model.trim()) throw new Error("Selecione um modelo para o provedor escolhido.");
  return config.provider === "ollama"
    ? callOllama(config, messages, temperature, json)
    : callOpenAICompatible(config, messages, temperature, json);
}

export async function planWithLlm(
  config: LlmConfig,
  input: {
    question: string;
    schema: string;
    dictionary: string;
    history: string;
    repair?: string | undefined;
  },
): Promise<PlannerOutput> {
  if (config.provider === "lovable") {
    return planQuery({ data: { ...input, model: config.model } });
  }
  const text = await callLocal(
    config,
    [
      { role: "system", content: PLANNER_SYSTEM },
      { role: "user", content: plannerUserMessage(input) },
    ],
    0,
    true,
  );
  return parsePlannerJson(text);
}

export async function explainWithLlm(
  config: LlmConfig,
  input: { question: string; hint: string; sql: string; rows: unknown[]; rowCount: number },
): Promise<string> {
  if (config.provider === "lovable") {
    const { answer } = await explainResult({ data: { ...input, model: config.model } });
    return answer;
  }
  return callLocal(
    config,
    [
      { role: "system", content: EXPLAINER_SYSTEM },
      { role: "user", content: explainerUserMessage(input) },
    ],
    0.2,
    false,
  );
}
