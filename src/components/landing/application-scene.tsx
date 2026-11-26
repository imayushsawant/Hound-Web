"use client";

import { useState } from "react";
import {
  BriefcaseBusiness,
  Check,
  FileText,
  Plus,
  RotateCcw,
} from "lucide-react";
import { Stage } from "../kit/stage";
import { Window } from "../kit/window";
import { Row } from "../kit/parts/Row";
import { Button } from "../kit/controls/Button";
import { Badge } from "../kit/controls/Badge";
import { Field } from "../kit/controls/Field";
import { Collapse } from "../kit/motion/Collapse";
import { Count } from "../kit/motion/Count";
import { Popover } from "../kit/motion/Popover";
import type { Act } from "../kit/act";
import "./application-scene.css";

type Scene = {
  form: boolean;
  company: string;
  role: string;
  added: boolean;
  focus: "company" | "role" | null;
};
const initial: Scene = {
  form: false,
  company: "",
  role: "",
  added: false,
  focus: null,
};
const poster: Scene = {
  form: false,
  company: "Vercel",
  role: "Design Engineer",
  added: true,
  focus: null,
};

// Adapted from Stageshow dark-hero: stable window, dependent row motion,
// one new record and a visible payoff. Once-only keeps the result intact.
async function script(a: Act<Scene>) {
  await a.wait(700);
  await a.click("add-application");
  a.mark("form");
  await a.set({ form: true });
  await a.wait(550);
  await a.click("company-field");
  await a.set({ focus: "company" });
  await a.type("company", "Vercel", { interval: 90 });
  await a.wait(200);
  await a.click("role-field");
  await a.set({ focus: "role" });
  await a.type("role", "Design Engineer", { interval: 70 });
  await a.wait(450);
  await a.click("save-application");
  await a.set({ form: false, focus: null });
  await a.wait(350);
  a.mark("added");
  await a.set({ added: true });
  await a.move("rest");
  await a.wait(2200);
}

export function ApplicationScene() {
  const [run, setRun] = useState(0);
  return (
    <div className="application-story">
      <div aria-hidden="true">
        <Stage<Scene>
          key={run}
          width={660}
          height={480}
          compact={{ below: 600, width: 358, height: 340 }}
          theme="dark"
          fidelity="realistic"
          palette="mono"
          initial={initial}
          poster={poster}
          script={script}
          play="once"
          cursor={{
            at: { wide: { x: 584, y: 376 }, compact: { x: 288, y: 335 } },
            style: "arrow",
            ripple: true,
          }}
          className="hound-scene"
          tokens={{
            "--ss-accent": "#7170ff",
            "--ss-accent-text": "#ffffff",
            "--ss-success-soft": "#23252a",
            "--ss-success-text": "#b4b3ff",
            "--ss-font": "'DM Sans', sans-serif",
            "--ss-surface": "#0f1011",
            "--ss-canvas": "#0f1011",
            "--ss-chrome": "#141516",
            "--ss-line": "#37393a",
            "--ss-text-strong": "#f7f8f8",
            "--ss-text": "#d0d6e0",
            "--ss-text-faint": "#d0d6e0",
          }}
        >
          {(s, _rect, layout) => (
            <Window
              title={layout === "compact" ? undefined : "Applications"}
              className="story-window"
              lights="grey"
            >
              <div className="story-body">
                <div className="story-header">
                  <div>
                    <span className="story-overline">YOUR PIPELINE</span>
                    <div className="story-title">
                      {layout === "compact"
                        ? "Applications"
                        : "Good things in progress."}
                    </div>
                  </div>
                  <Button
                    data-target="add-application"
                    icon={<Plus size={14} />}
                    size={layout === "compact" ? "medium" : "large"}
                  >
                    Add application
                  </Button>
                </div>
                <div className="story-total">
                  <BriefcaseBusiness size={16} />
                  <span className="story-counter">
                    <Count
                      value={(layout === "compact" ? 2 : 3) + (s.added ? 1 : 0)}
                    />
                    <span>applications</span>
                  </span>
                  <span className="story-total-note">One clear picture.</span>
                </div>
                <div className="story-list">
                  <Collapse open={s.added} reveal="drop">
                    <Row
                      title="Vercel"
                      subtitle="Design Engineer"
                      pad={12}
                      meta={
                        <Badge tone="success" icon={<Check size={11} />}>
                          Applied
                        </Badge>
                      }
                      className="story-new-row"
                    />
                  </Collapse>
                  <Row
                    title="Linear"
                    subtitle="Product Designer"
                    pad={12}
                    meta={<Badge tone="neutral">Interview</Badge>}
                  />
                  <Row
                    title="Notion"
                    subtitle="Product Designer"
                    pad={12}
                    meta={<Badge tone="neutral">Screening</Badge>}
                  />
                  {layout !== "compact" && (
                    <Row
                      title="Stripe"
                      subtitle="Frontend Engineer"
                      pad={12}
                      meta={<Badge tone="neutral">Applied</Badge>}
                    />
                  )}
                </div>
                {layout !== "compact" && (
                  <div className="story-footer">
                    <FileText size={13} />
                    <span>Every role. Every detail. Right here.</span>
                  </div>
                )}
                <span data-target="rest" className="story-rest" />
              </div>
              <Popover show={s.form} origin="top right" className="story-form">
                <div className="story-form-title">A new possibility</div>
                <Field
                  label="Company"
                  data-typing={s.form && !s.role}
                  value={s.company}
                  placeholder="Company name"
                  focused={s.form && s.focus === "company"}
                  box={{ "data-target": "company-field" }}
                />
                <Field
                  label="Role"
                  data-typing={s.form}
                  value={s.role}
                  placeholder="Your next role"
                  focused={s.form && s.focus === "role"}
                  box={{ "data-target": "role-field" }}
                />
                <div className="story-form-footer">
                  <span>Applied</span>
                  <Button
                    data-target="save-application"
                    variant="primary"
                    size="large"
                    icon={<Plus size={14} />}
                  >
                    Add application
                  </Button>
                </div>
              </Popover>
            </Window>
          )}
        </Stage>
      </div>
      <div className="story-controls">
        <span>From possibility to pipeline.</span>
        <button
          type="button"
          onClick={() => setRun((v) => v + 1)}
          aria-label="Replay application walkthrough"
        >
          <RotateCcw size={13} />
          Replay
        </button>
      </div>
    </div>
  );
}
