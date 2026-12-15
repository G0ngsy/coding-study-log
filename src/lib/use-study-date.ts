"use client";
import { useSyncExternalStore } from "react";
import { today } from "./learning";
function subscribe(callback: () => void) {
  const timer = setInterval(callback, 60000);
  window.addEventListener("focus", callback);
  return () => {
    clearInterval(timer);
    window.removeEventListener("focus", callback);
  };
}
export function useStudyDate() {
  return useSyncExternalStore(subscribe, today, () => "");
}
