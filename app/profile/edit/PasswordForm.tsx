"use client";
// 비밀번호 바꾸기 (담당: 하연)
// 1) 현재 비밀번호가 맞는지 다시 로그인해서 확인 → 2) 새 비밀번호로 변경 (Supabase Auth)
import { useLayoutEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

const MIN_PASSWORD = 6; // 회원가입과 같은 규칙 (Supabase 기본 최소 길이)

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-transparent px-4 py-3 text-[15px] outline-none focus:border-foreground dark:border-zinc-700";

type Notice = { type: "error" | "info"; text: string } | null;

export default function PasswordForm({ email, hasPassword }: { email: string | null; hasPassword: boolean }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  // 다른 화면에 갔다 돌아오면 입력한 비밀번호가 남지 않게 지운다
  useLayoutEffect(
    () => () => {
      setCurrent("");
      setNext("");
      setConfirm("");
      setSaving(false);
    },
    [],
  );

  if (!hasPassword || !email) {
    return (
      <p className="mt-4 text-sm text-zinc-500">
        구글로 로그인한 계정은 비밀번호가 없어서 여기서 바꿀 수 없어요.
      </p>
    );
  }

  const tooShort = next.length > 0 && next.length < MIN_PASSWORD;
  const mismatch = confirm.length > 0 && next !== confirm;
  const canSubmit = !saving && current.length > 0 && next.length >= MIN_PASSWORD && next === confirm;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit || !email) return;
    if (current === next) {
      setNotice({ type: "error", text: "지금 비밀번호와 다른 비밀번호를 입력해 주세요" });
      return;
    }
    setSaving(true);
    setNotice(null);
    const supabase = createClient();

    // 1) 현재 비밀번호 확인
    const { error: checkError } = await supabase.auth.signInWithPassword({ email, password: current });
    if (checkError) {
      setSaving(false);
      setNotice({
        type: "error",
        text: checkError.code === "invalid_credentials" ? "현재 비밀번호가 맞지 않아요" : "확인하지 못했어요. 잠시 후 다시 시도해 주세요",
      });
      return;
    }

    // 2) 새 비밀번호로 변경
    const { error } = await supabase.auth.updateUser({ password: next });
    setSaving(false);
    if (error) {
      console.error(error);
      setNotice({
        type: "error",
        text: error.code === "weak_password" ? "비밀번호가 너무 쉬워요. 더 복잡하게 만들어 주세요" : "비밀번호를 바꾸지 못했어요. 다시 시도해 주세요",
      });
      return;
    }

    setCurrent("");
    setNext("");
    setConfirm("");
    setOpen(false);
    setNotice({ type: "info", text: "비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 쓰세요" });
  }

  if (!open) {
    return (
      <div className="mt-4">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setNotice(null);
          }}
          className="w-full rounded-lg border border-zinc-300 py-2.5 text-sm font-semibold dark:border-zinc-700"
        >
          비밀번호 바꾸기
        </button>
        {notice && (
          <p className={`mt-2 text-sm ${notice.type === "error" ? "text-red-600" : "text-emerald-700 dark:text-emerald-400"}`}>
            {notice.text}
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
      <h3 className="text-sm font-semibold">비밀번호 바꾸기</h3>
      <input
        type="password"
        autoComplete="current-password"
        placeholder="현재 비밀번호"
        aria-label="현재 비밀번호"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        className={inputClass}
      />
      <input
        type="password"
        autoComplete="new-password"
        placeholder={`새 비밀번호 (${MIN_PASSWORD}자 이상)`}
        aria-label="새 비밀번호"
        value={next}
        onChange={(e) => setNext(e.target.value)}
        className={inputClass}
      />
      <input
        type="password"
        autoComplete="new-password"
        placeholder="새 비밀번호 확인"
        aria-label="새 비밀번호 확인"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        className={inputClass}
      />
      {tooShort && <p className="text-xs text-red-600">{MIN_PASSWORD}자 이상으로 만들어 주세요</p>}
      {mismatch && <p className="text-xs text-red-600">새 비밀번호가 서로 달라요</p>}
      {notice && (
        <p className={`text-sm ${notice.type === "error" ? "text-red-600" : "text-emerald-700 dark:text-emerald-400"}`}>
          {notice.text}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setCurrent("");
            setNext("");
            setConfirm("");
            setNotice(null);
          }}
          className="rounded-lg border border-zinc-300 px-5 py-3 text-sm font-semibold dark:border-zinc-700"
        >
          취소
        </button>
        <button
          type="submit"
          disabled={!canSubmit}
          className="flex-1 rounded-lg bg-foreground py-3 text-sm font-semibold text-background disabled:opacity-50"
        >
          {saving ? "바꾸는 중…" : "비밀번호 바꾸기"}
        </button>
      </div>
    </form>
  );
}
