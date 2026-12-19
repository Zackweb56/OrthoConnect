import * as React from "react"
import { cva } from "class-variance-authority";
import { cn } from "cn"
import { Slot } from "radix-ui"
import { Tooltip } from "@/components/ui/tooltip";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-3 aria-invalid:ring-danger/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-fg hover:bg-primary-hover",
        success: "bg-success text-primary-fg hover:brightness-95 focus-visible:ring-success/25",
        info: "bg-info text-primary-fg hover:brightness-95 focus-visible:ring-info/25",
        warning: "bg-warning text-primary-fg hover:brightness-95 focus-visible:ring-warning/25",
        outline:
          "border-line bg-surface hover:bg-surface-soft hover:text-fg aria-expanded:bg-surface-soft aria-expanded:text-fg",
        secondary:
          "bg-surface-soft text-fg hover:bg-surface aria-expanded:bg-surface aria-expanded:text-fg",
        ghost:
          "hover:bg-surface-soft hover:text-fg aria-expanded:bg-surface-soft aria-expanded:text-fg",
        destructive:
          "bg-danger text-primary-fg hover:brightness-95 focus-visible:border-danger/40 focus-visible:ring-danger/20",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-10 gap-1.5 px-2.5 has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2",
        xs: "h-6 gap-1 rounded-md px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1 rounded-md px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pe-1.5 has-data-[icon=inline-start]:ps-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-11 gap-1.5 px-2.5 has-data-[icon=inline-end]:pe-2 has-data-[icon=inline-start]:ps-2",
        icon: "size-8",
        "icon-xs":
          "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  title,
  tooltipSide = "top",
  ...props
}) {
  const Comp = asChild ? Slot.Root : "button"
  const tooltipTitle =
    title ?? props["aria-label"] ?? getTextContent(props.children);

  const button = (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      title={props.disabled ? title : undefined}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props} />
  );
  return tooltipTitle ? <Tooltip content={tooltipTitle} side={tooltipSide}>{button}</Tooltip> : button;
}

function getTextContent(children) {
  return React.Children.toArray(children)
    .map((child) => {
      if (typeof child === "string" || typeof child === "number") {
        return String(child);
      }
      return React.isValidElement(child)
        ? getTextContent(child.props.children)
        : "";
    })
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export { Button, buttonVariants }
