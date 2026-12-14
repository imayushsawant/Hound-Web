import type { Store } from "./domain";

export type WorkspaceSnapshot = {
  store: Store;
  revision: number;
};

export const workspaceOnboardingRequired = "onboarding_required";
