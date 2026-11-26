import { demoStore, Store } from "./domain";

/** Ephemeral public product tour. Never hydrate this into an account workspace. */
export function createShowcaseStore(): Store {
  const store = demoStore();
  store.applications = store.applications.map((a) => ({
    ...a,
    rounds: a.rounds.map((r) => ({
      ...r,
      prep: "Review the team’s recent work.\nPrepare a project you’re proud of.\nThink about what you want to ask.",
    })),
  }));
  return {
    ...store,
    demo: false,
    settings: { ...store.settings, name: "Alex" },
  };
}
