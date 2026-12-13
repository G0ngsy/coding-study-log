"use client";
import { createContext, useContext } from "react";
import type { LearningState } from "./learning";
export type LearningStore = {
  state: LearningState;
  ready: boolean;
  error: string;
  busy: boolean;
  cloud: boolean;
  save: (next: LearningState) => Promise<void>;
};
export const LearningContext = createContext<LearningStore | null>(null);
export function useLearning() {
  const value = useContext(LearningContext);
  if (!value) throw new Error("LearningProvider가 필요합니다.");
  return value;
}
