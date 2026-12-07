import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

// DISKOE / Button (Figma 2453:242) and "Merken / sekundär" (44 px, used for the
// section buttons). Colours come from the design tokens only.
// All variants are at least 44 px high (framework §3.4 and checklist D3). The "Lg" variants differ in
// padding only; the Figma kit button is 40 px (deviation decided by the founder, 25.11.2026).
export type ButtonVariant =
  "primary" | "outline" | "ghost" | "secondary" | "primaryLg" | "ghostLg";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground min-h-11 px-4 py-[9.5px]",
  outline:
    "bg-background text-foreground border-border min-h-11 border px-4 py-[9.5px] shadow-sm",
  ghost: "bg-[var(--paper)] text-foreground min-h-11 px-4 py-[9.5px]",
  secondary:
    "bg-background text-foreground border-border min-h-11 border px-6 py-[9.5px]",
  primaryLg: "bg-primary text-primary-foreground min-h-11 px-6 py-[9.5px]",
  ghostLg:
    "bg-[var(--paper)] text-foreground border-border-strong min-h-11 border px-6 py-[9.5px]",
};

export function buttonClass(variant: ButtonVariant, extra = ""): string {
  return `${BASE} ${VARIANT[variant]} ${extra}`.trim();
}

// UX-27: a button that sends something to the server shows the loading state
// at once: spinner plus the text of the action, locked, colour fully readable
// (no grey like "disabled"). The caller passes the loading text as children.
export function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <circle cx="8" cy="8" r="6" opacity="0.25" />
      <path d="M14 8a6 6 0 0 0-6-6" />
    </svg>
  );
}

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  loading?: boolean;
}) {
  // Locked but not greyed out: the loading state keeps its full colour. The
  // primary buttons take the Figma loading fill (neutral/600).
  const classes = buttonClass(variant, className);
  const loadingClasses = classes
    .replace("disabled:opacity-60", "")
    .replace(/\bbg-primary\b(?!-)/, "bg-neutral-600");

  return (
    <button
      type={type}
      className={loading ? loadingClasses : classes}
      disabled={loading || disabled}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "outline",
  className = "",
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, className)}>
      {children}
    </Link>
  );
}
