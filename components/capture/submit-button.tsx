"use client";

import { useFormStatus } from "react-dom";

import { Button, type ButtonVariant } from "@/components/ui/button";
import { useReportBusy } from "@/components/ui/long-wait-hint";

// Submit button of a form that posts to a server action (UX-27): at the click
// it shows spinner plus the loading text and locks. Each button sits in its own
// form, so only the button that was pressed shows the loading state.
export function SubmitButton({
  label,
  pendingLabel,
  variant,
  className = "",
}: {
  label: string;
  pendingLabel: string;
  variant: ButtonVariant;
  className?: string;
}) {
  const { pending } = useFormStatus();
  useReportBusy(pending);

  return (
    <Button
      type="submit"
      variant={variant}
      loading={pending}
      className={className}
    >
      {pending ? pendingLabel : label}
    </Button>
  );
}
