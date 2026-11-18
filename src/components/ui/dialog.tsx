"use client";

import * as React from "react";
import { Dialog as D } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  /** "sheet" slides up from the bottom on phones (native feel) and centres on larger screens. */
  variant?: "center" | "sheet";
};

const sizes = { sm: "sm:max-w-sm", md: "sm:max-w-lg", lg: "sm:max-w-2xl", xl: "sm:max-w-4xl" };

export function Dialog({ open, onOpenChange, title, description, children, footer, size = "md", variant = "sheet" }: DialogProps) {
  const reduce = useReducedMotion();
  const isSheet = variant === "sheet";
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <D.Portal forceMount>
            <D.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-[80] bg-primary-deep/30 backdrop-blur-[3px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              />
            </D.Overlay>
            <D.Content
              forceMount
              className={cn("fixed inset-0 z-[81] flex justify-center focus:outline-none", isSheet ? "items-end sm:items-center sm:p-6" : "items-center p-4")}
              onPointerDown={(e) => {
                if (e.target === e.currentTarget) onOpenChange(false);
              }}
            >
              <motion.div
                className={cn(
                  "glass glass-strong flex max-h-[92dvh] w-full flex-col text-primary",
                  isSheet ? "rounded-t-[28px] pb-[var(--safe-bottom)] sm:rounded-[24px] sm:pb-0" : "rounded-[24px]",
                  sizes[size],
                )}
                initial={reduce ? { opacity: 0 } : isSheet ? { y: 40, opacity: 0 } : { opacity: 0, scale: 0.97 }}
                animate={reduce ? { opacity: 1 } : { y: 0, opacity: 1, scale: 1 }}
                exit={reduce ? { opacity: 0 } : isSheet ? { y: 40, opacity: 0 } : { opacity: 0, scale: 0.97 }}
                transition={{ type: "tween", ease: [0.22, 1, 0.36, 1], duration: 0.28 }}
              >
                {isSheet && <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-primary/15 sm:hidden" aria-hidden />}
                <div className="flex items-start justify-between gap-4 border-b border-rule px-5 py-4">
                  <div className="min-w-0">
                    <D.Title className="font-display text-xl leading-tight">{title}</D.Title>
                    {description ? (
                      <D.Description className="mt-1 text-sm text-ink-muted">{description}</D.Description>
                    ) : (
                      <D.Description className="sr-only">{typeof title === "string" ? title : "Dialog"}</D.Description>
                    )}
                  </div>
                  <D.Close className="-mr-2 -mt-1 rounded-md p-2 text-ink-muted hover:bg-primary/5 hover:text-primary" aria-label="Close">
                    <X className="size-5" />
                  </D.Close>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
                {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-rule px-5 py-3.5">{footer}</div>}
              </motion.div>
            </D.Content>
          </D.Portal>
        )}
      </AnimatePresence>
    </D.Root>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  tone = "danger",
  onConfirm,
  loading,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  tone?: "danger" | "primary";
  onConfirm: () => void;
  loading?: boolean;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size="sm"
      variant="center"
      footer={
        <>
          <button type="button" className="min-h-10 rounded-md px-4 text-sm font-medium hover:bg-primary/5" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            className={cn("min-h-10 rounded-md px-4 text-sm font-medium text-white disabled:opacity-60", tone === "danger" ? "bg-danger" : "bg-primary")}
            onClick={onConfirm}
          >
            {loading ? "Working…" : confirmLabel}
          </button>
        </>
      }
    >
      {description && <div className="text-sm text-ink-muted">{description}</div>}
    </Dialog>
  );
}
