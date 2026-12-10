"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

const gap = 8;
const edge = 8;

export function Tooltip({ children, content, side = "top", className = "" }) {
  const anchorRef = useRef(null);
  const tooltipRef = useRef(null);
  const hideTimerRef = useRef(null);
  const tooltipId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const text = String(content ?? "").trim();

  const show = useCallback(() => {
    if (!text) return;
    window.clearTimeout(hideTimerRef.current);
    setIsOpen(true);
  }, [text]);

  const hide = useCallback((delay = 0) => {
    window.clearTimeout(hideTimerRef.current);
    if (delay) {
      hideTimerRef.current = window.setTimeout(() => setIsOpen(false), delay);
    } else {
      setIsOpen(false);
    }
  }, []);

  const updatePosition = useCallback(() => {
    const tooltip = tooltipRef.current;
    const anchor = anchorRef.current;
    if (!anchor || !tooltip) return;

    const anchorRect = anchor.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();
    let resolvedSide = side;
    if (side === "top" && anchorRect.top < tooltipRect.height + gap + edge) resolvedSide = "bottom";
    if (side === "bottom" && window.innerHeight - anchorRect.bottom < tooltipRect.height + gap + edge) resolvedSide = "top";
    if (side === "left" && anchorRect.left < tooltipRect.width + gap + edge) resolvedSide = "right";
    if (side === "right" && window.innerWidth - anchorRect.right < tooltipRect.width + gap + edge) resolvedSide = "left";

    let top;
    let left;
    let transform;
    if (resolvedSide === "top") {
      top = anchorRect.top - gap;
      left = anchorRect.left + anchorRect.width / 2;
      transform = "translate(-50%, -100%)";
    } else if (resolvedSide === "bottom") {
      top = anchorRect.bottom + gap;
      left = anchorRect.left + anchorRect.width / 2;
      transform = "translateX(-50%)";
    } else if (resolvedSide === "left") {
      top = anchorRect.top + anchorRect.height / 2;
      left = anchorRect.left - gap;
      transform = "translate(-100%, -50%)";
    } else {
      top = anchorRect.top + anchorRect.height / 2;
      left = anchorRect.right + gap;
      transform = "translateY(-50%)";
    }

    const minLeft = edge + tooltipRect.width / 2;
    const maxLeft = window.innerWidth - edge - tooltipRect.width / 2;
    if (resolvedSide === "top" || resolvedSide === "bottom") {
      left = Math.max(minLeft, Math.min(maxLeft, left));
    } else {
      left = Math.max(edge, Math.min(window.innerWidth - edge - tooltipRect.width, left));
      top = Math.max(edge + tooltipRect.height / 2, Math.min(window.innerHeight - edge - tooltipRect.height / 2, top));
    }
    setPosition({ top, left, transform });
  }, [side]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const frame = window.requestAnimationFrame(updatePosition);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => () => window.clearTimeout(hideTimerRef.current), []);

  // Always render the same anchor wrapper on the server and first client
  // render. React element validation can differ for server references passed
  // through a Client Component boundary, producing a hydration mismatch.
  const trigger = (
    <span
      ref={anchorRef}
      className={`oc-tooltip-anchor ${className}`.trim()}
      aria-describedby={isOpen ? tooltipId : undefined}
      onPointerEnter={(event) => { if (event.pointerType !== "touch") show(); }}
      onPointerLeave={(event) => { if (event.pointerType !== "touch") hide(); }}
      onFocusCapture={show}
      onBlurCapture={() => hide()}
      onTouchStart={() => { show(); hide(2200); }}
    >
      {children}
    </span>
  );

  return (
    <>
      {trigger}
      {isOpen && text && typeof document !== "undefined" && createPortal(
        <span
          id={tooltipId}
          ref={tooltipRef}
          role="tooltip"
          className="oc-tooltip"
          style={{
            top: position?.top ?? 0,
            left: position?.left ?? 0,
            transform: position?.transform ?? "translate(-50%, -100%)",
            visibility: position ? "visible" : "hidden",
          }}
        >
          {text}
        </span>,
        document.body,
      )}
    </>
  );
}
