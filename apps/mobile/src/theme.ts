import { createContext, useContext } from "react";

// Colors from the signed-in web workspace and its dark theme.
const light = {
  dark: false,
  canvas: "#F3F6FB",
  surface: "#FFFFFF",
  raised: "#F0F4FC",
  border: "#DCE4F1",
  divider: "#EDF0F5",
  text: "#17243A",
  muted: "#52617A",
  accent: "#284DC8",
  accentInk: "#2448AF",
  accentSoft: "#EAF0FF",
  positive: "#186244",
  positiveSoft: "#DDF8E9",
  negative: "#8A2D46",
  negativeSoft: "#FCE7EB",
};

const dark: typeof light = {
  dark: true,
  canvas: "#101010",
  surface: "#181818",
  raised: "#222222",
  border: "#363636",
  divider: "#2B2B2B",
  text: "#EDEDED",
  muted: "#ADADAD",
  accent: "#284DC8",
  accentInk: "#A4BAFF",
  accentSoft: "#212E50",
  positive: "#A8DFBE",
  positiveSoft: "#133328",
  negative: "#FFBECA",
  negativeSoft: "#3B2029",
};

export const palettes = { light, dark };
export const Theme = createContext(light);
export const useTheme = () => useContext(Theme);

export const font = {
  body: "DM Sans",
  medium: "DM Sans Medium",
  semibold: "DM Sans Semibold",
  heading: "Manrope Bold",
  display: "Manrope ExtraBold",
};
