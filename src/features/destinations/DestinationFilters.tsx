"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { budgets, regions, type RegionFilter } from "./data/filters";

type DestinationFiltersProps = {
  region: RegionFilter;
  budgetIndex: number;
  // Number of escapes matching the filters
  count: number;
  // How many escapes each budget option would show with the current region, in the same order as `budgets`
  budgetCounts: number[];
  onRegionChange: (region: RegionFilter) => void;
  onBudgetChange: (index: number) => void;
};

const budgetLabel = (index: number) => (index === 0 ? "Any" : budgets[index].label);

// The budget picker: a select-style menu in the site's own style (the browser's native menu can't be themed).
// Keyboard: arrows move, Enter or Space picks, Escape closes. It opens from its own corner and closes on an outside press.
function BudgetMenu({ value, counts, onChange }: { value: number; counts: number[]; onChange: (index: number) => void }) {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(value);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  // Close when the press lands outside the menu
  useEffect(() => {
    if (!open) return;
    const onPress = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPress);
    return () => document.removeEventListener("pointerdown", onPress);
  }, [open]);

  const openMenu = () => {
    setHighlighted(value);
    setOpen(true);
  };
  const choose = (index: number) => {
    onChange(index);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) openMenu();
      else setHighlighted((current) => (current + (event.key === "ArrowDown" ? 1 : budgets.length - 1)) % budgets.length);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) choose(highlighted);
      else openMenu();
    } else if (event.key === "Home" && open) {
      event.preventDefault();
      setHighlighted(0);
    } else if (event.key === "End" && open) {
      event.preventDefault();
      setHighlighted(budgets.length - 1);
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        role="combobox"
        aria-label="Budget"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${highlighted}` : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
        className={cn(
          "flex cursor-pointer items-center gap-2 rounded-full border py-1.5 pr-2.5 pl-3.5 text-[11px] font-semibold tracking-[1.4px] uppercase outline-none transition-[background-color,border-color,transform] duration-150 hover:bg-cream/6 focus-visible:ring-2 focus-visible:ring-cream/60 active:scale-[0.97]",
          open ? "border-gold/60 bg-cream/6" : "border-cream/14",
        )}
      >
        <span className="text-muted">Budget</span>
        <span className="text-cream">{budgetLabel(value)}</span>
        <ChevronDown size={14} aria-hidden="true" className={cn("text-sand transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]", open && "rotate-180")} />
      </button>

      {open && (
        // Solid, so nothing behind it shows through; it grows from the trigger's corner
        <div className="animate-menu-in absolute top-[calc(100%+8px)] right-0 z-30 w-56 origin-top-right rounded-[14px] border border-cream/12 bg-charcoal p-1.5 shadow-[0_18px_44px_rgb(0_0_0/0.6)]">
          <p aria-hidden="true" className="px-3 pt-2 pb-1.5 text-[10px] tracking-[1.8px] text-muted uppercase">
            Starting price
          </p>
          <ul id={listId} role="listbox" aria-label="Starting price">
            {budgets.map((budget, index) => (
              <li
                key={budget.label}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === value}
                // Pressing, not clicking, so the choice registers before the outside-press handler could close the menu
                onPointerDown={(event) => {
                  event.preventDefault();
                  choose(index);
                }}
                onPointerEnter={() => setHighlighted(index)}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-[9px] px-3 py-2.5 text-[13px] transition-colors duration-100",
                  index === highlighted ? "bg-cream/8" : "",
                  index === value ? "text-cream" : "text-sand",
                )}
              >
                <span className="flex size-4 shrink-0 items-center justify-center">{index === value && <Check size={14} aria-hidden="true" className="text-gold" />}</span>
                <span className="flex-1">{index === 0 ? "Any budget" : budget.label}</span>
                <span className={cn("text-[12px] tabular-nums", counts[index] === 0 ? "text-faint" : "text-muted")}>{counts[index]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// Regions as quiet text tabs (the active one gets a gold underline), then the result count and the budget picker on one line
export default function DestinationFilters({ region, budgetIndex, count, budgetCounts, onRegionChange, onBudgetChange }: DestinationFiltersProps) {
  return (
    <div className="mt-5 max-lg:mt-0">
      <div
        role="group"
        aria-label="Region"
        className="-mx-6 flex gap-5 overflow-x-auto px-6 [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,black_24px,black_calc(100%-32px),transparent)] max-lg:-mx-3 max-lg:px-3"
      >
        {regions.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={r === region}
            onClick={() => onRegionChange(r)}
            className={cn(
              "shrink-0 cursor-pointer border-b-2 py-2 text-[11px] font-semibold tracking-[1.8px] uppercase transition-[color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
              r === region ? "border-gold text-cream" : "border-transparent text-muted hover:text-cream",
            )}
          >
            {r}
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p aria-live="polite" className="text-[13px] text-muted tabular-nums">
          {count} {count === 1 ? "escape" : "escapes"}
        </p>
        <BudgetMenu value={budgetIndex} counts={budgetCounts} onChange={onBudgetChange} />
      </div>
    </div>
  );
}
