"use client";

import { useState, useTransition } from "react";
import { doorwayNavigate } from "@/components/motion/doorway-transition";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Lock } from "lucide-react";
import type { z } from "zod";
import { adminLoginSchema } from "@/lib/validation/schemas";
import { adminLoginAction } from "@/lib/auth/actions";
import { Field, Input } from "@/components/ui/form-controls";
import { Button } from "@/components/ui/button";

export function AdminLoginForm({ next }: { next: string }) {
  const [pending, start] = useTransition();
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.input<typeof adminLoginSchema>>({ resolver: zodResolver(adminLoginSchema), defaultValues: { email: "", password: "" } });
  const e = form.formState.errors;
  const submit = form.handleSubmit((values) =>
    start(async () => {
      setError(null);
      const res = await adminLoginAction(values);
      if (!res.ok) return setError(res.error);
      doorwayNavigate(next, { replace: true });
    }),
  );
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="mb-7">
        <p className="eyebrow mb-2">Secure sign in</p>
        <h2 className="text-[1.9rem]">Admin</h2>
      </div>
      <Field label="Email" htmlFor="email" error={e.email?.message}>
        <Input id="email" type="email" autoComplete="username" autoFocus aria-invalid={!!e.email} {...form.register("email")} />
      </Field>
      <Field label="Password" htmlFor="password" error={e.password?.message}>
        <div className="relative">
          <Input id="password" type={show ? "text" : "password"} autoComplete="current-password" className="pr-11" aria-invalid={!!e.password} {...form.register("password")} />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded text-ink-muted" aria-label={show ? "Hide password" : "Show password"}>
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </Field>
      {error && (
        <p className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        <Lock /> Sign in
      </Button>
    </form>
  );
}
