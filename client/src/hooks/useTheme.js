import { useEffect, useState } from "react";

const KEY = "silentvox_theme";

const readSaved = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

// Dark by default; follows the user's choice once they pick one.
export default function useTheme() {
  const [theme, setTheme] = useState(() => readSaved() || "dark");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* storage unavailable: theme just won't persist */
    }
  }, [theme]);

  return [theme, () => setTheme((t) => (t === "dark" ? "light" : "dark"))];
}
