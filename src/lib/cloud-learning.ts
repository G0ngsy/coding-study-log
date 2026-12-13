import { getSupabase } from "./supabase";
import { emptyState, parseState, type LearningState } from "./learning";
export async function loadCloudState(userId: string) {
  const { data, error } = await getSupabase()
    .from("learning_states")
    .select("document")
    .eq("user_id", userId)
    .maybeSingle();
  if (error)
    throw new Error(
      "학습 기록을 불러오지 못했습니다. 네트워크와 Supabase 테이블 설정을 확인해주세요.",
    );
  return data ? parseState(JSON.stringify(data.document)) : emptyState;
}
export async function saveCloudState(next: LearningState) {
  parseState(JSON.stringify(next));
  const { data, error } = await getSupabase().rpc("save_learning_state", {
    expected_revision: next.revision,
    next_document: next,
  });
  if (error) {
    if (error.code === "40001")
      throw new Error(
        "다른 기기에서 기록이 변경됐습니다. 입력 내용을 복사하고 최신 기록을 불러온 뒤 다시 저장해주세요.",
      );
    throw new Error(
      "서버에 저장하지 못했습니다. 입력은 유지됩니다. 연결 상태와 로그인 상태를 확인한 뒤 다시 시도해주세요.",
    );
  }
  return parseState(JSON.stringify(data));
}
