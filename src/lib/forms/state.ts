/** Shape returned by every Server Action used with useActionState. */
export interface FormState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<string, string>>;
  /** Echo of submitted (non-secret) values so the form keeps what the user typed. */
  values?: Record<string, string | string[]>;
}

export const initialFormState: FormState = { status: "idle" };

export function formValues(formData: FormData, omit: readonly string[] = []) {
  const values: Record<string, string | string[]> = {};
  for (const key of new Set(formData.keys())) {
    if (omit.includes(key) || key.startsWith("$ACTION")) continue;
    const all = formData.getAll(key).filter((v): v is string => typeof v === "string");
    values[key] = all.length > 1 ? all : (all[0] ?? "");
  }
  return values;
}

/** Maps zod issues to { field: firstMessage } using our own Spanish messages. */
export function fieldErrorsFrom(
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "_form");
    out[key] ??= issue.message;
  }
  return out;
}
