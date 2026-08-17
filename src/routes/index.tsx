import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { UploadPanel } from "@/components/UploadPanel";
import { SchemaPanel } from "@/components/SchemaPanel";
import { ChatPanel } from "@/components/ChatPanel";
import type { Dataset } from "@/lib/dataset";
import { LlmPicker } from "@/components/LlmPicker";
import { DEFAULT_CONFIG, loadLlmConfig, saveLlmConfig, type LlmConfig } from "@/lib/llm";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Agente CSV — Consulta de dados em linguagem natural" },
      {
        name: "description",
        content:
          "Envie um ZIP com arquivos CSV e pergunte em português: agentes inteligentes geram SQL, executam a consulta e respondem com texto, tabelas e gráficos.",
      },
      { property: "og:title", content: "Agente CSV — Consulta de dados em linguagem natural" },
      {
        property: "og:description",
        content:
          "Interface inteligente para consulta de arquivos CSV com agentes LangChain: upload de ZIP, geração de SQL e respostas com gráficos.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [llm, setLlm] = useState<LlmConfig>(DEFAULT_CONFIG);

  useEffect(() => setLlm(loadLlmConfig()), []);

  function updateLlm(next: LlmConfig) {
    setLlm(next);
    saveLlmConfig(next);
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl px-5 py-10">
      <header className="mb-10">
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/50 px-3 py-1 text-xs text-muted-foreground">
          <Sparkles className="size-3.5 text-agent" /> Desafio 4 · I2A2 · LangChain
        </span>
        <h1 className="mt-4 text-4xl font-bold sm:text-5xl">
          <span className="text-gradient">Interface inteligente</span> para consulta de arquivos CSV
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Carregue um arquivo ZIP com seus CSVs e faça perguntas em linguagem natural. Um agente
          planejador traduz a pergunta em SQL, a consulta é executada sobre os dados reais e um
          agente analista escreve a resposta com tabela e gráfico.
        </p>
      </header>

      {!dataset ? (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-6">
            <UploadPanel onLoaded={setDataset} />
            <div className="panel p-5">
              <LlmPicker config={llm} onChange={updateLlm} />
              <p className="mt-3 text-xs text-muted-foreground">
                Escolha o provedor e o modelo: Lovable AI Gateway (nuvem), Ollama rodando na sua
                máquina ou qualquer endpoint compatível com a API OpenAI.
              </p>
            </div>
          </div>
          <div className="panel space-y-4 p-8 text-sm text-muted-foreground">
            <h2 className="text-base font-semibold text-foreground">Como funciona</h2>
            <ol className="space-y-3">
              <li>
                <strong className="text-foreground">1. Carga.</strong> O ZIP é descompactado no
                navegador; cada CSV vira uma tabela em memória com tipos inferidos.
              </li>
              <li>
                <strong className="text-foreground">2. Planejamento.</strong> O agente planejador
                recebe o esquema e o dicionário de dados e gera a consulta SQL.
              </li>
              <li>
                <strong className="text-foreground">3. Execução.</strong> A consulta roda no motor
                AlaSQL. Se falhar, o erro volta ao agente para autocorreção (até 3 tentativas).
              </li>
              <li>
                <strong className="text-foreground">4. Resposta.</strong> O agente analista
                interpreta o resultado e responde em texto, com tabela e gráfico.
              </li>
            </ol>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <div className="space-y-4">
            <SchemaPanel dataset={dataset} onReset={() => setDataset(null)} />
            <div className="panel p-3">
              <LlmPicker config={llm} onChange={updateLlm} />
            </div>
          </div>
          <ChatPanel dataset={dataset} llm={llm} />
        </div>
      )}

      <footer className="mt-10 text-center text-xs text-muted-foreground">
        Protótipo acadêmico — Desafio 4 · Instituto de Inteligência Artificial Aplicada (I2A2)
      </footer>
    </main>
  );
}
