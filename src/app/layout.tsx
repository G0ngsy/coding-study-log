import { LearningProvider } from "@/components/learning-provider";
import Link from "next/link";
import type { Metadata } from "next";
import { Navigation } from "@/components/navigation";
import "./globals.css";
export const metadata: Metadata = {
  title: {
    default: "학습 공간 · Coding Study Log",
    template: "%s · 학습 공간",
  },
  description:
    "날짜별 학습 자료를 등록하고, 답안과 복습 기록을 계정에 저장하는 코딩 학습 공간.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        <a className="skip" href="#main">
          본문으로 건너뛰기
        </a>
        <aside className="sidebar">
          <Link href="/" className="brand">
            <span className="brand-mark">⌘</span>
            <div>
              나의 학습 공간<small>CODING STUDY LOG</small>
            </div>
          </Link>
          <p className="sidebar-label">MY WORKSPACE</p>
          <Navigation />
          <div className="sidebar-note">
            <span>작은 배움, 깊은 성장.</span>
            <p>
              오늘의 30분을
              <br />
              차곡차곡 쌓아보세요.
            </p>
            <small>서비스명 미정 · V1 UI</small>
          </div>
        </aside>
        <div className="workspace">
          <header className="topbar">
            <span>개인 코딩 학습 기록</span>
            <span className="badge">개인 학습 공간</span>
          </header>
          <main id="main" tabIndex={-1}>
            <LearningProvider>{children}</LearningProvider>
          </main>
          <footer>
            직접 등록한 자료로 학습하세요. 로그인하면 학습 자료와 답안이 계정에 저장됩니다. ·
            코드 실행 및 자동 채점 미제공
          </footer>
        </div>
      </body>
    </html>
  );
}
