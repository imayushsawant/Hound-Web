// Adapted from Rare UI Bounce Sidebar. Copyright (c) 2026 Swami Malode.
// See rare-ui-license.txt for license and attribution terms.
import { arc } from "motion";
import { motion, useAnimate, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef, type ReactNode } from "react";

const dotSize = 6;

type Destination = {
  label: string;
  icon: ReactNode;
  count?: number;
};

export function RareUiBounceNav({
  destinations,
  active,
  onSelect,
}: {
  destinations: readonly Destination[];
  active: number;
  onSelect: (index: number) => void;
}) {
  const [dot, animate] = useAnimate<HTMLSpanElement>();
  const rows = useRef<(HTMLButtonElement | null)[]>([]);
  const previousY = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();

  useLayoutEffect(() => {
    const row = rows.current[active];
    if (!row || !dot.current || !row.offsetHeight) {
      previousY.current = null;
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    const y =
      Math.round((row.offsetTop + (row.offsetHeight - dotSize) / 2) * dpr) /
      dpr;
    const from = previousY.current;
    previousY.current = y;
    if (from === null || reduceMotion) {
      void animate(dot.current, { x: 0, y }, { duration: 0 });
      return;
    }

    const delta = y - from;
    if (delta === 0) return;
    const path = arc({
      strength: Math.min(0.8, 14 / Math.abs(delta)),
      direction: delta > 0 ? "ccw" : "cw",
    });
    void animate(
      dot.current,
      { x: 0, y },
      { duration: 0.25, ease: "easeOut", path },
    );
  }, [active, animate, dot, reduceMotion]);

  return (
    <nav className="bounce-nav" aria-label="Workspace">
      <div className="nav-label">Workspace</div>
      <div className="bounce-nav-list" data-slot="bounce-sidebar">
        <span
          ref={dot}
          className="bounce-nav-indicator"
          data-visible={active >= 0}
          aria-hidden="true"
        />
        {destinations.map(({ label, icon, count }, index) => (
          <motion.button
            key={label}
            ref={(row) => {
              rows.current[index] = row;
            }}
            type="button"
            data-slot="bounce-sidebar-item"
            data-active={active === index}
            className={`nav-item${active === index ? " selected" : ""}`}
            aria-current={active === index ? "page" : undefined}
            aria-label={label}
            onClick={() => onSelect(index)}
          >
            <span className="sidebar-nav-icon">{icon}</span>
            <span className="sidebar-item-label">{label}</span>
            {count !== undefined && <span className="nav-count">{count}</span>}
            <span className="sidebar-tooltip" aria-hidden="true">
              {label}
            </span>
          </motion.button>
        ))}
      </div>
    </nav>
  );
}
