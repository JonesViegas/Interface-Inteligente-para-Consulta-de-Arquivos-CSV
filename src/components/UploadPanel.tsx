import { useRef, useState } from "react";
import { FileArchive, Loader2, UploadCloud } from "lucide-react";
import { loadZip, type Dataset } from "@/lib/dataset";

export function UploadPanel({ onLoaded }: { onLoaded: (d: Dataset) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!/\.zip$/i.test(file.name)) {
      setError("Envie um arquivo .ZIP contendo os CSVs e o dicionário de dados.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      onLoaded(await loadZip(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao processar o arquivo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel p-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="rounded-lg bg-primary/15 p-2 text-primary">
          <FileArchive className="size-5" />
        </span>
        <div>
          <h2 className="text-lg font-semibold">Interface A — Carga dos dados</h2>
          <p className="text-sm text-muted-foreground">
            ZIP com um ou mais CSVs e, opcionalmente, o dicionário de dados.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFile(e.dataTransfer.files?.[0]);
        }}
        disabled={busy}
        className={`flex w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-14 transition-colors ${
          dragging ? "border-primary bg-primary/10" : "border-border bg-surface/40 hover:border-primary/60"
        }`}
      >
        {busy ? (
          <Loader2 className="size-8 animate-spin text-primary" />
        ) : (
          <UploadCloud className="size-8 text-primary" />
        )}
        <span className="font-medium">
          {busy ? "Processando arquivos…" : "Arraste o .ZIP aqui ou clique para selecionar"}
        </span>
        <span className="text-xs text-muted-foreground">
          Os dados são processados no seu navegador. Nenhum arquivo é armazenado em servidor.
        </span>
      </button>

      <input
        ref={inputRef}
        type="file"
        accept=".zip"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {error && (
        <p className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive-foreground">
          {error}
        </p>
      )}
    </div>
  );
}
