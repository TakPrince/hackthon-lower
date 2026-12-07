import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "default"
  | "primary"
  | "ghost"
  | "secondary"
  | "danger";

export type ButtonSize = "default" | "sm" | "lg" | "icon";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
}

export const buttonVariants: Record<ButtonVariant, string> = {
  default:
    "border-border bg-background text-foreground hover:bg-muted active:bg-muted/80",
  primary:
    "border-primary bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80",
  ghost:
    "border-transparent bg-transparent text-foreground hover:bg-muted active:bg-muted/80",
  secondary:
    "border-border bg-secondary text-secondary-foreground hover:bg-secondary/80",
  danger:
    "border-danger bg-danger text-white hover:bg-danger/90 active:bg-danger/80",
};

export const buttonSizes: Record<ButtonSize, string> = {
  default: "h-10 px-4 py-2 text-sm",
  sm: "h-9 px-3 py-1.5 text-sm",
  lg: "h-11 px-6 py-2.5 text-base",
  icon: "h-10 w-10",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "default",
      size = "default",
      asChild = false,
      type,
      ...props
    },
    ref
  ) => {
    const Component = asChild ? Slot : "button";

    return (
      <Component
        ref={ref}
        type={asChild ? type : type ?? "button"}
        className={cn(
          "inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border font-medium transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "disabled:pointer-events-none disabled:opacity-50",
          buttonVariants[variant],
          buttonSizes[size],
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";
