"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarCheck } from "lucide-react";
import { toast } from "sonner";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/form-controls";
import { BUDGET_RANGES, PREFERRED_TIMES, PROPERTY_TYPES, enquirySchema, type EnquiryInput } from "@/lib/validation/schemas";
import { submitEnquiryAction } from "@/app/(user)/actions";

/** "Book a consultation" button + form sheet → enquiries. */
export function ConsultationButton({ defaults, variant = "outline", className, label = "Book a consultation" }: { defaults?: { name?: string; city?: string }; variant?: "primary" | "outline"; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const form = useForm<EnquiryInput>({
    resolver: zodResolver(enquirySchema),
    defaultValues: { name: defaults?.name ?? "", city: defaults?.city ?? "", propertyType: undefined, budgetRange: undefined, preferredTime: undefined, message: "" },
  });
  const e = form.formState.errors;

  const submit = form.handleSubmit((values) =>
    start(async () => {
      const res = await submitEnquiryAction(values);
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? "Request sent");
      form.reset({ ...values, message: "" });
      setOpen(false);
    }),
  );

  return (
    <>
      <Button type="button" variant={variant} className={className} onClick={() => setOpen(true)}>
        <CalendarCheck /> {label}
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Book a consultation"
        description="Tell us a little about your home. The studio will call you at your preferred time."
        footer={
          <>
            <Button variant="ghost" type="button" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="consultation-form" loading={pending}>
              Send request
            </Button>
          </>
        }
      >
        <form id="consultation-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" error={e.name?.message}>
            <Input autoComplete="name" aria-invalid={!!e.name} {...form.register("name")} />
          </Field>
          <Field label="City" error={e.city?.message}>
            <Input autoComplete="address-level2" aria-invalid={!!e.city} {...form.register("city")} />
          </Field>
          <Field label="Property type" error={e.propertyType?.message}>
            <NativeSelect value={form.watch("propertyType") ?? ""} onChange={(ev) => form.setValue("propertyType", ev.target.value as EnquiryInput["propertyType"], { shouldValidate: true })}>
              <option value="">Choose…</option>
              {PROPERTY_TYPES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Budget" error={e.budgetRange?.message}>
            <NativeSelect value={form.watch("budgetRange") ?? ""} onChange={(ev) => form.setValue("budgetRange", ev.target.value as EnquiryInput["budgetRange"], { shouldValidate: true })}>
              <option value="">Choose…</option>
              {BUDGET_RANGES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Best time to call" error={e.preferredTime?.message} className="sm:col-span-2">
            <NativeSelect value={form.watch("preferredTime") ?? ""} onChange={(ev) => form.setValue("preferredTime", ev.target.value as EnquiryInput["preferredTime"], { shouldValidate: true })}>
              <option value="">Choose…</option>
              {PREFERRED_TIMES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Anything else? (optional)" error={e.message?.message} className="sm:col-span-2">
            <Textarea rows={3} {...form.register("message")} />
          </Field>
        </form>
      </Dialog>
    </>
  );
}
