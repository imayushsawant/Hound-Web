import { demoStore, Store } from "./domain";

/** Ephemeral public product tour. Never hydrate this into an account workspace. */
export function createShowcaseStore(): Store {
  const store = demoStore();
  return {
    ...store,
    demo: false,
    settings: { ...store.settings, name: "Alex" },
  };
}
