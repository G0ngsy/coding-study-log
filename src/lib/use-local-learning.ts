"use client";
import { useMemo, useSyncExternalStore } from "react";
import { emptyState, parseState, type LearningState } from "./learning";
const key = "coding-study-log:learning:v1";
const event = "learning-changed";
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(event, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(event, callback);
  };
}
function snapshot() {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "!unavailable";
  }
}
export function useLocalLearning() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const result = useMemo(() => {
    try {
      return { state: parseState(raw), error: "" };
    } catch {
      return {
        state: emptyState,
        error:
          "저장소에 접근할 수 없거나 기록이 손상되었습니다. 기존 데이터를 덮어쓰지 않았습니다. 브라우저 저장 설정을 확인해주세요.",
      };
    }
  }, [raw]);
  function save(next: LearningState) {
    if (raw === null || result.error)
      throw new Error("저장소가 준비되지 않았습니다.");
    if (snapshot() !== raw || next.revision !== result.state.revision)
      throw new Error(
        "다른 탭에서 기록이 변경됐습니다. 최신 내용을 확인한 뒤 다시 시도해주세요.",
      );
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ ...next, revision: next.revision + 1 }),
      );
    } catch {
      throw new Error(
        "저장 공간이 부족하거나 브라우저가 저장을 차단했습니다. 입력 내용을 복사해 보관해주세요.",
      );
    }
    window.dispatchEvent(new Event(event));
  }
  return { ...result, ready: raw !== null, save };
}
