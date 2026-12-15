"use client";

import { useEffect } from "react";

/** Starts public/sw.js, which shows a friendly page when there is no internet. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => { /* the app works without it */ });
    }
  }, []);
  return null;
}
