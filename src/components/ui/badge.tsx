import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "default"
  | "confirmed"
  | "unclear"
  | "missing"
  | "high"
  | "medium"
  | "low";

const variantClasses: Record<BadgeVariant, string> = {
  default: "border-border bg-muted text-foreground",
  confirmed: "border-confirmed/40 bg-confirmed-bg text-confirmed",
  unclear: "border-unclear/40 bg-unclear-bg text-unclear",
  missing: "border-dashed border-missing/50 bg-missing-bg text-missing",
  high: "border-danger/40 bg-danger-bg text-danger",
  medium: "border-unclear/40 bg-unclear-bg text-unclear",
  low: "border-border bg-muted text-muted-foreground",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        variantClasses[variant],
        className
      )}
      {...props}
    />
  );
}
