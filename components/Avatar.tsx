// 프로필 아이콘 (담당: 준희). 지금은 기본 아이콘 하나로 통일한다.
// 사용: <Avatar href={`/profile/${id}`} size={40} />
import Link from "next/link";

type Props = {
  src?: string | null; // 나중에 프로필 사진을 쓸 때 사용 (지금은 무시)
  size?: number;
  href?: string;
  label?: string; // 화면 읽기용 이름 (예: 닉네임)
};

export default function Avatar({ size = 40, href, label }: Props) {
  const icon = (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-500 dark:bg-zinc-700 dark:text-zinc-300"
      style={{ width: size, height: size }}
      aria-label={label ? `${label} 프로필` : "프로필"}
      role="img"
    >
      <svg viewBox="0 0 24 24" fill="currentColor" width={size * 0.6} height={size * 0.6} aria-hidden>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c0-4 3.6-6 8-6s8 2 8 6z" />
      </svg>
    </span>
  );

  return href ? (
    <Link href={href} className="shrink-0">
      {icon}
    </Link>
  ) : (
    icon
  );
}
