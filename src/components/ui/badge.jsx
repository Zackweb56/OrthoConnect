import * as React from "react"
import { cva } from "class-variance-authority";
import { cn } from "cn"
import { Slot } from "radix-ui"
import { Tooltip } from "@/components/ui/tooltip";

const badgeVariants = cva(
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 aria-invalid:border-danger aria-invalid:ring-danger/20 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "border-primary/20 bg-primary/15 text-primary [a]:hover:bg-primary/20",
        primary: "border-primary/20 bg-primary/15 text-primary [a]:hover:bg-primary/20",
        success: "border-success/35 bg-success/25 text-success [a]:hover:bg-success/30",
        danger: "border-danger/35 bg-danger/25 text-danger [a]:hover:bg-danger/30",
        warning: "border-warning/35 bg-warning/25 text-warning [a]:hover:bg-warning/30",
        info: "border-info/35 bg-info/25 text-info [a]:hover:bg-info/30",
        secondary:
          "border-line bg-surface-soft text-fg [a]:hover:bg-surface",
        destructive:
          "border-danger/30 bg-danger/15 text-danger focus-visible:ring-danger/20 [a]:hover:bg-danger/20",
        outline:
          "border-line text-fg [a]:hover:bg-surface-soft [a]:hover:text-muted",
        ghost:
          "hover:bg-surface-soft hover:text-muted",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  title,
  tooltipSide = "top",
  ...props
}) {
  const Comp = asChild ? Slot.Root : "span"

  const badge = (
    <Comp
      data-slot="badge"
      data-variant={variant}
      tabIndex={title ? 0 : undefined}
      className={cn(badgeVariants({ variant }), className)}
      {...props} />
  );
  return title ? <Tooltip content={title} side={tooltipSide}>{badge}</Tooltip> : badge;
}

export { Badge, badgeVariants }
