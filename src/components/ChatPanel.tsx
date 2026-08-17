import { useRef, useState } from "react";
import { Bot, Code2, CornerDownLeft, Loader2, User } from "lucide-react";
import type { Dataset } from "@/lib/dataset";
import { askAgent, type AgentAnswer } from "@/lib/orchestrator";
import { providerLabel, type LlmConfig } from "@/lib/llm";
import { ResultChart, ResultTable } from "./ResultView";

type Message =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; result?: AgentAnswer; failed?: boolean };

const SUGGESTIONS = [
  "Qual fornecedor recebeu o maior valor total?",
  "Quais são os cinco maiores fornecedores?",
  "Qual foi o total gasto em cada mês?",
  "Qual produto apresentou o maior volume comprado?",
];

function SqlBlock({ result }: { result: AgentAnswer }) {
  const [open, setOpen] = useState(false);
  if (!result.sql) return null;
  return (
    <div className="mt-3">
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground transition-colors hover:text-primary"
      >
        <Code2 className="size-3.5" />
        {open ? "Ocultar" : "Ver"} raciocínio e SQL executado
        {result.attempts > 1 && ` · ${result.attempts} tentativas`}
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          {result.reasoning && (
            <p className="rounded-md bg-surface/60 p-2 text-[11px] text-muted-foreground">
              <strong className="text-agent">Planejador:</strong> {result.reasoning}
            </p>
          )}
          <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-md border border-border bg-surface/60 p-2 font-mono text-[11px] text-primary">
            {result.sql}
          </pre>
          {result.errors.map((e, i) => (
            <p key={i} className="rounded-md bg-destructive/10 p-2 font-mono text-[10px] text-destructive-foreground">
              tentativa corrigida: {e}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export function ChatPanel({ dataset, llm }: { dataset: Dataset; llm: LlmConfig }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  async function submit(question: string) {
    const q = question.trim();
    if (!q || loading) return;
    setInput("");
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: "user", content: q }]);
    setLoading(true);
    requestAnimationFrame(() => endRef.current?.scrollIntoView({ behavior: "smooth" }));
    try {
      const result = await askAgent(dataset, q, history, llm);
      setMessages((prev) => [...prev, { role: "assistant", content: result.answer, result }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err instanceof Error
              ? `Erro ao consultar o agente: ${err.message}`
              : "Erro inesperado ao consultar o agente.",
          failed: true,
        },
      ]);
    } finally {
      setLoading(false);
      requestAnimationFrame(() => endRef.current?.scrollIntoView({ behavior: "smooth" }));
    }
  }

  return (
    <section className="panel flex h-full min-h-[70vh] min-w-0 flex-col">
      <header className="flex items-center gap-3 border-b border-border px-5 py-4">
        <span className="rounded-lg bg-agent/15 p-2 text-agent">
          <Bot className="size-5" />
        </span>
        <div>
          <h2 className="text-lg font-semibold">Interface B — Consulta em linguagem natural</h2>
          <p className="text-xs text-muted-foreground">
            Planejador (SQL) + Analista (resposta) sobre {dataset.tables.length} tabela(s) ·{" "}
            {providerLabel(llm.provider)}: {llm.model || "modelo não definido"}
          </p>
        </div>
      </header>

      <div className="flex-1 space-y-5 overflow-auto px-5 py-5">
        {messages.length === 0 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Faça uma pergunta sobre os dados carregados. Exemplos:
            </p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => void submit(s)}
                  className="rounded-full border border-border bg-surface/40 px-3 py-1.5 text-xs transition-colors hover:border-primary/60 hover:text-primary"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end gap-2">
              <p className="max-w-[80%] rounded-2xl rounded-br-sm bg-primary/15 px-4 py-2 text-sm">
                {m.content}
              </p>
              <span className="mt-1 rounded-full bg-surface p-1.5 text-muted-foreground">
                <User className="size-3.5" />
              </span>
            </div>
          ) : (
            <div key={i} className="flex gap-2">
              <span className="mt-1 h-fit rounded-full bg-agent/15 p-1.5 text-agent">
                <Bot className="size-3.5" />
              </span>
              <div className="w-full min-w-0 max-w-[90%] space-y-3">
                <p
                  className={`whitespace-pre-wrap rounded-2xl rounded-bl-sm px-4 py-2 text-sm ${
                    m.failed ? "bg-destructive/10 text-destructive-foreground" : "bg-surface/60"
                  }`}
                >
                  {m.content}
                </p>
                {m.result && m.result.rows.length > 0 && (
                  <>
                    <ResultChart spec={m.result.chart} rows={m.result.rows} />
                    <ResultTable rows={m.result.rows} />
                  </>
                )}
                {m.result && <SqlBlock result={m.result} />}
              </div>
            </div>
          ),
        )}

        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Agentes trabalhando: planejando SQL, executando e interpretando…
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(input);
        }}
        className="flex items-center gap-2 border-t border-border p-4"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Pergunte algo sobre os dados…"
          className="flex-1 rounded-lg border border-input bg-surface/40 px-4 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/70"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity disabled:opacity-40"
        >
          Perguntar <CornerDownLeft className="size-3.5" />
        </button>
      </form>
    </section>
  );
}
