// 글 카드(components/PostCard)와 글 상세(app/board/[postId]/page.tsx)가 똑같이 쓰는 글 머리 조각 (담당: 남길)
// 두 화면의 모양이 달라지지 않게 한 곳에서 만든다. 크기 · 정렬을 바꾸려면 여기만 고친다.
// - PostAuthorHeader: 작성자 사진(40px) + 닉네임 + 작성 시간
// - PostWorkLine: 작품 종류 · 제목 + 글쓴이 평가(표정 + 글자)
// - PostQuestion: 글쓴이가 고른 질문
import Link from "next/link";
import Avatar from "@/components/Avatar";
import RatingBadge from "@/app/profile/RatingBadge";
import { WORK_TYPE_LABEL, type Profile, type Rating, type Work } from "@/lib/types";
import { formatDate, formatRelative } from "./format";

export const AUTHOR_AVATAR_SIZE = 40;

/** 작성자 줄. time: "relative"는 "N분 전"(글 카드), "date"는 "12월 5일 오후 3:00"(글 상세) */
export function PostAuthorHeader({
  author,
  createdAt,
  time,
  className = "",
}: {
  author: Pick<Profile, "id" | "nickname" | "avatar_url">;
  createdAt: string;
  time: "relative" | "date";
  className?: string;
}) {
  const name = author.nickname ?? "이름 없음";
  return (
    <header className={`flex items-center gap-2.5 ${className}`}>
      <Avatar src={author.avatar_url} href={`/profile/${author.id}`} size={AUTHOR_AVATAR_SIZE} label={author.nickname ?? undefined} />
      <div className="min-w-0">
        <Link href={`/profile/${author.id}`} className="tap-text block truncate text-sm leading-5 font-semibold">
          {name}
        </Link>
        {/* 글 카드는 마우스를 올리면 정확한 날짜 · 시각 */}
        <time
          dateTime={createdAt}
          title={time === "relative" ? formatDate(createdAt) : undefined}
          className="block text-xs leading-4 text-zinc-500"
        >
          {time === "relative" ? formatRelative(createdAt) : formatDate(createdAt)}
        </time>
      </div>
    </header>
  );
}

/** 작품 줄: "영화 · 제목" + 글쓴이 평가.
 *  제목과 평가를 같은 글자 크기 · 같은 줄 높이(16px) 상자에 넣고 상자 가운데끼리 맞춰서, 글자와 표정 아이콘이 정확히 같은 선에 오게 한다.
 *  (글자 밑선 맞춤은 RatingBadge 안의 아이콘 아래 끝을 밑선으로 잡아 평가가 위로 떠서 쓰지 않는다)
 *  linkTitle: 제목을 작품 게시판 링크로 (글 상세). 글 카드는 영역 전체가 글 링크라 링크 없이 */
export function PostWorkLine({
  work,
  rating,
  linkTitle = false,
  className = "",
}: {
  work: Work;
  rating?: Rating | null;
  linkTitle?: boolean;
  className?: string;
}) {
  const titleClass = "font-semibold text-zinc-700 dark:text-zinc-300";
  return (
    <p className={`flex h-4 items-center gap-1.5 text-xs leading-4 text-zinc-500 ${className}`}>
      <span className="min-w-0 truncate">
        {WORK_TYPE_LABEL[work.type]} ·{" "}
        {linkTitle ? (
          <Link href={`/board/work/${work.id}`} className={`tap-text ${titleClass}`}>
            {work.title}
          </Link>
        ) : (
          <span className={titleClass}>{work.title}</span>
        )}
      </span>
      {rating && (
        <span className="flex h-4 shrink-0 items-center leading-4">
          <RatingBadge rating={rating} />
        </span>
      )}
    </p>
  );
}

/** 글쓴이가 고른 질문 (posts.question). 본문 바로 위에 작은 글씨로. 질문 없이 쓴 글이면 아무것도 안 보인다 */
export function PostQuestion({ question, className = "" }: { question?: string | null; className?: string }) {
  if (!question) return null;
  return <p className={`text-sm leading-5 break-keep text-zinc-500 ${className}`}>Q. {question}</p>;
}
