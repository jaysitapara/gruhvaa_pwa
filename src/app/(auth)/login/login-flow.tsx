"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Phone } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { completeRegistrationAction, mobileLoginAction } from "@/lib/auth/actions";
import { mobileInputSchema, registerSchema } from "@/lib/validation/schemas";
import { doorwayNavigate } from "@/components/motion/doorway-transition";

type Step = "mobile" | "register";

const slide = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
};

export function LoginFlow({ next }: { next: string }) {
  const [step, setStep] = useState<Step>("mobile");
  const [mobile, setMobile] = useState("");

  // Signed in → walk through the doorway into the studio.
  const goHome = () => doorwayNavigate(next, { replace: true });

  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === "mobile" ? (
        <motion.div key="mobile" {...slide}>
          <MobileStep
            onResult={(res) => {
              if (res.next === "home") return goHome();
              setMobile(res.mobile);
              setStep("register");
            }}
          />
        </motion.div>
      ) : (
        <motion.div key="register" {...slide}>
          <RegisterStep mobile={mobile} onBack={() => setStep("mobile")} onDone={goHome} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function StepHeader({ eyebrow, title, text }: { eyebrow: string; title: string; text?: React.ReactNode }) {
  return (
    <div className="mb-7">
      <p className="eyebrow mb-2">{eyebrow}</p>
      <h2 className="text-[1.9rem]">{title}</h2>
      {text && <p className="mt-2 text-sm text-ink-muted">{text}</p>}
    </div>
  );
}

function MobileStep({ onResult }: { onResult: (r: { next: "home" | "register"; mobile: string }) => void }) {
  const [pending, start] = useTransition();
  const form = useForm<z.input<typeof mobileInputSchema>>({ resolver: zodResolver(mobileInputSchema), defaultValues: { mobile: "" } });
  const submit = form.handleSubmit((values) =>
    start(async () => {
      const res = await mobileLoginAction(values);
      if (!res.ok) {
        form.setError("mobile", { message: res.error });
        return;
      }
      onResult(res.data);
    }),
  );
  return (
    <form onSubmit={submit} noValidate>
      <StepHeader eyebrow="Sign in or register" title="Welcome" text="Enter your mobile number to continue. New here? We'll ask a couple of details next." />
      <Field label="Mobile number" htmlFor="mobile" error={form.formState.errors.mobile?.message}>
        <div className="relative">
          <Phone className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <Input id="mobile" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" className="h-12 pl-10 text-base tracking-wide" autoFocus aria-invalid={!!form.formState.errors.mobile} {...form.register("mobile")} />
        </div>
      </Field>
      <Button type="submit" size="lg" className="mt-6 w-full" loading={pending}>
        Continue <ArrowRight />
      </Button>
    </form>
  );
}

function RegisterStep({ mobile, onBack, onDone }: { mobile: string; onBack: () => void; onDone: () => void }) {
  const [pending, start] = useTransition();
  const form = useForm<z.input<typeof registerSchema>>({ resolver: zodResolver(registerSchema), defaultValues: { name: "", address: "", city: "" } });
  const submit = form.handleSubmit((values) =>
    start(async () => {
      const res = await completeRegistrationAction(values);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      onDone();
    }),
  );
  const e = form.formState.errors;
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <button type="button" onClick={onBack} className="-ml-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-ink-muted hover:text-primary">
        <ArrowLeft className="size-4" /> Change number
      </button>
      <StepHeader eyebrow="Create your account" title="Tell us about you" text={<>Registering <span className="font-medium text-primary">+{mobile}</span></>} />
      <Field label="Full name" htmlFor="name" error={e.name?.message}>
        <Input id="name" autoComplete="name" autoFocus aria-invalid={!!e.name} {...form.register("name")} />
      </Field>
      <Field label="Address" htmlFor="address" error={e.address?.message}>
        <Textarea id="address" autoComplete="street-address" rows={3} aria-invalid={!!e.address} {...form.register("address")} />
      </Field>
      <Field label="City" htmlFor="city" error={e.city?.message}>
        <Input id="city" autoComplete="address-level2" {...form.register("city")} />
      </Field>
      <Button type="submit" size="lg" className="mt-2 w-full" loading={pending}>
        Enter the studio <ArrowRight />
      </Button>
    </form>
  );
}
