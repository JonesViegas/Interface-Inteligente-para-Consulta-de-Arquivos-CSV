import { useState } from "react";
import { Cpu, Loader2, RefreshCw } from "lucide-react";
import {
  LOVABLE_MODELS,
  OLLAMA_SUGGESTED,
  listOllamaModels,
  providerLabel,
  type LlmConfig,
  type LlmProvider,
} from "@/lib/llm";

const PROVIDERS: LlmProvider[] = ["lovable", "ollama", "openai"];

export function LlmPicker({
  config,
  onChange,
}: {
  config: LlmConfig;
  onChange: (c: LlmConfig) => void;
}) {
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setProvider(provider: LlmProvider) {
    onChange({
      ...config,
      provider,
      model:
        provider === "lovable"
          ? (LOVABLE_MODELS[0] as string)
          : provider === "ollama"
            ? (ollamaModels[0] ?? "llama3.1")
            : "",
      baseUrl:
        provider === "ollama"
          ? "http://localhost:11434"
          : provider === "openai"
            ? "http://localhost:1234/v1"
            : config.baseUrl,
    });
  }

  async function refreshOllama() {
    setLoading(true);
    setError(null);
    try {
      const models = await listOllamaModels(config.baseUrl);
      setOllamaModels(models);
      if (models.length > 0 && !models.includes(config.model)) {
        onChange({ ...config, model: models[0] as string });
      }
      if (models.length === 0) setError("Nenhum modelo instalado no Ollama.");
    } catch (err) {
      setError(
        `Não foi possível conectar ao Ollama (${err instanceof Error ? err.message : "erro"}). Inicie com OLLAMA_ORIGINS=* ollama serve para permitir o acesso pelo navegador.`,
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-md border border-input bg-surface/40 px-2 py-1.5 text-xs outline-none focus:border-primary/70";

  return (
    <div className="rounded-lg border border-border bg-surface/30 p-3">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
        <Cpu className="size-3.5 text-agent" /> Modelo de linguagem
      </div>

      <div className="mb-2 grid grid-cols-3 gap-1">
        {PROVIDERS.map((p) => (
          <button
            key={p}
            onClick={() => setProvider(p)}
            className={`rounded-md border px-1.5 py-1 text-[10px] transition-colors ${
              config.provider === p
                ? "border-primary/70 bg-primary/15 text-primary"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {providerLabel(p).split(" ")[0]}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {config.provider === "lovable" && (
          <select
            value={config.model}
            onChange={(e) => onChange({ ...config, model: e.target.value })}
            className={inputClass}
          >
            {LOVABLE_MODELS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        )}

        {config.provider === "ollama" && (
          <>
            <input
              value={config.baseUrl}
              onChange={(e) => onChange({ ...config, baseUrl: e.target.value })}
              placeholder="http://localhost:11434"
              className={inputClass}
            />
            <div className="flex gap-1">
              <input
                list="ollama-models"
                value={config.model}
                onChange={(e) => onChange({ ...config, model: e.target.value })}
                placeholder="llama3.1"
                className={inputClass}
              />
              <datalist id="ollama-models">
                {(ollamaModels.length > 0 ? ollamaModels : OLLAMA_SUGGESTED).map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
              <button
                onClick={() => void refreshOllama()}
                title="Buscar modelos instalados"
                className="shrink-0 rounded-md border border-border px-2 text-muted-foreground transition-colors hover:text-primary"
              >
                {loading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="size-3.5" />
                )}
              </button>
            </div>
          </>
        )}

        {config.provider === "openai" && (
          <>
            <input
              value={config.baseUrl}
              onChange={(e) => onChange({ ...config, baseUrl: e.target.value })}
              placeholder="https://api.openai.com/v1"
              className={inputClass}
            />
            <input
              value={config.model}
              onChange={(e) => onChange({ ...config, model: e.target.value })}
              placeholder="nome do modelo"
              className={inputClass}
            />
            <input
              type="password"
              value={config.apiKey}
              onChange={(e) => onChange({ ...config, apiKey: e.target.value })}
              placeholder="API key (opcional em servidores locais)"
              className={inputClass}
            />
          </>
        )}

        {error && <p className="text-[10px] text-destructive-foreground">{error}</p>}
        {config.provider !== "lovable" && (
          <p className="text-[10px] text-muted-foreground">
            Chamado direto do navegador — nenhuma chave é enviada ao servidor.
          </p>
        )}
      </div>
    </div>
  );
}
