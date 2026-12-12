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
    "매일 조금씩 배우고 기록하는 코딩 학습 공간. 가상 데이터 UI 데모.",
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
            <span className="badge">가상 데이터 데모</span>
          </header>
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <footer>
            모든 기록과 답안은 가상 예시입니다. · 계정 및 서버 저장 미연동
          </footer>
        </div>
      </body>
    </html>
  );
}
