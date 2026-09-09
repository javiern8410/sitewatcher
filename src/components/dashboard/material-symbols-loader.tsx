"use client";

import { useEffect } from "react";

const MATERIAL_SYMBOLS_HREF =
  "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap";

export function MaterialSymbolsLoader() {
  useEffect(() => {
    const reveal = () => document.documentElement.classList.add("ms-ready");

    if (document.getElementById("material-symbols-stylesheet")) {
      reveal();
      return;
    }

    const link = document.createElement("link");
    link.id = "material-symbols-stylesheet";
    link.rel = "stylesheet";
    link.href = MATERIAL_SYMBOLS_HREF;
    document.head.appendChild(link);

    if (document.fonts) {
      document.fonts.ready.then(reveal).catch(reveal);
    }
    const timeout = setTimeout(reveal, 3500);
    return () => clearTimeout(timeout);
  }, []);

  return null;
}