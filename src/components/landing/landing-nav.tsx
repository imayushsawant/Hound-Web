"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "../hound-icons";
import { HoundMark } from "@/components/hound-mark";

export function LandingNav({
  darkTheme,
  onThemeToggle,
}: {
  darkTheme: boolean;
  onThemeToggle: () => void;
}) {
  const [floating, setFloating] = useState(false);

  useEffect(() => {
    const update = () => setFloating(window.scrollY > 48);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header className="landing-nav floating-nav" data-floating={floating}>
      <div className="landing-nav-inner">
        <a className="landing-wordmark" href="/" aria-label="Hound home">
          <HoundMark />
          hound.
        </a>
        <div
          className="landing-nav-actions"
          role="group"
          aria-label="Appearance and account"
        >
          <button
            type="button"
            className="landing-theme-toggle"
            aria-label="Dark mode"
            aria-pressed={darkTheme}
            title={darkTheme ? "Switch to light mode" : "Switch to dark mode"}
            onClick={onThemeToggle}
          >
            {darkTheme ? (
              <Moon size={18} aria-hidden="true" />
            ) : (
              <Sun size={18} aria-hidden="true" />
            )}
          </button>
          <a className="landing-login" href="/sign-in">
            Log in
          </a>
          <a className="landing-nav-signup" href="/sign-up">
            Get started
          </a>
        </div>
      </div>
    </header>
  );
}
