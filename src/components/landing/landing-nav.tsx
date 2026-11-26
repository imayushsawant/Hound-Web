"use client";

import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { HoundMark } from "@/components/hound-mark";

const links = [
  { href: "#product", label: "Product" },
  { href: "#applications", label: "Applications" },
  { href: "#interviews", label: "Interviews" },
  { href: "#details", label: "How it works" },
];

export function LandingNav() {
  const [floating, setFloating] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const update = () => setFloating(window.scrollY > 48);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header
      className="landing-nav floating-nav"
      data-floating={floating}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setMenu(false);
          event.currentTarget
            .querySelector<HTMLButtonElement>(".landing-menu")
            ?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setMenu(false);
      }}
    >
      <div className="landing-nav-inner">
        <a className="landing-wordmark" href="/" aria-label="Hound home">
          <HoundMark />
          hound.
        </a>
        <nav
          id="landing-navigation"
          aria-label="Main navigation"
          className={menu ? "is-open" : ""}
        >
          {links.map(({ href, label }) => (
            <a key={href} href={href} onClick={() => setMenu(false)}>
              {label}
            </a>
          ))}
        </nav>
        <div className="landing-nav-actions">
          <a className="landing-login" href="/sign-in">
            Log in
          </a>
          <a className="landing-button light compact" href="/sign-up">
            Get started
          </a>
          <button
            type="button"
            className="landing-menu"
            onClick={() => setMenu((open) => !open)}
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
            aria-controls="landing-navigation"
          >
            {menu ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}
