"use client";
// 글 본문 + 내 글이면 오른쪽 위 ⋮ 메뉴 (하연 추가)
// - 글 수정: 본문 자리가 입력칸으로 바뀌고 저장 / 취소
// - 글 삭제(빨강): "삭제할까요?" 한 번 더 확인 → 삭제 후 작품별 게시판(작품이 없으면 게시판)으로
// ⋮ 버튼은 부모 <article>(relative) 오른쪽 위에 붙는다.
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deletePost, updatePost } from "../actions";
import { POST_MAX } from "../limits";

type Props = {
  postId: string;
  content: string;
  workId: string | null;
  isMine: boolean;
};

export default function PostBody({ postId, content, workId, isMine }: Props) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(content);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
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

  const length = draft.trim().length;
  const canSave = !saving && length >= 1 && length <= POST_MAX && draft.trim() !== content.trim();

  function startEdit() {
    setMenuOpen(false);
    setDraft(content);
    setError(null);
    setEditing(true);
  }

  function save() {
    if (!canSave) return;
    setError(null);
    startSave(async () => {
      const result = await updatePost(postId, draft);
      if (!result.ok) setError(result.error);
      else setEditing(false);
    });
  }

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
      {isMine && !editing && (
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
                <button type="button" role="menuitem" onClick={startEdit} className="w-full px-4 py-2.5 text-left text-sm">
                  글 수정
                </button>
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

      {/* 본문 또는 수정 입력칸 */}
      {editing ? (
        <div className="mt-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={8}
            autoFocus
            aria-label="감상 수정"
            className="w-full resize-y rounded-lg border border-zinc-300 bg-transparent p-3 text-[15px] leading-relaxed outline-none focus:border-foreground dark:border-zinc-700"
          />
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className={`text-xs ${length > POST_MAX ? "text-red-600" : "text-zinc-500"}`}>
              {length}/{POST_MAX}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setError(null);
                }}
                disabled={saving}
                className="rounded-full border border-zinc-300 px-4 py-1.5 text-sm dark:border-zinc-700"
              >
                취소
              </button>
              <button
                type="button"
                onClick={save}
                disabled={!canSave}
                className="rounded-full bg-foreground px-4 py-1.5 text-sm font-semibold text-background disabled:opacity-30"
              >
                {saving ? "저장 중…" : "저장"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-[15px] leading-relaxed break-words whitespace-pre-wrap">{content}</p>
      )}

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
