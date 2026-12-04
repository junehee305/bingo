"use client";
// 프로필 사진 (담당: 하연). avatar_url(고른 작품 표지)이 있으면 원형 사진, 없거나 못 불러오면 기본 아이콘.
// (components/Avatar는 아직 사진을 쓰지 않아서, 프로필 화면에서는 이 컴포넌트를 쓴다)
import { useState } from "react";
import Avatar from "@/components/Avatar";

type Props = {
  src: string | null;
  size?: number;
  label?: string;
};

export default function ProfilePhoto({ src, size = 64, label }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) return <Avatar size={size} label={label} />;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- 외부 표지 주소(카카오·TMDB)라 일반 img 사용
    <img
      src={src}
      alt={label ? `${label} 프로필 사진` : "프로필 사진"}
      width={size}
      height={size}
      onError={() => setFailedSrc(src)}
      className="shrink-0 rounded-full bg-zinc-200 object-cover object-top dark:bg-zinc-700"
      style={{ width: size, height: size }}
    />
  );
}
