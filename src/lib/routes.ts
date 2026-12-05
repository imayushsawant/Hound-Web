export const workspacePath = "/workspace";

const workspaceViews = {
  interviews: "Interviews",
  boards: "Job boards",
  settings: "Settings",
} as const;

export function workspaceView(value: string | string[] | undefined) {
  return value === "interviews" || value === "boards" || value === "settings"
    ? value
    : undefined;
}

export function workspaceViewPath(view?: keyof typeof workspaceViews) {
  return view ? `${workspacePath}?view=${view}` : workspacePath;
}

export function workspaceViewPage(view?: keyof typeof workspaceViews) {
  return view ? workspaceViews[view] : "Overview";
}
