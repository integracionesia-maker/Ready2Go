import { createContext, useContext, useEffect, useState } from "react";
import { flushSync } from "react-dom";

const ThemeContext = createContext(null);

function initialTheme() {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") return attr;
  }
  return "dark";
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
    // La barra del navegador y de la ventana instalada sigue al fondo del tema.
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#ffffff" : "#09090b");
  }, [theme]);

  // Con fundido donde el navegador lo permite; si no, o con «reducir
  // movimiento», cambia de golpe como siempre.
  const toggleTheme = () => {
    const nuevo = theme === "dark" ? "light" : "dark";
    const aplicar = () => {
      flushSync(() => setTheme(nuevo));
      document.documentElement.setAttribute("data-theme", nuevo);
    };
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || quieto) aplicar();
    else document.startViewTransition(aplicar);
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme debe usarse dentro de <ThemeProvider>.");
  }
  return ctx;
}
