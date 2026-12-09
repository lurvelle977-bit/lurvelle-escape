"use client";

import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type DestinationSheetProps = {
  // Open to full height, or resting at `collapsedPx`
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  // Dragging down past the collapsed position closes whatever the sheet is showing (set only when that makes sense)
  onDismiss?: () => void;
  // Visible height when collapsed, and when fully open, in pixels
  collapsedPx: number;
  fullPx: number;
  // False until the stage has been measured, so the first layout doesn't animate
  ready: boolean;
  // Lets the content scroll vertically
  scrollable: boolean;
  // Changing this remounts the content, which resets its scroll position
  contentKey: string;
  children: ReactNode;
};

// Height of the grab handle strip
const HANDLE = 32;
// A touch shorter than this, with almost no movement, is a tap
const TAP_MS = 400;
const TAP_PX = 6;

// Bottom sheet for small screens. The handle is dragged 1:1 with the finger, releases by position and flick speed, and can be caught mid-flight.
// On desktop every sheet style is switched off, so this is just the scrolling column inside the side panel.
export default function DestinationSheet({ expanded, onExpandedChange, onDismiss, collapsedPx, fullPx, ready, scrollable, contentKey, children }: DestinationSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startY: number; startTime: number; baseY: number } | null>(null);

  // How far the sheet is pushed down: 0 when open, the hidden part of the sheet when collapsed
  const collapsedY = Math.max(fullPx - collapsedPx, 0);
  const restingY = expanded ? 0 : collapsedY;
  const visible = (expanded ? fullPx : collapsedPx) - HANDLE;

  const setVars = (y: number, contentHeight: number) => {
    sheetRef.current?.style.setProperty("--sheet-y", `${y}px`);
    sheetRef.current?.style.setProperty("--visible", `${contentHeight}px`);
  };

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    // One finger at a time: a second touch must not hijack the drag
    if (dragRef.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The pointer already ended; the drag still works from the events the handle receives
    }
    dragRef.current = { pointerId: event.pointerId, startY: event.clientY, startTime: performance.now(), baseY: restingY };
    // Stop any running animation so the sheet can be caught mid-flight, and show the full content while dragging
    if (sheetRef.current) {
      // Tailwind moves the sheet with the `translate` property ("0px 304px"), so read the live vertical offset from there
      const translate = getComputedStyle(sheetRef.current).translate;
      dragRef.current.baseY = translate && translate !== "none" ? parseFloat(translate.split(" ")[1] ?? "0") || 0 : 0;
      sheetRef.current.style.transition = "none";
    }
    setVars(dragRef.current.baseY, fullPx - HANDLE);
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    let y = drag.baseY + (event.clientY - drag.startY);
    // Friction instead of a wall: past either end the sheet moves a quarter as far as the finger
    if (y < 0) y *= 0.25;
    const lowest = collapsedY + 140;
    if (y > lowest) y = lowest + (y - lowest) * 0.25;
    sheetRef.current?.style.setProperty("--sheet-y", `${y}px`);
  };

  const finishDrag = (event: PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (sheetRef.current) sheetRef.current.style.transition = "";

    const distance = event.clientY - drag.startY;
    const elapsed = Math.max(performance.now() - drag.startTime, 1);
    const tap = !cancelled && Math.abs(distance) < TAP_PX && elapsed < TAP_MS;
    // Where the sheet would end up if it kept its speed for a moment
    const projected = drag.baseY + distance + (distance / elapsed) * 180;

    let next: "expanded" | "collapsed" | "dismiss";
    if (cancelled) next = expanded ? "expanded" : "collapsed";
    else if (tap) next = expanded ? "collapsed" : "expanded";
    else if (onDismiss && !expanded && projected > collapsedY + 90) next = "dismiss";
    else next = projected < collapsedY / 2 ? "expanded" : "collapsed";

    // Settle on the target now; React writes the same values if the state changes
    const open = next === "expanded";
    setVars(open ? 0 : collapsedY, (open ? fullPx : collapsedPx) - HANDLE);
    if (next === "dismiss") onDismiss?.();
    else onExpandedChange(open);
  };

  // Keyboard and screen readers get a plain toggle (pointer taps are handled on release above)
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onExpandedChange(!expanded);
    }
  };

  return (
    <div
      ref={sheetRef}
      style={{ "--sheet-y": `${restingY}px`, "--sheet-h": `${fullPx}px`, "--visible": `${visible}px` } as CSSProperties}
      className={cn(
        "absolute inset-x-0 bottom-0 z-20 flex h-(--sheet-h) translate-y-(--sheet-y) flex-col rounded-t-[22px] border-t border-cream/12 bg-ink/85 shadow-[0_-20px_50px_rgb(0_0_0/0.45)] backdrop-blur-2xl",
        "lg:static lg:z-auto lg:h-auto lg:min-h-0 lg:flex-1 lg:translate-y-0 lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none lg:backdrop-blur-none",
        // Drawer curve; only transform animates
        ready && "max-lg:transition-transform max-lg:duration-300 max-lg:ease-[cubic-bezier(0.32,0.72,0,1)]",
      )}
    >
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={expanded ? "Collapse destinations" : "Expand destinations"}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => finishDrag(event, false)}
        onPointerCancel={(event) => finishDrag(event, true)}
        onKeyDown={onKeyDown}
        style={{ height: HANDLE, touchAction: "none" }}
        className="flex w-full shrink-0 cursor-grab items-center justify-center outline-none focus-visible:bg-cream/5 active:cursor-grabbing lg:hidden"
      >
        <span aria-hidden="true" className="h-1 w-10 rounded-full bg-cream/30" />
      </button>

      <div
        key={contentKey}
        className={cn(
          "overscroll-contain max-lg:h-(--visible) max-lg:flex-none lg:min-h-0 lg:flex-1 lg:overflow-y-auto",
          scrollable ? "max-lg:overflow-y-auto" : "max-lg:overflow-hidden",
        )}
      >
        {children}
      </div>
    </div>
  );
}
