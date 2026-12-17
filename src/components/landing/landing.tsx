"use client";
import { HoundMark } from "@/components/hound-mark";
import { LandingNav } from "./landing-nav";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import {
  BriefcaseBusiness,
  CalendarDays,
  Check,
  FileText,
  CardsThree,
  ListChecks,
} from "../hound-icons";
import { createShowcaseStore } from "@/lib/showcase";
import { formatDate } from "@/lib/domain";
import { workspacePath } from "@/lib/routes";
import type { WorkspaceTheme } from "@/lib/workspace-theme";
import "./landing.css";
import dynamic from "next/dynamic";
const ApplicationScene = dynamic(
  () => import("./application-scene").then((m) => m.ApplicationScene),
  { ssr: false, loading: ScenePreview },
);
const InteractiveWorkspace = dynamic(
  () => import("@/components/workspace").then((m) => m.Workspace),
  {
    ssr: false,
    loading: () => (
      <div className="landing-demo-placeholder" role="status">
        Loading demo…
      </div>
    ),
  },
);
import "./revamp.css";
import "./landing-nav.css";

const themeStorageKey = "hound-landing-theme";

function ScenePreview() {
  return (
    <div className="hero-scene-preview" aria-hidden="true">
      <div className="hero-preview-stage">
        <div className="hero-preview-frame">
          <div className="hero-preview-toolbar">Applications</div>
          <div className="hero-preview-content">
            <div className="hero-preview-heading">
              <div>
                <small>YOUR PIPELINE</small>
                <strong>Good things in progress.</strong>
              </div>
              <span>＋ Add application</span>
            </div>
            <div className="hero-preview-list">
              <div>
                <strong>Linear</strong>
                <small>Product Designer</small>
              </div>
              <div>
                <strong>Notion</strong>
                <small>Product Designer</small>
              </div>
              <div>
                <strong>Stripe</strong>
                <small>Frontend Engineer</small>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="hero-preview-caption">From possibility to pipeline.</div>
    </div>
  );
}

function HeroScene({ theme }: { theme: WorkspaceTheme }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const fonts = ["switzer", "gambetta"].map((family) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `https://api.fontshare.com/v2/css?f[]=${family}@1&display=swap`;
      return link;
    });
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        document.head.append(...fonts);
        setReady(true);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      fonts.forEach((link) => link.remove());
    };
  }, []);

  return ready ? <ApplicationScene theme={theme} /> : <ScenePreview />;
}

function WorkspaceDemo({
  className,
  ...workspaceProps
}: ComponentProps<typeof InteractiveWorkspace> & { className: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setShouldLoad(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setShouldLoad(true);
      observer.disconnect();
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={container} className={className} data-nosnippet="">
      {shouldLoad ? (
        <InteractiveWorkspace {...workspaceProps} />
      ) : (
        <div className="landing-demo-placeholder" aria-hidden="true" />
      )}
    </div>
  );
}

export function Landing() {
  const [theme, setTheme] = useState<WorkspaceTheme>("light");
  const [store, setStore] = useState(createShowcaseStore);

  useEffect(() => {
    try {
      if (localStorage.getItem(themeStorageKey) === "dark") setTheme("dark");
    } catch {
      // The switch still works when storage is unavailable.
    }
  }, []);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    try {
      localStorage.setItem(themeStorageKey, next);
    } catch {
      // The selection still applies for this visit.
    }
  }

  const nextRound = store.applications
    .filter((application) => !application.deletedAt)
    .flatMap((a) =>
      a.rounds
        .filter((r) => r.status === "Upcoming")
        .map((r) => ({ ...r, company: a.company, applicationId: a.id })),
    )
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  return (
    <div className="landing" data-theme={theme}>
      <a className="landing-skip" href="#main-content">
        Skip to content
      </a>
      <LandingNav darkTheme={theme === "dark"} onThemeToggle={toggleTheme} />
      <main id="main-content" className="landing-main">
        <p className="landing-intro-line">
          <span>Meet Hound</span>
          <span>Job application tracker</span>
        </p>
        <section className="landing-hero landing-container">
          <div className="hero-copy">
            <h1>
              Track your job search.
              <br />
              <span>All in one place.</span>
            </h1>
            <p>
              Save roles, track applications, prepare for interviews, and keep
              up with follow-ups in one workspace.
            </p>
            <div className="hero-actions">
              <a className="landing-button light" href="/sign-up">
                Create a workspace
              </a>
              <a className="landing-text-link" href="#product">
                Try the interactive demo
              </a>
            </div>
          </div>
          <div className="hero-story" data-nosnippet="">
            <HeroScene theme={theme} />
          </div>
        </section>
        <section
          id="product"
          className="landing-product-section landing-container"
          aria-label="Interactive Hound dashboard"
        >
          <div className="section-intro">
            <h2>
              See what needs
              <br />
              <span>your attention.</span>
            </h2>
            <p>
              See upcoming interviews, due follow-ups, and job board check-ins.
              Try adding an application to the sample workspace below.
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
            <WorkspaceDemo
              className="dashboard-preview"
              preview
              previewTheme={theme}
              previewSidebar
              controlledStore={store}
              onStoreChange={setStore}
              previewAccount={
                <div className="profile">
                  <span className="profile-avatar">AM</span>
                  <div className="profile-copy">
                    <strong>Alex Morgan</strong>
                    <span>Personal account</span>
                  </div>
                </div>
              }
            />
            <div className="product-footnote">
              <span>
                <CardsThree size={14} /> One workspace. Every possibility.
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
              <h3>Track application status</h3>
              <p>
                From a role you’ve saved to an offer you’re considering. See
                exactly where things stand.
              </p>
            </article>
            <article>
              <CalendarDays size={22} />
              <h3>Plan interview rounds</h3>
              <p>
                Interview dates, preparation, and notes, right alongside the
                application they belong to.
              </p>
            </article>
            <article>
              <ListChecks size={22} />
              <h3>Keep up with follow-ups</h3>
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
              Organize your
              <br />
              <span>job applications.</span>
            </h2>
            <p>
              Search by role or company, filter by stage, and keep track of
              saved roles, active applications, and offers. Changes you make in
              the demo update both views.
            </p>
          </div>
          <WorkspaceDemo
            className="applications-preview"
            preview
            previewTheme={theme}
            initialPage="Applications"
            controlledStore={store}
            onStoreChange={setStore}
          />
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
              Prepare for
              <br />
              <span>every interview.</span>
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
            <div className="interview-surface" data-nosnippet="">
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
        <section
          className="landing-questions landing-container"
          id="questions"
          aria-labelledby="questions-heading"
        >
          <h2 id="questions-heading">Questions about Hound</h2>
          <dl>
            <div>
              <dt>Do I need an account to try Hound?</dt>
              <dd>
                You can use the <a href="#product">interactive demo</a> without
                signing in. It uses sample data and resets when you reload.
                Create an account to save your own applications.
              </dd>
            </div>
            <div>
              <dt>Can I keep the résumé I sent for each job?</dt>
              <dd>
                You can attach one PDF, DOC, or DOCX résumé up to 10 MB per
                application. PDFs can be previewed in the workspace.
              </dd>
            </div>
            <div>
              <dt>Can I export my job applications?</dt>
              <dd>
                Export application records, companies, and interview rounds as
                JSON from Settings. Résumé files can be downloaded separately.
              </dd>
            </div>
          </dl>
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
          <a href="#questions">Questions</a>
          <a href={workspacePath}>Open workspace</a>
          <a href="/sign-in">Log in</a>
        </div>
      </footer>
    </div>
  );
}
