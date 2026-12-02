import { z } from "zod";
import { parseAmount } from "../domain/money";
import { isValidISODate } from "../domain/dates";
import { parseTags } from "../domain/business";

/** Kladná částka zadaná textem → haléře. */
export const amountField = z
  .string()
  .transform((s, ctx) => {
    const v = parseAmount(s);
    if (v === null || v <= 0) {
      ctx.addIssue({ code: "custom", message: "Zadej kladnou částku" });
      return z.NEVER;
    }
    return v;
  });

/** Libovolná částka (i záporná, i nula) – počáteční zůstatek. */
export const signedAmountField = z.string().transform((s, ctx) => {
  if (!s.trim()) return 0;
  const v = parseAmount(s);
  if (v === null) {
    ctx.addIssue({ code: "custom", message: "Neplatná částka" });
    return z.NEVER;
  }
  return v;
});

export const optionalAmountField = z.string().transform((s, ctx) => {
  if (!s.trim()) return null;
  const v = parseAmount(s);
  if (v === null || v < 0) {
    ctx.addIssue({ code: "custom", message: "Neplatná částka" });
    return z.NEVER;
  }
  return v;
});

export const dateField = z.string().refine(isValidISODate, "Neplatné datum");
const uuid = z.string().uuid();
const optionalUuid = z
  .string()
  .optional()
  .transform((s) => (s ? s : null))
  .pipe(uuid.nullable());

export const accountTypeSchema = z.enum(["checking", "cash", "savings", "credit_card"]);
export const colorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Neplatná barva");
export const currencySchema = z.string().regex(/^[A-Z]{3}$/, "Neplatná měna");

export const accountSchema = z.object({
  name: z.string().trim().min(1, "Zadej název").max(60),
  type: accountTypeSchema,
  initial_balance: signedAmountField,
  color: colorSchema,
  currency: currencySchema.optional(),
});

export const onboardingSchema = z.object({
  currency: currencySchema,
  account_name: z.string().trim().min(1, "Zadej název účtu").max(60),
  account_type: accountTypeSchema,
  initial_balance: signedAmountField,
  monthly_income: optionalAmountField,
  monthly_budget: optionalAmountField,
});

export const transactionSchema = z
  .object({
    type: z.enum(["expense", "income", "transfer"]),
    amount: amountField,
    account_id: uuid,
    transfer_account_id: optionalUuid,
    category_id: optionalUuid,
    date: dateField,
    note: z.string().trim().max(500).default(""),
    repeat: z.enum(["none", "daily", "weekly", "monthly", "yearly"]).default("none"),
    transfer_amount: z
      .string()
      .optional()
      .transform((s, ctx) => {
        if (!s?.trim()) return null;
        const v = parseAmount(s);
        if (v === null || v <= 0) {
          ctx.addIssue({ code: "custom", message: "Zadej kladnou částku" });
          return z.NEVER;
        }
        return v;
      }),
    business: z
      .string()
      .optional()
      .transform((v) => v === "1"),
    tags: z
      .string()
      .optional()
      .transform((v) => parseTags(v ?? "")),
  })
  .superRefine((v, ctx) => {
    if (v.type === "transfer") {
      if (!v.transfer_account_id) ctx.addIssue({ code: "custom", path: ["transfer_account_id"], message: "Vyber cílový účet" });
      else if (v.transfer_account_id === v.account_id) ctx.addIssue({ code: "custom", path: ["transfer_account_id"], message: "Cílový účet musí být jiný" });
    }
  })
  .transform((v) => ({
    ...v,
    transfer_amount: v.type === "transfer" ? v.transfer_amount : null,
    transfer_account_id: v.type === "transfer" ? v.transfer_account_id : null,
    category_id: v.type === "transfer" ? null : v.category_id,
  }));

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Zadej název").max(40),
  type: z.enum(["expense", "income"]),
  parent_id: optionalUuid,
  icon: z.string().trim().min(1).max(8),
  color: colorSchema,
});

export const importRowSchema = z.object({
  date: dateField,
  amount: z.number().int().positive(),
  type: z.enum(["income", "expense"]),
  note: z.string().max(500),
});


export type FormState =
  | {
      error?: string;
      fieldErrors?: Record<string, string>;
      ok?: boolean;
      redirect?: string;
      /** Po ručním přeřazení transakce nabídneme pravidlo (Fáze 2). */
      suggestRule?: { match_text: string; category_id: string };
    }
  | undefined;

export function formErrors(err: z.ZodError): FormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    fieldErrors[key] ??= issue.message;
  }
  return { error: "Zkontroluj zvýrazněná pole", fieldErrors };
}

// ---------- Fáze 2 ----------
export const budgetSchema = z.object({
  category_id: uuid,
  limit_amount: optionalAmountField,
});

export const goalSchema = z.object({
  name: z.string().trim().min(1, "Zadej název").max(60),
  target_amount: amountField,
  deadline: z
    .string()
    .optional()
    .transform((s) => (s ? s : null))
    .pipe(dateField.nullable()),
  icon: z.string().trim().min(1).max(8),
  color: colorSchema,
});

export const depositSchema = z.object({
  goal_id: uuid,
  kind: z.enum(["deposit", "withdraw"]).default("deposit"),
  amount: amountField,
  date: dateField,
  note: z.string().trim().max(200).default(""),
});

export const ruleSchema = z.object({
  match_text: z.string().trim().min(2, "Zadej aspoň 2 znaky").max(60),
  category_id: uuid,
});

// ---------- Fáze 3 ----------
const optionalDate = z
  .string()
  .optional()
  .transform((s) => (s ? s : null))
  .pipe(dateField.nullable());

export const debtSchema = z.object({
  direction: z.enum(["owed_to_me", "i_owe"]),
  person: z.string().trim().min(1, "Zadej jméno").max(60),
  title: z.string().trim().max(120).default(""),
  amount: amountField,
  currency: currencySchema,
  date: dateField,
  due_date: optionalDate,
});

export const debtPaymentSchema = z.object({
  debt_id: uuid,
  amount: amountField,
  date: dateField,
  note: z.string().trim().max(200).default(""),
});
