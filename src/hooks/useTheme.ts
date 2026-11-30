"use client";

import { useEffect, useState } from "react";

export function useTheme() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    try {
      setDark(document.documentElement.classList.contains("dark"));
    } catch {
      // ignore
    }
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("truvo-theme", next ? "dark" : "light");
    } catch {
      // ignore
    }
  }

  function setTheme(mode: "light" | "dark") {
    const isDark = mode === "dark";
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
    try {
      localStorage.setItem("truvo-theme", mode);
    } catch {
      // ignore
    }
  }

  return {
    dark,
    theme: (dark ? "dark" : "light") as "dark" | "light",
    toggleTheme,
    setTheme,
  };
}
