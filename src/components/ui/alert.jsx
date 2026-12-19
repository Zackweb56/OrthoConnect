import { cva } from "class-variance-authority";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "cn";

const alertVariants = cva(
  "flex items-start gap-3 rounded-xl border p-4 text-sm",
  {
    variants: {
      variant: {
        info: "border-info/20 bg-info/15 text-info",
        success: "border-success/30 bg-success/15 text-success",
        warning: "border-warning/30 bg-warning/15 text-fg",
        danger: "border-danger/30 bg-danger/15 text-danger",
      },
    },
    defaultVariants: {
      variant: "info",
    },
  },
);

const alertIcons = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
};

const alertIconVariants = {
  info: "bg-info text-primary-fg",
  success: "bg-success text-primary-fg",
  warning: "bg-warning text-primary-fg",
  danger: "bg-danger text-primary-fg",
};

function Alert({
  className,
  variant = "info",
  icon,
  role,
  children,
  ...props
}) {
  const Icon = icon ?? alertIcons[variant];

  return (
    <div
      data-slot="alert"
      data-variant={variant}
      role={
        role ??
        (variant === "warning" || variant === "danger" ? "alert" : "status")
      }
      className={cn(alertVariants({ variant }), className)}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-full",
          alertIconVariants[variant],
        )}
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 pt-1 leading-relaxed">{children}</div>
    </div>
  );
}

export { Alert, alertVariants };
