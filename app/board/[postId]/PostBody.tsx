"use client";
// 글 본문 + 내 글이면 오른쪽 위 ⋮ 메뉴 (하연 추가)
// - 글 수정: 글 수정 화면(/board/[postId]/edit, 새 글 쓰기와 같은 폼)으로 이동 (남길: 본문 자리 인라인 수정에서 변경)
// - 글 삭제(빨강): "삭제할까요?" 한 번 더 확인 → 삭제 후 이 글을 열기 전 화면(홈 · 프로필 · 작품별 게시판 등)으로 돌아간다
//   (남길 변경) 주소로 바로 열어서 돌아갈 화면이 없으면 작품별 게시판(작품이 없으면 게시판)으로
// ⋮ 버튼은 부모 <article>(relative) 오른쪽 위에 붙는다.
// (남길 추가) 스포일러 포함 글(hasSpoiler): 남의 글이면 본문을 흐리게 가리고 "⚠ 스포일러 확인하기" 버튼을 누르면 보이기 (../SpoilerBlur의 SpoilerReveal),
//   내 글이면 가리지 않고 본문 아래에 "스포일러 포함으로 표시한 글" 안내만
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deletePost, refreshBoardLists } from "../actions";
import { SpoilerReveal } from "../SpoilerBlur";
import { sendEvent } from "@/lib/events";

type Props = {
  postId: string;
  content: string;
  workId: string | null;
  isMine: boolean;
  hasRating?: boolean; // 내 글일 때 이 작품에 내 평가가 있는지 → 삭제 확인 창에 "평가도 같이 삭제하기" 표시
  hasSpoiler?: boolean;
};

export default function PostBody({ postId, content, workId, isMine, hasRating = false, hasSpoiler = false }: Props) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [alsoDeleteRating, setAlsoDeleteRating] = useState(false); // 기본은 체크 안 함 (평가는 남긴다)
  const [error, setError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const menuRef = useRef<HTMLDivElement>(null);
  const deletedRef = useRef(false);

  // 글을 지우고 이전 화면으로 돌아가 이 화면이 숨겨지면(정리 함수), 돌아간 화면과 다른 목록들이 지운 글 없이 새로 받게 한다.
  // 지우는 순간 바로 새로 받게 하면 지금 보고 있는 지운 글 화면이 먼저 다시 그려져 "없는 글"이 잠깐 보이므로, 떠난 뒤에 한다.
  useEffect(
    () => () => {
      if (!deletedRef.current) return;
      deletedRef.current = false;
      void refreshBoardLists();
    },
    [],
  );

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
      const result = await deletePost(postId, alsoDeleteRating && hasRating);
      setConfirmOpen(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      deletedRef.current = true;
      if (result.data.ratingFailed) {
        // 글은 지워졌으니 화면에 남아 알려 준다 (뒤로 가면 목록은 새로 받는다)
        setError("글은 삭제했지만 평가는 지우지 못했어요. 잠시 후 다시 시도해 주세요.");
        return;
      }
      // 이 글을 열기 전 화면으로 (방문 기록이 없으면 = 주소로 바로 열었으면 작품별 게시판으로, 지운 글 화면은 기록에서 뺀다)
      if (window.history.length > 1) router.back();
      else router.replace(workId ? `/board/work/${workId}` : "/board");
    });
  }

  return (
    <>
      {/* 오른쪽 위 ⋮ 메뉴 (내 글만). top 18px: 작성자 줄(위 여백 16 + 사진 40)과 세로 가운데가 같게 */}
      {isMine && (
        <div ref={menuRef} className="absolute top-4.5 right-2">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="글 메뉴"
            className="tap flex h-9 w-9 items-center justify-center rounded-full text-zinc-500"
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
              className="absolute top-full right-0 z-20 mt-1 w-32 overflow-hidden rounded-xl border border-zinc-200 bg-background py-1 shadow-md dark:border-zinc-800"
            >
              <li>
                <Link
                  href={`/board/${postId}/edit`}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="tap block w-full px-4 py-2.5 text-left text-sm"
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
                    setAlsoDeleteRating(false); // 창을 열 때마다 기본값(체크 안 함)으로
                    setConfirmOpen(true);
                  }}
                  className="tap w-full px-4 py-2.5 text-left text-sm text-red-600"
                >
                  글 삭제
                </button>
              </li>
            </ul>
          )}
        </div>
      )}

      {/* 본문 */}
      <div className="mt-3">
        {hasSpoiler && !isMine ? (
          // 행동 로그: 스포일러를 눌러서 본 횟수 (조회수 post_viewed와 따로 센다, lib/events.ts)
          <SpoilerReveal onReveal={() => void sendEvent("spoiler_revealed", { post_id: postId })}>
            <p className="text-base leading-relaxed break-words whitespace-pre-wrap">{content}</p>
          </SpoilerReveal>
        ) : (
          <p className="text-base leading-relaxed break-words whitespace-pre-wrap">{content}</p>
        )}
      </div>
      {hasSpoiler && isMine && <p className="mt-2 text-xs text-zinc-500">스포일러 포함으로 표시한 글이에요. 다른 사람에게는 흐리게 가려져요.</p>}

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
            className="w-full max-w-xs rounded-2xl bg-background p-6 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="delete-post-title" className="text-base font-semibold">
              글을 삭제할까요?
            </h2>
            <p className="mt-1.5 text-sm break-keep text-zinc-500">삭제하면 댓글도 함께 지워지고 되돌릴 수 없어요.</p>
            {/* 이 작품에 내 평가가 있을 때만: 평가도 같이 지울지 (기본 체크 안 함) */}
            {workId && hasRating && (
              <label className="mt-4 flex cursor-pointer items-start gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                <input
                  type="checkbox"
                  checked={alsoDeleteRating}
                  onChange={(e) => setAlsoDeleteRating(e.target.checked)}
                  disabled={deleting}
                  className="mt-px h-3.5 w-3.5 shrink-0 cursor-pointer accent-red-600"
                />
                <span>
                  평가도 같이 삭제하기
                  <span className="block text-xs text-zinc-400 dark:text-zinc-500">프로필의 본 작품에서도 빠져요</span>
                </span>
              </label>
            )}
            <div className={`${workId && hasRating ? "mt-3" : "mt-5"} flex gap-2`}>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={deleting}
                className="tap flex-1 rounded-lg border border-zinc-300 py-2.5 text-sm font-semibold dark:border-zinc-700"
              >
                취소
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={deleting}
                className="tap-fill flex-1 rounded-lg bg-destructive-fill py-2.5 text-sm font-semibold text-destructive-foreground disabled:opacity-40"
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
