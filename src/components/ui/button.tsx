import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/* Mirrors the website's .button / .button--primary / --outline / --light. */
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border-[1.5px] border-transparent font-sans font-medium leading-tight transition-[background-color,color,border-color] duration-200 ease-[ease] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[1.1em] [&_svg]:shrink-0 select-none",
  {
    variants: {
      variant: {
        primary: "bg-primary text-on-primary hover:bg-primary-deep",
        outline: "border-primary text-primary bg-transparent hover:bg-primary hover:text-on-primary",
        light: "bg-bg text-ink hover:bg-surface",
        ghost: "text-ink hover:bg-primary/[0.06]",
        accent: "bg-accent text-surface hover:bg-accent-ink",
        danger: "bg-danger text-white hover:bg-danger/90",
        link: "text-ink underline-offset-4 hover:underline px-0 h-auto min-h-0",
      },
      size: {
        sm: "min-h-9 px-3 text-sm",
        md: "min-h-12 px-[1.4rem] py-[0.8rem] text-base",
        lg: "min-h-12 px-[1.4rem] py-[0.8rem] text-base",
        icon: "size-11 p-0",
        "icon-sm": "size-9 p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild, loading, children, disabled, ...props },
  ref,
) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} {...props}>
      {asChild ? (
        children
      ) : (
        <>
          {loading && <Loader2 className="animate-spin" aria-hidden />}
          {children}
        </>
      )}
    </Comp>
  );
});
