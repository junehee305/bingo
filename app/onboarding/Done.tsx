"use client";
// 온보딩 완료 화면 (담당: 준희, 12/12). 저장이 끝난 뒤 보여 주고, 그동안 환영 메일을 보낸다 (POST /api/welcome).
// 보내는 중에는 시작하기 버튼을 막는다 (메일 결과를 보고 넘어가게).
// 메일 결과에 따라 안내만 바꾼다: 보내는 중 / 보냄(스팸함 확인 부탁) / 실패(메일 얘기는 빼고 시작하기만)
// (준희 12/28) 글쓰기 · 댓글 · 매칭 시작하기 등을 하려다 온 사람은 버튼을 누르면 그 화면(next)으로 돌아간다
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type MailStatus = "sending" | "sent" | "failed";

export default function Done({ nickname, next }: { nickname: string; next: string | null }) {
  const router = useRouter();
  const [mail, setMail] = useState<MailStatus>("sending");

  useEffect(() => {
    let alive = true;
    fetch("/api/welcome", { method: "POST" })
      .then((res) => res.json() as Promise<{ ok: boolean }>)
      .then((r) => alive && setMail(r.ok ? "sent" : "failed"))
      .catch(() => alive && setMail("failed"));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 pt-16 text-center">
        <p className="text-4xl">🎉</p>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight break-keep">{nickname}님, 준비가 끝났어요!</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {next ? "하던 걸 이어서 해 보세요." : "같은 작품을 본 사람들의 감상을 둘러보세요."}
        </p>

        {mail !== "failed" && (
          <div className="mx-auto mt-8 max-w-xs rounded-xl bg-zinc-50 px-4 py-4 text-center text-sm leading-relaxed break-keep dark:bg-zinc-900">
            {mail === "sending" ? (
              <p className="flex items-center justify-center gap-2 text-zinc-500" role="status">
                {/* 도는 원: 메일을 보내는 동안 (1~3초) */}
                <span
                  aria-hidden
                  className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-600 dark:border-zinc-700 dark:border-t-zinc-300"
                />
                환영 메일을 보내는 중…
              </p>
            ) : (
              <>
                <p className="font-semibold">📮 가입한 이메일로 환영 메일을 보냈어요</p>
                <p className="mt-2 font-semibold text-rose-800 dark:text-rose-300">
                  메일이 스팸함에 있다면
                  <br />
                  &apos;스팸 아님&apos;을 눌러 주세요.
                </p>
                <p className="mt-1 text-zinc-600 dark:text-zinc-400">댓글, 매칭 알림을 놓치지 않을 수 있어요.</p>
              </>
            )}
          </div>
        )}
      </div>

      <div className="sticky bottom-0 bg-background pt-3 pb-2">
        <button
          type="button"
          disabled={mail === "sending"}
          onClick={() => {
            router.replace(next ?? "/");
            router.refresh();
          }}
          className="tap-fill w-full rounded-lg bg-foreground py-3 text-sm font-semibold text-background disabled:opacity-40"
        >
          {next ? "이어서 하기" : "BINGO 시작하기"}
        </button>
      </div>
    </div>
  );
}
