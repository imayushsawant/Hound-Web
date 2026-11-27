"use client";

import { useEffect, useState } from "react";
import { HoundMark } from "@/components/hound-mark";

export function LandingNav() {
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
        <div className="landing-nav-actions" role="group" aria-label="Account">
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
