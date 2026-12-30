"use client";
// 프로필 아이콘 (담당: 준희, 하연 수정). src(profiles.avatar_url: 고른 작품 표지)가 있으면 원형 사진,
// 없거나 사진을 못 불러오면 기본 아이콘.
// 사용: <Avatar src={author.avatar_url} href={`/profile/${id}`} size={40} label={author.nickname} />
import { useState } from "react";
import Link from "next/link";

type Props = {
  src?: string | null; // 프로필 사진 주소 (profiles.avatar_url). 없으면 기본 아이콘
  size?: number;
  href?: string;
  label?: string; // 화면 읽기용 이름 (예: 닉네임)
};

export default function Avatar({ src, size = 40, href, label }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const name = label ? `${label} 프로필` : "프로필";

  const icon =
    src && failedSrc !== src ? (
      // eslint-disable-next-line @next/next/no-img-element -- 외부 표지 주소(카카오·TMDB)라 일반 img 사용
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        onError={() => setFailedSrc(src)}
        className="shrink-0 rounded-full bg-zinc-200 object-cover object-top dark:bg-zinc-700"
        style={{ width: size, height: size }}
      />
    ) : (
      <span
        className="flex shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-500 dark:bg-zinc-700 dark:text-zinc-300"
        style={{ width: size, height: size }}
        aria-label={name}
        role="img"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" width={size * 0.6} height={size * 0.6} aria-hidden>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 3.6-6 8-6s8 2 8 6z" />
        </svg>
      </span>
    );

  return href ? (
    <Link href={href} className="tap-dim shrink-0">
      {icon}
    </Link>
  ) : (
    icon
  );
}
