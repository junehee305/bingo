"use client";
// 글 본문 + 내 글이면 오른쪽 위 ⋮ 메뉴 (하연 추가)
// - 글 수정: 글 수정 화면(/board/[postId]/edit, 새 글 쓰기와 같은 폼)으로 이동 (남길: 본문 자리 인라인 수정에서 변경)
// - 글 삭제(빨강): "삭제할까요?" 한 번 더 확인 → 삭제 후 작품별 게시판(작품이 없으면 게시판)으로
// ⋮ 버튼은 부모 <article>(relative) 오른쪽 위에 붙는다.
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deletePost } from "../actions";

type Props = {
  postId: string;
  content: string;
  workId: string | null;
  isMine: boolean;
};

export default function PostBody({ postId, content, workId, isMine }: Props) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const menuRef = useRef<HTMLDivElement>(null);

  // 메뉴 바깥을 누르거나 Esc를 누르면 닫기
  useEffect(() => {
    if (!menuOpen) return;
    function close(e: MouseEvent | TouchEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
      document.removeEventListener("keydown", esc);
    };
  }, [menuOpen]);

  function remove() {
    setError(null);
    startDelete(async () => {
      const result = await deletePost(postId);
      if (!result.ok) {
        setConfirmOpen(false);
        setError(result.error);
        return;
      }
      // 지운 글 화면을 방문 기록에서 빼고 작품별 게시판으로
      router.replace(workId ? `/board/work/${workId}` : "/board");
      router.refresh();
    });
  }

  return (
    <>
      {/* 오른쪽 위 ⋮ 메뉴 (내 글만) */}
      {isMine && (
        <div ref={menuRef} className="absolute top-4 right-2">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="글 메뉴"
            className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-500"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
              <circle cx="12" cy="5" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="12" cy="19" r="1.8" />
            </svg>
          </button>
          {menuOpen && (
            <ul
              role="menu"
              className="absolute top-full right-0 z-20 mt-1 w-32 overflow-hidden rounded-xl border border-zinc-200 bg-background py-1 shadow-lg dark:border-zinc-800"
            >
              <li>
                <Link
                  href={`/board/${postId}/edit`}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="block w-full px-4 py-2.5 text-left text-sm"
                >
                  글 수정
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmOpen(true);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-red-600"
                >
                  글 삭제
                </button>
              </li>
            </ul>
          )}
        </div>
      )}

      {/* 본문 */}
      <p className="mt-2 text-[15px] leading-relaxed break-words whitespace-pre-wrap">{content}</p>

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      {/* 삭제 확인 창 */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-8"
          onClick={() => !deleting && setConfirmOpen(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-post-title"
            className="w-full max-w-xs rounded-2xl bg-background p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="delete-post-title" className="text-base font-semibold">
              글을 삭제할까요?
            </h2>
            <p className="mt-1.5 text-sm text-zinc-500">삭제하면 댓글도 함께 지워지고 되돌릴 수 없어요.</p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={deleting}
                className="flex-1 rounded-lg border border-zinc-300 py-2.5 text-sm font-semibold dark:border-zinc-700"
              >
                취소
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={deleting}
                className="flex-1 rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {deleting ? "삭제 중…" : "삭제"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
