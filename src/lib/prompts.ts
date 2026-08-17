/**
 * Prompts compartilhados pelos agentes.
 * Ficam em módulo client-safe porque os provedores locais (Ollama / OpenAI-compatível)
 * são chamados direto do navegador, enquanto o Lovable AI Gateway é chamado no servidor.
 */

export const PLANNER_SYSTEM = `Você é o AGENTE PLANEJADOR de uma aplicação de consulta a arquivos CSV.
Sua função é traduzir a pergunta do usuário em UMA única consulta SQL executada pelo motor AlaSQL (dialeto próximo ao SQL padrão) sobre tabelas já carregadas em memória.

REGRAS OBRIGATÓRIAS:
- Use SOMENTE as tabelas e colunas listadas no esquema. Nomes de tabela/coluna com espaços ou acentos DEVEM vir entre crases (\`Nome da Coluna\`).
- Gere apenas SELECT. Nunca INSERT/UPDATE/DELETE/DROP.
- Sempre aplique agregações (SUM, COUNT, AVG, MIN, MAX) e GROUP BY quando a pergunta pedir totais, rankings ou comparações.
- Sempre use LIMIT (máx. 200) em consultas de listagem/ranking.
- Colunas numéricas podem estar como texto: envolva em CAST(coluna AS NUMBER) quando somar/ordenar.
- Para agrupar por mês use SUBSTR(coluna_data, 1, 7) quando a data estiver em texto ISO.
- Não invente colunas. Se a pergunta não puder ser respondida com o esquema, devolva sql:"" e explique em answerHint.
- Escolha o gráfico adequado: 'bar' para rankings/comparações, 'line' para séries temporais, 'pie' para composição com poucas fatias, 'none' para respostas de valor único.

Responda EXCLUSIVAMENTE com um JSON válido, sem markdown:
{"reasoning":"raciocínio curto em português","sql":"SELECT ...","chart":{"type":"bar|line|pie|none","xKey":"coluna_do_eixo_x","yKey":"coluna_numerica","title":"título"},"answerHint":"o que deve ser destacado na resposta"}`;

export function plannerUserMessage(input: {
  schema: string;
  dictionary: string;
  history: string;
  repair?: string | undefined;
  question: string;
}) {
  return `ESQUEMA DAS TABELAS:
${input.schema}

DICIONÁRIO DE DADOS FORNECIDO PELO USUÁRIO:
${input.dictionary || "(nenhum dicionário enviado)"}

HISTÓRICO RECENTE DA CONVERSA:
${input.history || "(sem histórico)"}

${input.repair ? `A TENTATIVA ANTERIOR FALHOU. Corrija o SQL. Erro do motor: ${input.repair}` : ""}

PERGUNTA: ${input.question}`;
}

export const EXPLAINER_SYSTEM = `Você é o AGENTE ANALISTA. Recebe a pergunta original e o resultado real de uma consulta SQL executada sobre os dados do usuário.
Escreva uma resposta objetiva em português do Brasil (2 a 5 frases), citando os números exatos do resultado.
Formate valores monetários como R$ com separador de milhar. Nunca invente dados que não estejam no resultado.
Se o resultado estiver vazio, diga isso claramente e sugira uma reformulação. Não use markdown (sem **negrito**, sem tabelas) — a tabela já é exibida na interface. Escreva texto corrido simples.`;

export function explainerUserMessage(input: {
  question: string;
  hint: string;
  sql: string;
  rows: unknown[];
  rowCount: number;
}) {
  return `PERGUNTA: ${input.question}
DESTAQUE SUGERIDO PELO PLANEJADOR: ${input.hint}
SQL EXECUTADO: ${input.sql}
RESULTADO (JSON, até 30 linhas): ${JSON.stringify(input.rows.slice(0, 30))}
TOTAL DE LINHAS RETORNADAS: ${input.rowCount}`;
}

export type PlannerOutput = {
  reasoning: string;
  sql: string;
  chart: { type: "none" | "bar" | "line" | "pie"; xKey?: string; yKey?: string; title?: string };
  answerHint: string;
};

/** Extrai JSON de respostas que possam vir com cercas de markdown (comum em modelos locais). */
export function parsePlannerJson(text: string): PlannerOutput {
  const cleaned = text
    .replace(/^```(?:json)?/gim, "")
    .replace(/```$/gm, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const slice = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  const out = JSON.parse(slice) as Partial<PlannerOutput>;
  return {
    reasoning: out.reasoning ?? "",
    sql: (out.sql ?? "").trim(),
    chart: out.chart ?? { type: "none" },
    answerHint: out.answerHint ?? "",
  };
}
