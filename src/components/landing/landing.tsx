"use client";
import { HoundMark } from "@/components/hound-mark";

import { useState } from "react";
import {
  BriefcaseBusiness,
  CalendarDays,
  Check,
  FileText,
  Layers3,
  ListChecks,
  Menu,
  X,
} from "lucide-react";
import { Workspace } from "@/components/workspace";
import { createShowcaseStore } from "@/lib/showcase";
import { formatDate } from "@/lib/domain";
import "./landing.css";
import dynamic from "next/dynamic";
const ApplicationScene = dynamic(
  () => import("./application-scene").then((m) => m.ApplicationScene),
  { ssr: false, loading: () => <div className="hero-scene-placeholder" /> },
);
import "./revamp.css";

export function Landing() {
  const [store, setStore] = useState(createShowcaseStore);
  const [menu, setMenu] = useState(false);
  const nextRound = store.applications
    .flatMap((a) =>
      a.rounds
        .filter((r) => r.status === "Upcoming")
        .map((r) => ({ ...r, company: a.company, applicationId: a.id })),
    )
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  return (
    <div className="landing">
      <a className="landing-skip" href="#main-content">
        Skip to content
      </a>
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <a className="landing-wordmark" href="/" aria-label="Hound home">
            <HoundMark />
            hound.
          </a>
          <nav aria-label="Main navigation" className={menu ? "is-open" : ""}>
            <a href="#product" onClick={() => setMenu(false)}>
              Product
            </a>
            <a href="#applications" onClick={() => setMenu(false)}>
              Applications
            </a>
            <a href="#interviews" onClick={() => setMenu(false)}>
              Interviews
            </a>
            <a href="#details" onClick={() => setMenu(false)}>
              How it works
            </a>
          </nav>
          <div className="landing-nav-actions">
            <a className="landing-login" href="/sign-in">
              Log in
            </a>
            <a className="landing-button light compact" href="/sign-up">
              Get started
            </a>
            <button
              className="landing-menu"
              onClick={() => setMenu(!menu)}
              aria-label={menu ? "Close menu" : "Open menu"}
              aria-expanded={menu}
            >
              {menu ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>
      <main id="main-content" className="landing-main">
        <section className="landing-hero landing-container">
          <div className="hero-copy">
            <div className="hero-kicker">
              <span>Meet Hound</span>
              <span>A clearer way forward</span>
            </div>
            <h1>
              Your next chapter.
              <br />
              <span>All in one place.</span>
            </h1>
            <p>
              A little structure for a big next step. Bring your applications,
              interviews, and follow-ups into one thoughtful workspace.
            </p>
            <div className="hero-actions">
              <a className="landing-button light" href="/sign-up">
                Start your next chapter
              </a>
              <a className="landing-text-link" href="#product">
                Explore Hound
              </a>
            </div>
            <div className="hero-promise">
              <Check size={14} /> Your search. Your pace.
            </div>
          </div>
          <div className="hero-story">
            <ApplicationScene />
          </div>
        </section>
        <section
          id="product"
          className="landing-product-section landing-container"
          aria-label="Interactive Hound dashboard"
        >
          <div className="section-intro">
            <h2>
              A calmer view of
              <br />
              <span>everything in motion.</span>
            </h2>
            <p>
              A place for the details, and a clear view of what comes next. This
              is Hound. Add an application and make it yours.
            </p>
          </div>
          <div className="landing-product">
            <div className="product-chrome">
              <div>
                <span className="product-indicator" />
                Your search, at a glance
              </div>
              <span>Click around. Make yourself at home.</span>
            </div>
            <div className="dashboard-preview">
              <Workspace
                preview
                controlledStore={store}
                onStoreChange={setStore}
                account={
                  <div className="tour-profile">
                    <span>AM</span>
                    <div>
                      Alex Morgan<small>Personal account</small>
                    </div>
                  </div>
                }
              />
            </div>
            <div className="product-footnote">
              <span>
                <Layers3 size={14} /> One workspace. Every possibility.
              </span>
              <a href="#applications">Explore your applications</a>
            </div>
          </div>
        </section>
        <section className="landing-principles landing-container" id="details">
          <div className="section-intro">
            <h2>
              Less keeping track.
              <br />
              <span>More moving forward.</span>
            </h2>
            <p>
              Job searching is enough work already. Hound brings the details
              together, so you can give your attention to what comes next.
            </p>
          </div>
          <div className="principle-grid">
            <article>
              <BriefcaseBusiness size={22} />
              <h3>A home for every opportunity.</h3>
              <p>
                From a role you’ve saved to an offer you’re considering. See
                exactly where things stand.
              </p>
            </article>
            <article>
              <CalendarDays size={22} />
              <h3>Prepared for the conversation.</h3>
              <p>
                Interview dates, preparation, and notes, right alongside the
                application they belong to.
              </p>
            </article>
            <article>
              <ListChecks size={22} />
              <h3>A clear next step.</h3>
              <p>
                Know who to follow up with and which round is coming up. Let the
                small details take care of themselves.
              </p>
            </article>
          </div>
        </section>
        <section
          className="landing-applications landing-container"
          id="applications"
        >
          <div className="feature-eyebrow">
            <BriefcaseBusiness size={16} /> Applications
          </div>
          <div className="section-intro">
            <h2>
              Every application.
              <br />
              <span>One clear picture.</span>
            </h2>
            <p>
              Different roles. Different companies. One place to see the whole
              story. Add an application above or here and watch both views
              update.
            </p>
          </div>
          <div className="applications-preview">
            <Workspace
              preview
              initialPage="Applications"
              controlledStore={store}
              onStoreChange={setStore}
            />
          </div>
          <div className="application-benefits">
            <span>
              <Check size={15} /> Multiple roles, one company
            </span>
            <span>
              <Check size={15} /> Search and filter your pipeline
            </span>
            <span>
              <Check size={15} /> Every applied date, remembered
            </span>
          </div>
        </section>
        <section
          className="landing-interviews landing-container"
          id="interviews"
        >
          <div className="feature-eyebrow">
            <CalendarDays size={16} /> Interviews & preparation
          </div>
          <div className="section-intro">
            <h2>
              Walk into the room.
              <br />
              <span>With everything you need.</span>
            </h2>
            <p>
              Keep every round in order. Prepare your talking points, capture
              what you learned, and pick up where you left off.
            </p>
          </div>
          <div className="interview-composition">
            <div className="interview-copy">
              <span className="subtle-label">
                A LITTLE PREPARATION GOES A LONG WAY
              </span>
              <h3>
                Give your next conversation
                <br />
                your full attention.
              </h3>
              <p>
                Open an application to add a round, write your prep, and keep
                your interview notes together.
              </p>
              <a className="landing-text-link" href="#product">
                Try it in the workspace
              </a>
            </div>
            <div className="interview-surface">
              <div className="interview-surface-head">
                <span>
                  <CalendarDays size={17} /> Coming up next
                </span>
                <span>Interview timeline</span>
              </div>
              <div className="interview-heading">
                <span className="interview-status">Upcoming</span>
                <h3>{nextRound?.title || "Your next conversation"}</h3>
                <p>
                  {nextRound
                    ? `${nextRound.company} · ${formatDate(nextRound.date)}`
                    : "Add a round to get started"}
                </p>
              </div>
              <div className="prep-document">
                <div>
                  <FileText size={15} />
                  <span>Preparation notes</span>
                </div>
                <strong>Before the conversation</strong>
                <textarea
                  aria-label="Interview preparation notes"
                  value={nextRound?.prep || ""}
                  disabled={!nextRound}
                  placeholder="Add your talking points…"
                  onChange={(e) => {
                    const prep = e.target.value;
                    if (nextRound)
                      setStore((s) => ({
                        ...s,
                        applications: s.applications.map((a) =>
                          a.id === nextRound.applicationId
                            ? {
                                ...a,
                                rounds: a.rounds.map((r) =>
                                  r.id === nextRound.id ? { ...r, prep } : r,
                                ),
                              }
                            : a,
                        ),
                      }));
                  }}
                />
                <div className="document-rule" />
                <span className="document-label">Questions for the team</span>
                <p>What would a great first three months look like?</p>
              </div>
              <div className="interview-surface-footer">
                <Check size={13} /> Everything, with the application.
              </div>
            </div>
          </div>
        </section>
        <section className="landing-final landing-container">
          <HoundMark />
          <h2>
            Your next chapter
            <br />
            deserves a little clarity.
          </h2>
          <a href="/sign-up" className="landing-button light">
            Get started with Hound
          </a>
        </section>
      </main>
      <footer className="landing-footer landing-container">
        <a className="landing-wordmark" href="/">
          hound.
        </a>
        <span>One opportunity at a time.</span>
        <div>
          <a href="#product">Product</a>
          <a href="/app">Open workspace</a>
          <a href="/sign-in">Log in</a>
        </div>
      </footer>
    </div>
  );
}
