# Desafio 4 — Interface Inteligente para Consulta de Arquivos CSV

Protótipo (MVP) de uma solução com **agentes inteligentes** que respondem perguntas em
linguagem natural sobre dados armazenados em arquivos CSV.

- **Interface A – Carga dos dados:** upload de um `.ZIP` contendo um ou mais CSVs e o
  dicionário de dados. O ZIP é descompactado e interpretado no navegador.
- **Interface B – Consulta:** chat em linguagem natural com respostas em **texto + tabela + gráfico**.

## Framework de agentes

**LangChain (JS/TS)** — `ChatPromptTemplate` + `ChatOpenAI` + `JsonOutputParser` /
`StringOutputParser`, com o modelo `google/gemini-3.6-flash` servido pelo gateway de IA
(API compatível com OpenAI). As chaves ficam apenas no servidor (`process.env.LOVABLE_API_KEY`).

## Arquitetura

```text
 Navegador (Interfaces A e B)                    Servidor (server functions)
 ┌───────────────────────────────┐               ┌──────────────────────────────┐
 │ UploadPanel  → dataset.ts     │               │ agents.functions.ts (RPC)    │
 │  JSZip + PapaParse + tipos    │               │   ├── planQuery              │
 │ SchemaPanel  (esquema/dic.)   │               │   └── explainResult          │
 │ ChatPanel    (perguntas)      │  ──HTTPS──▶   │ agents.server.ts (LangChain) │
 │ orchestrator.ts (loop)        │  ◀────────    │   ├── Agente Planejador      │
 │ sql-engine.ts (tool AlaSQL)   │               │   └── Agente Analista        │
 │ ResultView (tabela/gráfico)   │               └──────────────┬───────────────┘
 └───────────────────────────────┘                              ▼  AI Gateway (LLM)
```

### Agentes

| Agente | Papel | Entrada | Saída |
|---|---|---|---|
| **Planejador (SQL Analyst)** | traduz a pergunta em uma consulta SQL segura | pergunta, esquema inferido, dicionário de dados, histórico | JSON `{reasoning, sql, chart, answerHint}` |
| **Analista (Data Analyst)** | interpreta o resultado real da consulta | pergunta, SQL, linhas retornadas | resposta em português com os números exatos |

### Ferramenta (tool)

`runSql` (AlaSQL, em memória, no navegador): valida que a consulta é `SELECT`, executa e
devolve as linhas. Em caso de erro, a mensagem volta ao Planejador para **autocorreção**
(até 3 tentativas).

## Fluxo

1. Upload do ZIP → CSVs viram tabelas com tipos inferidos (número/data/texto, com suporte a
   números no formato brasileiro e arquivos em Latin-1).
2. A interface de consulta é liberada automaticamente.
3. Pergunta → Planejador → SQL → AlaSQL → (autocorreção se falhar) → Analista → resposta.
4. A UI exibe texto, gráfico (barra/linha/pizza, escolhido pelo agente), tabela e, sob demanda,
   o raciocínio e o SQL executado.

## Estrutura do projeto

```
src/lib/dataset.ts        # processamento do ZIP/CSV e inferência de esquema
src/lib/sql-engine.ts     # tool de execução SQL (AlaSQL)
src/lib/agents.server.ts  # prompts e cadeias LangChain (server-only)
src/lib/agents.functions.ts # server functions (RPC) com validação Zod
src/lib/orchestrator.ts   # orquestração multi-agente + loop de autocorreção
src/components/           # UploadPanel, SchemaPanel, ChatPanel, ResultView
src/routes/index.tsx      # página com as Interfaces A e B
```

## Executar

```bash
npm install
npm run dev     # http://localhost:8080
```

Variável de ambiente necessária no servidor: `LOVABLE_API_KEY` (chave do gateway de IA).

## Perguntas de exemplo

- Quais foram os cinco maiores fornecedores por valor total?
- Qual foi o total gasto em cada mês?
- Qual produto apresentou o maior volume comprado?
- Qual categoria concentra o maior valor de compras?
- Qual o preço médio dos itens comprados no estado de SP?

## Escolha de LLM

O usuário escolhe o provedor e o modelo na interface (persistido no navegador):

- **Lovable AI Gateway** (nuvem, chave gerenciada no servidor): Gemini 3.6/3.5/3.1, Gemini 2.5 Pro, GPT-5.4, etc.
- **Ollama local** (`http://localhost:11434`): qualquer modelo instalado; o botão de atualizar lista via `/api/tags`.
  Inicie com `OLLAMA_ORIGINS=* ollama serve` para permitir a chamada direta do navegador.
- **Qualquer endpoint compatível com a API OpenAI** (LM Studio, vLLM, Groq, OpenAI): URL base, modelo e API key opcional.

Os prompts dos agentes Planejador e Analista são compartilhados (`src/lib/prompts.ts`); o Gateway roda via LangChain no servidor (`agents.server.ts`) e os provedores locais são chamados direto do navegador (`src/lib/llm.ts`), sem enviar chaves ao servidor.
