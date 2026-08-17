import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { runPlanner, runExplainer } from "./agents.server";

const planSchema = z.object({
  question: z.string().min(1).max(2000),
  schema: z.string().max(60000),
  dictionary: z.string().max(60000).default(""),
  history: z.string().max(8000).default(""),
  repair: z.string().max(2000).optional(),
  model: z.string().max(120).optional(),
});

export const planQuery = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => planSchema.parse(data))
  .handler(async ({ data }) => runPlanner(data));

const explainSchema = z.object({
  question: z.string().min(1).max(2000),
  hint: z.string().max(4000).default(""),
  sql: z.string().max(8000),
  rows: z.array(z.unknown()).max(200),
  rowCount: z.number().int().nonnegative(),
  model: z.string().max(120).optional(),
});

export const explainResult = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => explainSchema.parse(data))
  .handler(async ({ data }) => ({ answer: await runExplainer(data) }));
