import { useMutation } from "@tanstack/react-query";
import { useState, type SubmitEvent } from "react";
import { z } from "zod";
import { loginInputSchema, type LoginResult } from "@shared/auth/auth.schema";
import { loginMutation } from "../mutations/auth.mutations";
import { isFieldErrorCode, type FieldErrorCode } from "../lib/login-messages";

type FieldErrors = Partial<Record<"email" | "password", FieldErrorCode>>;
type LoginFailure = Extract<LoginResult, { ok: false }>;

const firstKnown = (messages: string[] | undefined) => messages?.find(isFieldErrorCode);

export function useLoginForm(onSuccess: () => void) {
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<LoginFailure | null>(null);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const mutation = useMutation(loginMutation());

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = loginInputSchema.safeParse({
      email: form.get("email"),
      password: form.get("password"),
    });

    if (!parsed.success) {
      const { fieldErrors: errors } = z.flattenError(parsed.error);
      const email = firstKnown(errors.email);
      const password = firstKnown(errors.password);
      setFieldErrors({ ...(email && { email }), ...(password && { password }) });
      return;
    }

    setFieldErrors({});
    setFailure(null);
    mutation.mutate(parsed.data, {
      onSuccess: (result) => {
        if (result.ok) {
          onSuccess();
          return;
        }
        setFailure(result);
        setRetryAt(result.retryAfterSeconds ? Date.now() + result.retryAfterSeconds * 1000 : null);
      },
      onError: () => setFailure({ ok: false, code: "network" }),
    });
  };

  return { handleSubmit, fieldErrors, failure, retryAt, isPending: mutation.isPending };
}
