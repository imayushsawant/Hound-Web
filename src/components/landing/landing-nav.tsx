"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { HoundMark } from "@/components/hound-mark";

export function LandingNav({
  lightTheme,
  onThemeToggle,
}: {
  lightTheme: boolean;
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
            aria-label="Light mode"
            aria-pressed={lightTheme}
            title={lightTheme ? "Switch to dark mode" : "Switch to light mode"}
            onClick={onThemeToggle}
          >
            {lightTheme ? (
              <Sun size={18} aria-hidden="true" />
            ) : (
              <Moon size={18} aria-hidden="true" />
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
