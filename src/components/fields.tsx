import type { FormState } from "@/lib/validation/schemas";
import { ACCOUNT_TYPE_LABELS } from "@/lib/types";

export const CURRENCIES = ["CZK", "EUR", "USD", "GBP", "PLN", "CHF", "HUF", "JPY", "SEK", "NOK", "DKK", "CAD", "AUD"];
export const COLORS = ["#1f5c4a", "#5a6ea3", "#7766a3", "#a9587a", "#c0693f", "#ab8630", "#3b8687", "#8f8c85"];

export function FieldError({ state, name }: { state: FormState; name: string }) {
  const msg = state?.fieldErrors?.[name];
  return msg ? <p className="mt-1 text-sm text-expense">{msg}</p> : null;
}

export function FormError({ state }: { state: FormState }) {
  return state?.error ? (
    <p className="rounded-xl bg-expense/10 p-3 text-sm text-expense" role="alert">
      {state.error}
    </p>
  ) : null;
}

export function AccountTypeSelect({ name, defaultValue = "checking", id }: { name: string; defaultValue?: string; id?: string }) {
  return (
    <select className="input" name={name} id={id} defaultValue={defaultValue}>
      {Object.entries(ACCOUNT_TYPE_LABELS).map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

export function ColorPicker({ name, defaultValue = COLORS[0] }: { name: string; defaultValue?: string }) {
  const colors = COLORS.includes(defaultValue) ? COLORS : [defaultValue, ...COLORS];
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((c) => (
        <label key={c} className="cursor-pointer">
          <input type="radio" name={name} value={c} defaultChecked={c === defaultValue} className="peer sr-only" />
          <span className="block h-8 w-8 rounded-full ring-offset-2 ring-offset-surface peer-checked:ring-2 peer-checked:ring-fg peer-focus-visible:ring-2" style={{ background: c }} aria-label={c} />
        </label>
      ))}
    </div>
  );
}
