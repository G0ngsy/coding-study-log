"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { LearningContext } from "@/lib/use-learning";
import { useLocalLearning } from "@/lib/use-local-learning";
import { cloudConfigured, getSupabase } from "@/lib/supabase";
import { loadCloudState, saveCloudState } from "@/lib/cloud-learning";
import { emptyState, type LearningState } from "@/lib/learning";

export function LearningProvider({ children }: { children: ReactNode }) {
  return cloudConfigured ? (
    <AuthProvider>{children}</AuthProvider>
  ) : (
    <LocalProvider>{children}</LocalProvider>
  );
}
function LocalProvider({
  children,
  onLogin,
}: {
  children: ReactNode;
  onLogin?: () => void;
}) {
  const local = useLocalLearning();
  return (
    <LearningContext
      value={{
        ...local,
        busy: false,
        cloud: false,
        save: async (next) => local.save(next),
      }}
    >
      <section className="account-bar">
        <span>로그인 없이 이용 중 · 이 브라우저에 저장</span>
        {onLogin && (
          <button className="secondary" onClick={onLogin}>
            계정으로 로그인
          </button>
        )}
      </section>
      <p className="notice">
        자료와 답안은 이 기기의 현재 브라우저에만 저장됩니다. 브라우저 데이터를
        지우면 기록도 삭제되며 다른 기기에는 자동으로 이어지지 않아요.
      </p>
      {children}
    </LearningContext>
  );
}
function AuthProvider({ children }: { children: ReactNode }) {
  const [guest, setGuest] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    void Promise.resolve().then(() => {
      if (!active) return;
      try {
        try {
          setGuest(localStorage.getItem("coding-study-log:guest") === "1");
        } catch {
          /* Local storage errors are shown by the local provider. */
        }
        const client = getSupabase();
        const {
          data: { subscription },
        } = client.auth.onAuthStateChange((_event, next) => {
          if (active) {
            setSession(next);
            if (next) {
              setGuest(false);
              try {
                localStorage.removeItem("coding-study-log:guest");
              } catch {
                /* Auth remains available. */
              }
            }
            setReady(true);
          }
        });
        unsubscribe = () => subscription.unsubscribe();
        client.auth
          .getSession()
          .then(({ data, error }) => {
            if (!active) return;
            if (error)
              setError(
                "로그인 정보를 확인하지 못했습니다. 다시 로그인해주세요.",
              );
            setSession(data.session);
            setReady(true);
          })
          .catch(() => {
            if (active) {
              setError("로그인 정보를 확인하지 못했습니다.");
              setReady(true);
            }
          });
      } catch {
        setError("Supabase 공개 URL과 키 설정을 확인해주세요.");
        setReady(true);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);
  function chooseGuest(value: boolean) {
    setGuest(value);
    try {
      if (value) localStorage.setItem("coding-study-log:guest", "1");
      else localStorage.removeItem("coding-study-log:guest");
    } catch {
      /* The local provider reports blocked storage without overwriting data. */
    }
  }
  if (!ready) return <p role="status">로그인 확인 중…</p>;
  return (
    <>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {session ? (
        <CloudProvider key={session.user.id} session={session}>
          {children}
        </CloudProvider>
      ) : guest ? (
        <LocalProvider onLogin={() => chooseGuest(false)}>
          {children}
        </LocalProvider>
      ) : (
        <AuthForm onGuest={() => chooseGuest(true)} />
      )}
    </>
  );
}
function AuthForm({ onGuest }: { onGuest: () => void }) {
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim(),
      password = String(form.get("password"));
    try {
      const client = getSupabase();
      const { error, data } = signup
        ? await client.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: window.location.origin + "/study" },
          })
        : await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      setMessage(
        signup && !data.session
          ? "가입 확인 메일을 보냈습니다. 메일 인증 후 로그인해주세요."
          : "로그인되었습니다.",
      );
    } catch {
      setMessage(
        signup
          ? "가입하지 못했습니다. 이메일·비밀번호를 확인하거나 잠시 후 다시 시도해주세요."
          : "로그인하지 못했습니다. 이메일·비밀번호와 이메일 인증 여부를 확인해주세요.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="card auth-card">
      <p className="eyebrow">YOUR PRIVATE STUDY SPACE</p>
      <h1>{signup ? "학습 계정 만들기" : "학습 공간에 로그인"}</h1>
      <p>같은 계정으로 로그인하면 다른 기기에서도 학습을 이어갈 수 있어요.</p>
      <button className="button" disabled={busy} onClick={onGuest}>
        로그인 없이 시작하기
      </button>
      <p className="muted">
        가입 없이 자료 등록과 학습을 이용할 수 있어요. 기록은 현재 브라우저에만
        저장됩니다.
      </p>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label>
            이메일
            <input type="email" name="email" autoComplete="email" required />
          </label>
          <label>
            비밀번호
            <input
              type="password"
              name="password"
              minLength={8}
              autoComplete={signup ? "new-password" : "current-password"}
              required
            />
          </label>
          <button className="button">
            {busy ? "처리 중…" : signup ? "가입하기" : "로그인"}
          </button>
        </fieldset>
      </form>
      <button
        className="secondary"
        disabled={busy}
        onClick={() => {
          setSignup(!signup);
          setMessage("");
        }}
      >
        {signup ? "기존 계정으로 로그인" : "새 계정 만들기"}
      </button>
      <p role="status">{message}</p>
    </section>
  );
}
function CloudProvider({
  session,
  children,
}: {
  session: Session;
  children: ReactNode;
}) {
  const [state, setState] = useState<LearningState>(emptyState);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const local = useLocalLearning();
  const [imported, setImported] = useState(false);
  const legacy =
    !imported &&
    local.ready &&
    !local.error &&
    (local.state.draft ||
      local.state.records.length ||
      local.state.lessons?.length)
      ? local.state
      : null;
  const [importConfirm, setImportConfirm] = useState(false);
  const [migrationGeneration, setMigrationGeneration] = useState(0);
  const saving = useRef(false);
  const alive = useRef(true);
  const current = useRef(state);
  const loaded = useRef(false);
  useEffect(() => {
    current.current = state;
  }, [state]);
  useEffect(() => {
    alive.current = true;
    let active = true;
    async function load() {
      if (saving.current) return;
      try {
        const value = await loadCloudState(session.user.id);
        if (!active || saving.current) return;
        setState((old) => (value.revision >= old.revision ? value : old));
        loaded.current = true;
        setReady(true);
        setError("");
      } catch (e) {
        if (active) {
          if (loaded.current) setNotice((e as Error).message);
          else setError((e as Error).message);
          setReady(true);
        }
      }
    }
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 15000);
    const focus = () => void load();
    window.addEventListener("focus", focus);
    return () => {
      active = false;
      alive.current = false;
      clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [session.user.id, reload]);
  async function save(next: LearningState) {
    if (!ready || error)
      throw new Error("최신 기록을 불러온 뒤 다시 저장해주세요.");
    if (saving.current) throw new Error("저장 중입니다. 잠시 기다려주세요.");
    if (next.revision !== current.current.revision)
      throw new Error(
        "다른 기기에서 기록이 변경됐습니다. 입력을 복사한 뒤 새로고침해주세요.",
      );
    saving.current = true;
    setBusy(true);
    setNotice("서버에 저장 중…");
    try {
      const value = await saveCloudState(next);
      if (!alive.current) return;
      current.current = value;
      setState(value);
      setNotice("서버에 저장했습니다. 다른 기기에서도 이어갈 수 있어요.");
    } catch (e) {
      if (alive.current) setNotice((e as Error).message);
      throw e;
    } finally {
      saving.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function signout() {
    setBusy(true);
    try {
      const { error } = await getSupabase().auth.signOut();
      if (error) throw error;
    } catch {
      setNotice("로그아웃하지 못했습니다. 연결을 확인한 뒤 다시 시도해주세요.");
      setBusy(false);
    }
  }
  return (
    <LearningContext value={{ state, ready, error, busy, cloud: true, save }}>
      <section className="account-bar">
        <span>{session.user.email} · 계정 저장</span>
        <div className="actions">
          <button
            className="secondary"
            disabled={busy}
            onClick={() => setReload((n) => n + 1)}
          >
            최신 기록 확인
          </button>
          <button className="secondary" disabled={busy} onClick={signout}>
            로그아웃
          </button>
        </div>
      </section>
      <p role="status">{notice}</p>
      {legacy && (
        <section className="notice">
          <p>
            이 브라우저에 이전 로컬 기록이 있어요. 현재 계정의 서버 기록이 비어
            있을 때만 가져올 수 있으며 로컬 원본은 보존합니다.
          </p>
          <button
            className="secondary"
            disabled={busy || !ready || !!error || state.revision !== 0}
            onClick={() => setImportConfirm(true)}
          >
            로컬 기록 가져오기
          </button>
          {importConfirm && (
            <>
              <p>로컬 기록을 {session.user.email} 계정에 업로드할까요?</p>
              <button
                className="button"
                disabled={busy}
                onClick={async () => {
                  try {
                    await save({ ...legacy, revision: state.revision });
                    setImported(true);
                    setImportConfirm(false);
                    setMigrationGeneration((n) => n + 1);
                  } catch {
                    /* save displays the failure. */
                  }
                }}
              >
                가져오기 확정
              </button>
              <button
                className="secondary"
                onClick={() => setImportConfirm(false)}
              >
                취소
              </button>
            </>
          )}
        </section>
      )}
      <fieldset
        key={migrationGeneration}
        className="learning-fieldset"
        disabled={busy}
      >
        {children}
      </fieldset>
    </LearningContext>
  );
}
