"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Phone } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { completeRegistrationAction, mobileLoginAction, requestOtpAction, verifyOtpAction } from "@/lib/auth/actions";
import { mobileInputSchema, registerSchema } from "@/lib/validation/schemas";
import { doorwayNavigate } from "@/components/motion/doorway-transition";

type Step = "mobile" | "otp" | "register";

const slide = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
};

export function LoginFlow({ next, otp = false }: { next: string; otp?: boolean }) {
  const [step, setStep] = useState<Step>("mobile");
  const [mobile, setMobile] = useState("");
  const [resendIn, setResendIn] = useState(30);

  // Signed in → walk through the doorway into the studio.
  const goHome = () => doorwayNavigate(next, { replace: true });

  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === "mobile" ? (
        <motion.div key="mobile" {...slide}>
          <MobileStep
            otp={otp}
            onCodeSent={(m, wait) => {
              setMobile(m);
              setResendIn(wait);
              setStep("otp");
            }}
            onResult={(res) => {
              if (res.next === "home") return goHome();
              setMobile(res.mobile);
              setStep("register");
            }}
          />
        </motion.div>
      ) : step === "otp" ? (
        <motion.div key="otp" {...slide}>
          <OtpStep
            mobile={mobile}
            initialResendIn={resendIn}
            onBack={() => setStep("mobile")}
            onVerified={(res) => (res.next === "home" ? goHome() : setStep("register"))}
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

function MobileStep({
  otp,
  onResult,
  onCodeSent,
}: {
  otp: boolean;
  onResult: (r: { next: "home" | "register"; mobile: string }) => void;
  onCodeSent: (mobile: string, resendIn: number) => void;
}) {
  const [pending, start] = useTransition();
  const form = useForm<z.input<typeof mobileInputSchema>>({ resolver: zodResolver(mobileInputSchema), defaultValues: { mobile: "" } });
  const submit = form.handleSubmit((values) =>
    start(async () => {
      if (otp) {
        const sent = await requestOtpAction(values);
        if (!sent.ok) {
          form.setError("mobile", { message: sent.error });
          return;
        }
        onCodeSent(sent.data.mobile, sent.data.resendIn);
        return;
      }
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
      <StepHeader eyebrow="Sign in or register" title="Welcome" text={otp ? "Enter your mobile number. We'll text you a 6-digit code to verify it's you." : "Enter your mobile number to continue. New here? We'll ask a couple of details next."} />
      <Field label="Mobile number" htmlFor="mobile" error={form.formState.errors.mobile?.message}>
        <div className="relative">
          <Phone className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <Input id="mobile" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" className="h-12 pl-10 text-base tracking-wide" autoFocus aria-invalid={!!form.formState.errors.mobile} {...form.register("mobile")} />
        </div>
      </Field>
      <Button type="submit" size="lg" className="mt-6 w-full" loading={pending}>
        {otp ? "Send code" : "Continue"} <ArrowRight />
      </Button>
    </form>
  );
}

const CODE_LENGTH = 6;

function OtpStep({
  mobile,
  initialResendIn,
  onBack,
  onVerified,
}: {
  mobile: string;
  initialResendIn: number;
  onBack: () => void;
  onVerified: (r: { next: "home" | "register"; mobile: string }) => void;
}) {
  const [digits, setDigits] = useState<string[]>(() => Array(CODE_LENGTH).fill(""));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [resendIn, setResendIn] = useState(initialResendIn);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const verify = (code: string) =>
    start(async () => {
      setError(null);
      const res = await verifyOtpAction({ mobile, code });
      if (!res.ok) {
        setError(res.error);
        setDigits(Array(CODE_LENGTH).fill(""));
        refs.current[0]?.focus();
        return;
      }
      onVerified(res.data);
    });

  const setAt = (i: number, value: string) => {
    const clean = value.replace(/\D/g, "");
    if (clean.length > 1) {
      // Paste or SMS autofill of the whole code.
      const arr = clean.slice(0, CODE_LENGTH).split("");
      const next = Array(CODE_LENGTH).fill("").map((_, k) => arr[k] ?? "");
      setDigits(next);
      if (arr.length === CODE_LENGTH) verify(arr.join(""));
      else refs.current[arr.length]?.focus();
      return;
    }
    const next = [...digits];
    next[i] = clean;
    setDigits(next);
    if (clean && i < CODE_LENGTH - 1) refs.current[i + 1]?.focus();
    if (next.every(Boolean)) verify(next.join(""));
  };

  const resend = () =>
    start(async () => {
      setError(null);
      const res = await requestOtpAction({ mobile });
      if (!res.ok) return setError(res.error);
      setResendIn(res.data.resendIn);
      setDigits(Array(CODE_LENGTH).fill(""));
      toast.success("A new code is on its way.");
    });

  const pretty = `+${mobile.slice(0, mobile.length - 10)} ${mobile.slice(-10, -5)} ${mobile.slice(-5)}`;

  return (
    <div>
      <button type="button" onClick={onBack} className="-ml-2 mb-4 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-ink-muted hover:text-primary">
        <ArrowLeft className="size-4" /> Change number
      </button>
      <StepHeader eyebrow="Verify" title="Enter the code" text={<>We sent a 6-digit code to <span className="font-medium text-primary">{pretty}</span></>} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (digits.every(Boolean)) verify(digits.join(""));
        }}
      >
        <div className="flex justify-between gap-2" role="group" aria-label="One-time code">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                refs.current[i] = el;
              }}
              value={d}
              onChange={(e) => setAt(i, e.target.value)}
              onPaste={(e) => {
                e.preventDefault();
                setAt(i, e.clipboardData.getData("text"));
              }}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
              }}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              aria-label={`Digit ${i + 1}`}
              maxLength={CODE_LENGTH}
              disabled={pending}
              aria-invalid={!!error}
              className="h-14 w-full min-w-0 rounded-md border border-rule bg-surface text-center font-display text-2xl text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-accent/30 aria-[invalid=true]:border-danger"
            />
          ))}
        </div>
        {error && (
          <p className="mt-3 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="mt-6 w-full" loading={pending} disabled={!digits.every(Boolean)}>
          Verify & continue
        </Button>
      </form>
      <div className="mt-5 text-center text-sm text-ink-muted">
        {resendIn > 0 ? (
          <span>Resend code in {resendIn}s</span>
        ) : (
          <button type="button" onClick={resend} disabled={pending} className="font-medium text-primary underline-offset-4 hover:underline">
            Resend code
          </button>
        )}
      </div>
    </div>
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
      <button type="button" onClick={onBack} className="-ml-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Change number
      </button>
      <StepHeader eyebrow="Create your account" title="Tell us about you" text={<>Registering <span className="font-medium text-ink">+{mobile}</span></>} />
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
