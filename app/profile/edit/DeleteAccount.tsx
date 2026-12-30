"use client";
// 회원 탈퇴 (담당: 하연): 프로필 관리 맨 아래 작은 글씨 버튼 → '탈퇴' 입력 확인 창 → 계정 삭제 → /(홈 피드, 로그인 없이 보임 · 준희 12/28)
import { useLayoutEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteAccount } from "../actions";

const CONFIRM_WORD = "탈퇴";

export default function DeleteAccount() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();

  // 다른 화면에 갔다 돌아와도 확인 창이 열려 있지 않게 (Next.js가 화면 상태를 보관하기 때문)
  useLayoutEffect(
    () => () => {
      setOpen(false);
      setTyped("");
      setError(null);
    },
    [],
  );

  const canDelete = typed.trim() === CONFIRM_WORD && !deleting;

  function close() {
    if (deleting) return;
    setOpen(false);
    setTyped("");
    setError(null);
  }

  function remove() {
    if (!canDelete) return;
    setError(null);
    startDelete(async () => {
      const result = await deleteAccount();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.replace("/");
      router.refresh();
    });
  }

  return (
    <div className="border-t border-zinc-100 px-4 py-6 dark:border-zinc-900">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs text-zinc-500 underline underline-offset-2"
      >
        회원 탈퇴
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-8" onClick={close}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            aria-describedby="delete-account-desc"
            className="w-full max-w-xs rounded-2xl bg-background p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="delete-account-title" className="text-base font-semibold">
              정말 탈퇴할까요?
            </h2>
            <p id="delete-account-desc" className="mt-1.5 text-sm text-zinc-500 break-keep">
              게시글 · 댓글 · 감상한 작품 · 채팅이 모두 지워지고 되돌릴 수 없어요.
            </p>
            <label htmlFor="delete-account-confirm" className="mt-4 block text-xs text-zinc-500">
              확인을 위해 &apos;{CONFIRM_WORD}&apos;를 입력해 주세요
            </label>
            <input
              id="delete-account-confirm"
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && remove()}
              autoFocus
              autoComplete="off"
              disabled={deleting}
              placeholder={CONFIRM_WORD}
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-foreground dark:border-zinc-700"
            />
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={close}
                disabled={deleting}
                className="flex-1 rounded-lg border border-zinc-300 py-2.5 text-sm font-semibold dark:border-zinc-700"
              >
                취소
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={!canDelete}
                className="flex-1 rounded-lg bg-destructive-fill py-2.5 text-sm font-semibold text-destructive-foreground disabled:opacity-40"
              >
                {deleting ? "탈퇴하는 중…" : "탈퇴하기"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
