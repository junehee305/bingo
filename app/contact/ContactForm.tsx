"use client";
// 문의하기 폼 (담당: 남길): 종류 고르기 + 내용 → 서비스 메일로 전송 (actions.ts)
import Link from "next/link";
import { useLayoutEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { sendContact } from "./actions";
import { CONTACT_KIND_LABEL, CONTACT_KINDS, CONTACT_MAX, type ContactKind } from "./kinds";

export default function ContactForm({ hasEmail }: { hasEmail: boolean }) {
  const [kind, setKind] = useState<ContactKind>(CONTACT_KINDS[0]);
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [sending, startSend] = useTransition();
  const shouldReset = useRef(false);

  function reset() {
    shouldReset.current = false;
    setKind(CONTACT_KINDS[0]);
    setContent("");
    setError(null);
    setSent(false);
  }

  // Next.js는 떠난 화면을 숨겨 두었다가 다시 보여 준다. 보낸 뒤 떠나면 처음 상태로 되돌리고,
  // 쓰다가 떠났으면 쓰던 내용을 그대로 둔다 (Next.js 문서 preserving-ui-state의 ContactForm 방식)
  useLayoutEffect(
    () => () => {
      if (shouldReset.current) reset();
    },
    [],
  );

  const canSubmit = content.trim().length > 0 && content.length <= CONTACT_MAX && !sending;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    startSend(async () => {
      try {
        const result = await sendContact(kind, content);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        shouldReset.current = true;
        setSent(true);
      } catch {
        // 인터넷이 끊긴 경우 등: 쓰던 내용은 그대로 두고 안내만 한다
        setError("문의를 보내지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.");
      }
    });
  }

  if (sent) {
    return (
      <div role="status" className="px-4 py-16 text-center">
        <p className="text-base font-semibold">문의를 보냈어요</p>
        <p className="mt-2 text-sm break-keep text-zinc-500">
          {hasEmail ? "확인한 뒤 가입한 이메일로 답변을 드릴게요." : "소중한 의견 감사해요."}
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="tap h-9 rounded-lg border border-zinc-300 px-4 text-sm font-semibold dark:border-zinc-700"
          >
            더 보내기
          </button>
          <Link href="/profile" className="tap-fill flex h-9 items-center rounded-lg bg-foreground px-4 text-sm font-semibold text-background">
            프로필로
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="px-4 py-4">
      <h2 className="text-sm font-semibold">어떤 내용인가요?</h2>
      <div className="mt-3 flex gap-2" role="group" aria-label="문의 종류">
        {CONTACT_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            disabled={sending}
            className={`tap flex-1 rounded-full py-2 text-sm ${
              kind === k
                ? "bg-foreground font-semibold text-background"
                : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
            }`}
          >
            {CONTACT_KIND_LABEL[k]}
          </button>
        ))}
      </div>

      <label htmlFor="contact-content" className="mt-6 block text-sm font-semibold">
        내용
      </label>
      <textarea
        id="contact-content"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        disabled={sending}
        rows={8}
        placeholder="궁금한 점이나 불편했던 점을 적어 주세요. 오류라면 어느 화면에서 무엇을 했는지 알려 주시면 큰 도움이 돼요."
        className="mt-2 block w-full resize-none rounded-lg border border-input bg-transparent px-4 py-3 text-base leading-relaxed outline-none focus:border-foreground"
      />
      <p className={`mt-1 text-right text-xs tabular-nums ${content.length > CONTACT_MAX ? "text-red-600" : "text-zinc-500"}`}>
        {content.length.toLocaleString()} / {CONTACT_MAX.toLocaleString()}
      </p>

      {hasEmail && <p className="mt-3 text-xs text-zinc-500">답변은 메일로 보내 드려요.</p>}
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={!canSubmit}
        className="tap-fill mt-4 h-11 w-full rounded-lg bg-foreground text-base font-semibold text-background disabled:opacity-40"
      >
        {sending ? "보내는 중…" : "보내기"}
      </button>
    </form>
  );
}
