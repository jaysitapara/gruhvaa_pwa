"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import { profileSchema } from "@/lib/validation/schemas";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { Button } from "@/components/ui/button";
import { updateProfileAction } from "../actions";

export function ProfileForm({ initial }: { initial: { name: string; address: string; city: string } }) {
  const [pending, start] = useTransition();
  const form = useForm<z.input<typeof profileSchema>>({ resolver: zodResolver(profileSchema), defaultValues: initial });
  const e = form.formState.errors;
  const submit = form.handleSubmit((values) =>
    start(async () => {
      const res = await updateProfileAction(values);
      if (res.ok) {
        toast.success("Profile updated");
        form.reset(values);
      } else toast.error(res.error);
    }),
  );
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Full name" htmlFor="p-name" error={e.name?.message} className="sm:col-span-2">
        <Input id="p-name" autoComplete="name" aria-invalid={!!e.name} {...form.register("name")} />
      </Field>
      <Field label="Address" htmlFor="p-address" error={e.address?.message} className="sm:col-span-2">
        <Textarea id="p-address" rows={3} autoComplete="street-address" aria-invalid={!!e.address} {...form.register("address")} />
      </Field>
      <Field label="City" htmlFor="p-city" error={e.city?.message}>
        <Input id="p-city" autoComplete="address-level2" {...form.register("city")} />
      </Field>
      <div className="flex items-end sm:justify-end">
        <Button type="submit" loading={pending} disabled={!form.formState.isDirty} className="w-full sm:w-auto">
          Save changes
        </Button>
      </div>
    </form>
  );
}
