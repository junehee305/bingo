"use client";
// 프로필 사진 고르기 (담당: 하연)
// - CoverPickerSheet: 아래에서 올라오는 창. 기본 아이콘 / 내가 본 작품 표지 중 하나를 고른다.
// - MyProfilePhoto: 내 프로필 위쪽 사진. 누르면 창이 열리고, 고르면 바로 profiles.avatar_url에 저장한다.
import { useEffect, useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Avatar from "@/components/Avatar";
import { createClient } from "@/lib/supabase/client";
import type { Work } from "@/lib/types";
import ProfilePhoto from "./ProfilePhoto";

type SheetProps = {
  open: boolean;
  onClose: () => void;
  works: Work[];
  selected: string | null; // 지금 사진 주소 (null = 기본 아이콘)
  onPick: (coverUrl: string | null) => void;
  busy?: boolean;
  error?: string | null;
};

export function CoverPickerSheet({ open, onClose, works, selected, onPick, busy, error }: SheetProps) {
  // Esc로 닫기
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const withCover = works.filter((w) => w.cover_url);
  const optionClass = (active: boolean) =>
    `tap-dim relative block aspect-square w-full overflow-hidden rounded-full ring-offset-2 ring-offset-background ${
      active ? "ring-2 ring-foreground" : ""
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal aria-label="프로필 사진 선택">
      <button type="button" aria-label="닫기" onClick={onClose} className="cursor-default absolute inset-0 bg-black/40" />
      <div className="relative max-h-[75vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-background px-4 pt-4 pb-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">프로필 사진 선택</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="tap -my-1 -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-zinc-500">
            ✕
          </button>
        </div>

        <ul className="grid grid-cols-4 gap-x-3 gap-y-4">
          <li>
            <button
              type="button"
              disabled={busy}
              onClick={() => onPick(null)}
              className={optionClass(selected === null)}
              aria-pressed={selected === null}
              aria-label="기본 아이콘"
            >
              <span className="flex h-full w-full items-center justify-center bg-zinc-200 dark:bg-zinc-700">
                <Avatar size={56} />
              </span>
            </button>
            <p className="mt-2 truncate text-center text-xs text-zinc-500">기본 아이콘</p>
          </li>
          {withCover.map((work) => (
            <li key={work.id} className="min-w-0">
              <button
                type="button"
                disabled={busy}
                onClick={() => onPick(work.cover_url)}
                className={optionClass(selected === work.cover_url)}
                aria-pressed={selected === work.cover_url}
                aria-label={`${work.title} 표지`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- 외부 표지 주소 */}
                <img src={work.cover_url!} alt="" className="h-full w-full object-cover object-top" />
              </button>
              <p className="mt-2 truncate text-center text-xs text-zinc-500">{work.title}</p>
            </li>
          ))}
        </ul>

        {withCover.length === 0 && (
          <p className="mt-6 text-center text-sm text-zinc-500">
            작품을 등록하면 표지를 내 프로필 사진으로 쓸 수 있어요.
          </p>
        )}
        {busy && <p className="mt-4 text-center text-sm text-zinc-500">바꾸는 중…</p>}
        {error && <p className="mt-4 text-center text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
}

type MyPhotoProps = {
  userId: string;
  avatarUrl: string | null;
  nickname: string | null;
  works: Work[];
};

export function MyProfilePhoto({ userId, avatarUrl, nickname, works }: MyPhotoProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState(avatarUrl);

  // 다른 화면에 갔다 돌아오면 창이 열린 채로 남지 않게 (Next.js가 화면 상태를 보관하기 때문)
  useLayoutEffect(
    () => () => {
      setOpen(false);
      setBusy(false);
    },
    [],
  );

  async function pick(coverUrl: string | null) {
    if (coverUrl === current) {
      setOpen(false);
      return;
    }
    setBusy(true);
    setError(null);
    const { error } = await createClient().from("profiles").update({ avatar_url: coverUrl }).eq("id", userId);
    setBusy(false);
    if (error) {
      console.error(error);
      setError("사진을 바꾸지 못했어요. 다시 시도해 주세요");
      return;
    }
    setCurrent(coverUrl);
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className="tap-dim relative shrink-0 rounded-full"
        aria-label="프로필 사진 바꾸기"
      >
        <ProfilePhoto src={current} size={64} label={nickname ?? undefined} />
        <span className="absolute -right-0.5 -bottom-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-foreground text-[11px] text-background">
          <span className="inline-block -scale-x-100">✎</span>
        </span>
      </button>
      <CoverPickerSheet
        open={open}
        onClose={() => setOpen(false)}
        works={works}
        selected={current}
        onPick={pick}
        busy={busy}
        error={error}
      />
    </>
  );
}
