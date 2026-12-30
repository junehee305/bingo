"use client";
// 차단하기 / 차단 해제 ⋮ 메뉴 + 확인 창 (담당: 남길). 채팅방 위쪽 막대와 다른 사람 프로필 위쪽 막대에서 쓴다.
// 차단은 방이 아니라 사람 단위라서 어디서 바꾸든 같은 상태(user_blocks)를 바꾼다.
// 확인 창 모양은 게시판 글 삭제 창(app/board/[postId]/PostBody.tsx)과 같은 값을 쓴다.
// 확인 창은 body에 띄운다: 위쪽 막대(BackHeader)에 backdrop-blur가 있어서 그 안의 fixed 요소는 막대 안에 갇힌다.
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { blockUser, unblockUser } from "./actions";
import MoreMenu from "./MoreMenu";

type Props = {
  partnerId: string;
  partnerName: string;
  /** 내가 지금 이 사람을 차단 중인지 */
  blocked: boolean;
};

export default function BlockMenu({ partnerId, partnerName, blocked }: Props) {
  // 확인 창에서 할 일. 창을 연 순간 정해 둔다: 처리 직후 화면이 새 상태(blocked)로 먼저 바뀌어도 창 문구가 뒤집히지 않게
  const [mode, setMode] = useState<"block" | "unblock" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // 다른 화면으로 가면 이 화면은 숨겨 보관된다 → 돌아왔을 때 확인 창이 열린 채로 남지 않게 숨길 때 닫는다
  useEffect(() => () => setMode(null), []);

  function open() {
    setError(null);
    setMode(blocked ? "unblock" : "block");
  }

  function confirm() {
    if (!mode) return;
    setError(null);
    startTransition(async () => {
      const result = mode === "unblock" ? await unblockUser(partnerId) : await blockUser(partnerId);
      if (result.ok) setMode(null); // 화면은 서버가 새 상태로 다시 그려 준다 (revalidatePath)
      else setError(result.error);
    });
  }

  const unblock = mode === "unblock";

  const titleId = `block-title-${partnerId}`;

  return (
    <>
      <MoreMenu
        label="더보기"
        items={[blocked ? { label: "차단 해제", onSelect: open } : { label: "차단하기", onSelect: open, danger: true }]}
      />

      {mode &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-8"
            onClick={() => !pending && setMode(null)}
          >
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby={titleId}
              className="w-full max-w-xs rounded-2xl bg-background p-6 shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 id={titleId} className="text-base font-semibold break-keep">
                {unblock ? `${partnerName}님의 차단을 해제할까요?` : `${partnerName}님을 차단할까요?`}
              </h2>
              {!unblock && (
                <p className="mt-1.5 text-sm break-keep text-zinc-500">
                  차단하면 이 사람의 채팅이 보이지 않고 매칭에서도 제외돼요. 상대는 차단 여부를 알 수 없어요.
                </p>
              )}
              {error && (
                <p className="mt-2 text-sm text-red-600" role="alert">
                  {error}
                </p>
              )}
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setMode(null)}
                  disabled={pending}
                  className="tap flex-1 rounded-lg border border-zinc-300 py-2.5 text-sm font-semibold dark:border-zinc-700"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={confirm}
                  disabled={pending}
                  className={`tap-fill flex-1 rounded-lg py-2.5 text-sm font-semibold disabled:opacity-40 ${
                    unblock ? "bg-foreground text-background" : "bg-destructive-fill text-destructive-foreground"
                  }`}
                >
                  {pending ? (unblock ? "해제 중…" : "차단 중…") : unblock ? "해제" : "차단"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
