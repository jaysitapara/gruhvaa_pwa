"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import { adminPasswordSchema } from "@/lib/validation/schemas";
import { changeAdminPasswordAction } from "@/app/admin/actions";
import { Field, Input } from "@/components/ui/form-controls";
import { Button } from "@/components/ui/button";

export function PasswordForm() {
  const [pending, start] = useTransition();
  const form = useForm<z.input<typeof adminPasswordSchema>>({ resolver: zodResolver(adminPasswordSchema), defaultValues: { current: "", next: "", confirm: "" } });
  const e = form.formState.errors;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((v) => start(async () => { const r = await changeAdminPasswordAction(v); if (r.ok) { toast.success("Password updated. Other sessions were signed out."); form.reset(); } else toast.error(r.error); }))}
    >
      <Field label="Current password" error={e.current?.message}><Input type="password" autoComplete="current-password" {...form.register("current")} /></Field>
      <Field label="New password" error={e.next?.message} hint="At least 12 characters with upper & lower case and a number."><Input type="password" autoComplete="new-password" {...form.register("next")} /></Field>
      <Field label="Confirm new password" error={e.confirm?.message}><Input type="password" autoComplete="new-password" {...form.register("confirm")} /></Field>
      <Button type="submit" loading={pending}>Update password</Button>
    </form>
  );
}
