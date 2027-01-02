"use client";
// 로그인 · 회원가입 폼 (담당: 준희)
// - 로그인: 이메일(ID) + 비밀번호 → Supabase Auth
// - 회원가입: 이메일 + 비밀번호 2번 → 이메일 중복이면 안내
// - 로그인 후: profiles.onboarded가 false면 /onboarding, true면 원래 가려던 화면(/login?next=...), 없으면 / (홈 피드)
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { afterLoginPath, NEXT_PARAM, safeNextPath } from "@/lib/nextPath";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup";
type Notice = { type: "error" | "info"; text: string } | null;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6; // Supabase 기본 최소 길이

// Supabase 오류 코드 → 한국어 안내
function toKoreanError(code: string | undefined, fallback: string) {
  switch (code) {
    case "invalid_credentials":
      return "이메일 또는 비밀번호가 맞지 않아요.";
    case "email_not_confirmed":
      return "이메일 인증을 먼저 완료해 주세요. 받은 메일의 링크를 눌러 주세요.";
    case "user_already_exists":
    case "email_exists":
      return "이미 가입된 이메일이에요. 로그인해 주세요.";
    case "email_address_invalid":
      return "사용할 수 없는 이메일이에요. 실제로 메일을 받을 수 있는 주소로 가입해 주세요. (example.com 같은 예시 주소는 안 돼요)";
    case "email_address_not_authorized":
      return "지금은 이 이메일로 인증 메일을 보낼 수 없어요. (개발 중 설정 제한) 관리자에게 문의해 주세요.";
    case "weak_password":
      return `비밀번호가 너무 쉬워요. ${MIN_PASSWORD}자 이상으로 더 복잡하게 만들어 주세요.`;
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.";
    default:
      return `문제가 생겼어요: ${fallback}`;
  }
}

export default function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const isSignup = mode === "signup";
  const emailValid = EMAIL_PATTERN.test(email);
  const passwordValid = password.length >= MIN_PASSWORD;
  const passwordsMatch = password === passwordConfirm;
  const canSubmit =
    !loading && emailValid && passwordValid && (!isSignup || passwordsMatch);

  function switchMode(next: Mode) {
    setMode(next);
    setNotice(null);
    setPassword("");
    setPasswordConfirm("");
  }

  // 로그인 성공 후 이동: 온보딩 안 했으면 /onboarding, 했으면 원래 가려던 화면 (없으면 홈)
  async function goNext(userId: string) {
    const supabase = createClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("onboarded")
      .eq("id", userId)
      .single();
    const next = safeNextPath(new URLSearchParams(window.location.search).get(NEXT_PARAM));
    router.replace(afterLoginPath(profile?.onboarded, next));
    router.refresh();
  }

  async function handleLogin() {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    await goNext(data.user.id);
  }

  async function handleSignup() {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;

    // 이메일 인증을 켜 둔 경우, 이미 가입된 이메일이면 오류 대신 identities가 빈 사용자가 돌아온다
    if (data.user && data.user.identities?.length === 0) {
      setNotice({ type: "error", text: "이미 가입된 이메일이에요. 로그인해 주세요." });
      return;
    }

    if (data.session && data.user) {
      // 이메일 인증이 꺼져 있으면 바로 로그인된다
      await goNext(data.user.id);
      return;
    }

    // 이메일 인증이 켜져 있으면 메일 확인 후 로그인
    switchMode("login");
    setNotice({
      type: "info",
      text: `${email}로 인증 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.`,
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setNotice(null);
    try {
      if (isSignup) await handleSignup();
      else await handleLogin();
    } catch (err) {
      const error = err as { code?: string; message?: string };
      setNotice({ type: "error", text: toKoreanError(error.code, error.message ?? "알 수 없는 오류") });
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-input bg-transparent px-4 py-3 text-base outline-none focus:border-foreground";

  return (
    <div>
      {/* 로그인 / 회원가입 전환 */}
      <div className="mb-6 grid grid-cols-2 rounded-lg bg-zinc-100 p-1 text-sm dark:bg-zinc-900" role="tablist">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className={`tap rounded-md py-2 font-semibold ${mode === m ? "bg-background shadow-sm" : "text-zinc-500"}`}
          >
            {m === "login" ? "로그인" : "회원가입"}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-semibold">
            이메일 (ID)
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value.trim())}
            className={inputClass}
          />
          {email && !emailValid && (
            <p className="mt-1 text-xs text-red-600">이메일 형식이 아니에요.</p>
          )}
        </div>

        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-semibold">
            비밀번호
          </label>
          <input
            id="password"
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            placeholder={`${MIN_PASSWORD}자 이상`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
          {isSignup && password && !passwordValid && (
            <p className="mt-1 text-xs text-red-600">비밀번호는 {MIN_PASSWORD}자 이상이어야 해요.</p>
          )}
        </div>

        {isSignup && (
          <div>
            <label htmlFor="password-confirm" className="mb-1 block text-sm font-semibold">
              비밀번호 확인
            </label>
            <input
              id="password-confirm"
              type="password"
              autoComplete="new-password"
              placeholder="비밀번호를 한 번 더"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              className={inputClass}
            />
            {passwordConfirm && (
              <p className={`mt-1 text-xs ${passwordsMatch ? "text-green-700" : "text-red-600"}`}>
                {passwordsMatch ? "비밀번호가 같아요." : "비밀번호가 서로 달라요."}
              </p>
            )}
          </div>
        )}

        {notice && (
          <p
            role={notice.type === "error" ? "alert" : "status"}
            className={`rounded-lg px-3 py-2 text-sm ${
              notice.type === "error"
                ? "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200"
                : "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-200"
            }`}
          >
            {notice.text}
          </p>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="tap-fill h-11 w-full rounded-lg bg-foreground text-base font-semibold text-background disabled:opacity-40"
        >
          {loading ? "잠시만요…" : isSignup ? "회원가입" : "로그인"}
        </button>
      </form>

      {isSignup && (
        <p className="mt-4 text-center text-xs text-zinc-500">
          가입하면 이메일 중복을 확인해서, 이미 있는 이메일이면 알려 드려요.
        </p>
      )}
    </div>
  );
}
