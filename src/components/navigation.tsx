"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const links = [
  ["/", "◫", "대시보드"],
  ["/study", "⌘", "학습"],
  ["/materials", "+", "자료 등록"],
  ["/archive", "▤", "아카이브"],
  ["/mistakes", "↻", "오답"],
  ["/growth", "↗", "성장"],
];
export function Navigation() {
  const path = usePathname();
  return (
    <nav aria-label="주 메뉴">
      {links.map(([href, icon, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={path === href ? "page" : undefined}
        >
          <span aria-hidden="true">{icon}</span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
