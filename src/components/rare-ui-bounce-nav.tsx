// Adapted from Rare UI Bounce Sidebar. Copyright (c) 2026 Swami Malode.
// See rare-ui-license.txt for license and attribution terms.
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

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
  const dot = useRef<HTMLSpanElement>(null);
  const previous = useRef(active);

  useEffect(() => {
    const from = previous.current;
    previous.current = active;
    if (
      from < 0 ||
      active < 0 ||
      from === active ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;

    // The indicator leaves its gutter briefly as it moves between rows.
    const arc = dot.current?.animate(
      [
        { translate: "0" },
        { translate: "6px", offset: 0.42 },
        { translate: "0" },
      ],
      { duration: 240, easing: "ease-out" },
    );
    return () => arc?.cancel();
  }, [active]);

  return (
    <nav className="bounce-nav" aria-label="Workspace">
      <div className="nav-label">Workspace</div>
      <div className="bounce-nav-list" data-slot="bounce-sidebar">
        <span
          ref={dot}
          className="bounce-nav-indicator"
          data-visible={active >= 0}
          style={{ "--active-row": Math.max(0, active) } as CSSProperties}
          aria-hidden="true"
        />
        {destinations.map(({ label, icon, count }, index) => (
          <button
            key={label}
            type="button"
            className={`nav-item${active === index ? " selected" : ""}`}
            aria-current={active === index ? "page" : undefined}
            aria-label={label}
            onClick={() => onSelect(index)}
          >
            {icon}
            <span className="sidebar-item-label">{label}</span>
            {count !== undefined && <span className="nav-count">{count}</span>}
            <span className="sidebar-tooltip" aria-hidden="true">
              {label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}
