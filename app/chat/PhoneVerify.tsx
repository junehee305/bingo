"use client";
// 휴대폰 인증 화면 (담당: 남길). 인증하지 않은 사람이 채팅(목록 · 채팅방 · 차단한 채팅방)을 열면 대신 보인다.
// 번호 입력 → 문자로 받은 6자리 입력 → 성공하면 서버가 화면을 새로 그려서 원래 보려던 채팅이 나온다.
// 사용: <PhoneVerify key={myId} />  (key: 이 브라우저에서 계정을 바꾸면 앞사람이 입력한 번호가 남지 않게)
// 다른 화면에 다녀와도 입력한 내용은 일부러 남겨 둔다 (문자를 기다리며 둘러보다 돌아와 이어서 입력할 수 있게)
// (준희 12/28) 매칭 시작하기 마지막 단계(app/match/start/MatchSetupFlow.tsx)에도 들어간다:
//   embedded = 그 화면 안에 끼워 넣기(제목은 바깥에서, 바깥 여백 없음), onVerified = 인증이 끝나면 부를 함수
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import TrackEvent from "@/components/TrackEvent";
import { sendEvent } from "@/lib/events";
import { CODE_LENGTH, RESEND_SECONDS, toKoreanPhone } from "./phone";
import { confirmPhoneCode, sendPhoneCode } from "./phoneActions";

const inputClass =
  "w-full rounded-lg border border-input bg-transparent px-4 py-3 text-base outline-none focus:border-foreground";
const submitClass = "tap-fill w-full rounded-lg bg-foreground py-3 text-sm font-semibold text-background disabled:opacity-40";
const textButton = "tap-text text-xs text-zinc-500 underline underline-offset-2 disabled:no-underline disabled:opacity-40";

const NETWORK_ERROR = "연결하지 못했어요. 잠시 후 다시 시도해 주세요.";

type Props = {
  /** 다른 화면 안에 끼워 넣을 때: 제목 · 바깥 여백 없이 입력칸만 */
  embedded?: boolean;
  /** 인증이 끝나면 (이미 인증한 계정이었던 경우 포함) */
  onVerified?: () => void;
};

export default function PhoneVerify({ embedded = false, onVerified }: Props = {}) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // 다시 보낼 수 있는 시각. 문자 앱에 다녀오는 동안 타이머가 느려져도 맞게, 남은 초가 아니라 시각을 기억한다
  const [resendAt, setResendAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!resendAt) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) clearInterval(timer);
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  async function requestCode() {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await sendPhoneCode(phone);
      if (!result.ok) setError(result.error);
      else if (result.verified) onVerified?.();
      else {
        setNotice(step === "code" ? "인증번호를 다시 보냈어요." : null);
        setCode("");
        setStep("code");
        setSecondsLeft(RESEND_SECONDS);
        setResendAt(Date.now() + RESEND_SECONDS * 1000);
      }
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  async function confirm(e: FormEvent) {
    e.preventDefault();
    if (busy || code.length !== CODE_LENGTH) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await confirmPhoneCode(phone, code);
      if (result.ok) {
        void sendEvent("phone_verify_completed", {});
        onVerified?.();
      } else setError(result.error);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={embedded ? "" : "px-4 py-10"}>
      <TrackEvent name="phone_verify_viewed" properties={{}} />
      {!embedded && <h2 className="text-lg font-semibold">채팅하려면 휴대폰 인증이 필요해요</h2>}
      <p className={`${embedded ? "" : "mt-2 "}text-sm text-zinc-500 break-keep`}>
        안전한 대화를 위해 처음 한 번만 확인해요. 번호는 다른 사용자에게 보이지 않아요.
      </p>

      {step === "phone" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void requestCode();
          }}
          className="mt-6 flex flex-col gap-3"
        >
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="010-1234-5678"
            aria-label="휴대폰 번호"
            maxLength={20}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={inputClass}
          />
          <button type="submit" disabled={busy || !toKoreanPhone(phone)} className={submitClass}>
            {busy ? "보내는 중…" : "인증번호 받기"}
          </button>
          <p className="text-xs text-zinc-500 break-keep">
            인증번호를 받으면 본인 확인을 위한 휴대폰 번호 수집에 동의하는 것으로 봐요.{" "}
            <Link href="/privacy" className="tap-text underline underline-offset-2">
              개인정보처리방침
            </Link>
          </p>
        </form>
      ) : (
        <form onSubmit={confirm} className="mt-6 flex flex-col gap-3">
          <p className="text-sm">
            <b>{phone}</b>로 보낸 인증번호를 입력해 주세요.
          </p>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder={`인증번호 ${CODE_LENGTH}자리`}
            aria-label="인증번호"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
            className={inputClass}
          />
          <button type="submit" disabled={busy || code.length !== CODE_LENGTH} className={submitClass}>
            {busy ? "잠시만요…" : "확인"}
          </button>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => void requestCode()} disabled={busy || secondsLeft > 0} className={textButton}>
              {secondsLeft > 0 ? `${secondsLeft}초 뒤 다시 받기` : "인증번호 다시 받기"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setStep("phone");
                setCode("");
                setError(null);
                setNotice(null);
              }}
              className={textButton}
            >
              번호 바꾸기
            </button>
          </div>
        </form>
      )}

      {notice && (
        <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-400">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 break-keep">
          {error}
        </p>
      )}
    </section>
  );
}
