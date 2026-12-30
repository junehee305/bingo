// 작품 표지 (담당: 준희). cover_url이 없으면 제목 글자로 된 기본 표지를 보여 준다.
// 사용: <WorkCover work={work} size="sm" href={`/board/work/${work.id}`} />
import Link from "next/link";
import type { Work } from "@/lib/types";

type Props = {
  work: Work;
  size?: "sm" | "md" | "lg" | "fill"; // fill: 감싼 칸 너비를 꽉 채움 (그리드용)
  href?: string;
};

const SIZE = {
  sm: "w-10 text-[9px]",
  md: "w-20 text-xs",
  lg: "w-32 text-sm",
  fill: "w-full text-sm",
};

// 책은 무채색: 노란색이면 매칭의 AI 대화거리 상자(brand-soft)와 같은 색으로 보인다
const COLOR: Record<Work["type"], string> = {
  book: "bg-cover-empty text-cover-empty-foreground",
  movie: "bg-slate-800 text-slate-100",
  drama: "bg-indigo-100 text-indigo-900",
  musical: "bg-rose-100 text-rose-900",
  etc: "bg-cover-empty text-cover-empty-foreground",
};

export default function WorkCover({ work, size = "md", href }: Props) {
  const cover = (
    <span
      className={`relative block aspect-[2/3] shrink-0 overflow-hidden rounded-md shadow-sm ${SIZE[size]} ${work.cover_url ? "" : COLOR[work.type]}`}
    >
      {work.cover_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- 외부 표지 주소(카카오·TMDB)라 일반 img 사용
        <img src={work.cover_url} alt={work.title} className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full items-center justify-center p-1 text-center font-semibold leading-tight break-keep">
          {work.title}
        </span>
      )}
    </span>
  );

  return href ? (
    <Link href={href} aria-label={`${work.title} 게시판`} className="tap-dim shrink-0">
      {cover}
    </Link>
  ) : (
    cover
  );
}
