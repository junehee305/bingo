"use client";
// 오른쪽 위 ⋮ 메뉴 (담당: 남길). 채팅 목록 · 채팅방 · 다른 사람 프로필에서 쓴다.
// 모양은 게시판 글 ⋮ 메뉴(app/board/[postId]/PostBody.tsx)와 같은 값을 쓴다.
// 메뉴 바깥을 누르거나 Esc를 누르면 닫힌다.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

export type MoreMenuItem = {
  label: string;
  /** 누르면 이동 (Link) */
  href?: string;
  /** 누르면 실행 (메뉴는 먼저 닫힌다) */
  onSelect?: () => void;
  /** 빨간 글씨 (차단 등) */
  danger?: boolean;
};

export default function MoreMenu({ label, items }: { label: string; items: MoreMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // 다른 화면으로 가면 Next.js가 이 화면을 숨겨 보관한다 → 돌아왔을 때 메뉴가 열린 채로 남지 않게 숨길 때 닫는다
  useEffect(() => () => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    function close(e: MouseEvent | TouchEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const itemClass = (danger?: boolean) => `tap block w-full px-4 py-2.5 text-left text-sm ${danger ? "text-red-600" : ""}`;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        className="tap flex h-9 w-9 items-center justify-center rounded-full text-zinc-500"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
          <circle cx="12" cy="5" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="12" cy="19" r="1.8" />
        </svg>
      </button>
      {open && (
        <ul
          role="menu"
          className="absolute top-full right-0 z-20 mt-1 w-32 overflow-hidden rounded-xl border border-zinc-200 bg-background py-1 shadow-md dark:border-zinc-800"
        >
          {items.map((item) => (
            <li key={item.label}>
              {item.href ? (
                <Link href={item.href} role="menuitem" onClick={() => setOpen(false)} className={itemClass(item.danger)}>
                  {item.label}
                </Link>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    item.onSelect?.();
                  }}
                  className={itemClass(item.danger)}
                >
                  {item.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
