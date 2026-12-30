// 날짜 · 질문 + 댓글 목록 + 아래 고정 입력창 (담당: 하연). 홈 "오늘의 질문" 탭과 지난 질문 화면(/question/[id])이 같이 쓴다.
// 댓글 조각은 게시판 것(app/board/[postId])을 kind="question"으로 그대로 쓴다: 답글 · 좋아요 · 스포일러 · 삭제가 똑같이 동작
// 부르는 쪽에서 <ReplyProvider>로 감싼다 (댓글의 "답글 달기"와 입력창이 누구에게 답글 중인지를 같이 본다)
import Link from "next/link";
import CommentForm from "@/app/board/[postId]/CommentForm";
import CommentItem from "@/app/board/[postId]/CommentItem";
import type { DailyQuestion } from "./daily";
import { MarkQuestionSeen } from "./QuestionTabDot";
import { getMyId, getQuestionComments, type QuestionWithCount } from "./queries";

/** "2026-12-31" → "12월 31일" */
export function questionDateLabel(date: string) {
  const [, month, day] = date.split("-").map(Number);
  return `${month}월 ${day}일`;
}

export default async function QuestionThread({ question, isToday }: { question: DailyQuestion; isToday: boolean }) {
  const [comments, myId] = await Promise.all([getQuestionComments(question.id), getMyId()]);
  const count = comments.reduce((n, t) => n + (t.deleted_at ? 0 : 1) + t.replies.length, 0);

  return (
    <>
      {/* 오늘 질문을 봤으면 홈 탭의 빨간 점 끄기 (홈 탭 · 알림으로 연 질문 화면 둘 다) */}
      {isToday && <MarkQuestionSeen />}
      {/* 날짜 + 질문 (이 화면의 제목). "오늘의 질문"은 홈 탭 이름과 겹쳐서 안 쓰고, 지난 질문일 때만 앞에 적는다 */}
      <section className="px-4 pt-4 pb-4">
        <p className="text-sm text-zinc-500">
          {!isToday && "지난 질문 · "}
          {questionDateLabel(question.question_date)}
        </p>
        <h2 className="mt-2 text-xl leading-snug font-semibold break-keep">{question.question}</h2>
      </section>

      {/* 댓글 */}
      <section className="border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="댓글">
        <h3 className="px-4 pt-4 pb-1 text-sm font-semibold">
          댓글 <span className="text-zinc-500">{count}</span>
        </h3>
        {comments.length > 0 ? (
          // 마지막 댓글은 아래 회색 띠와 16px 띄우고 선을 뺀다 (띠가 대신 나눠 준다)
          <ul className="[&>li:last-child]:border-b-0 [&>li:last-child]:pb-4">
            {comments.map((thread) => (
              <CommentItem key={thread.id} thread={thread} postAuthorId={null} myId={myId} kind="question" />
            ))}
          </ul>
        ) : (
          <p className="px-4 py-8 text-center text-sm text-zinc-500">
            아직 답변이 없어요.
            <br />첫 번째로 답변을 남겨보세요!
          </p>
        )}
      </section>

      <CommentForm postId={question.id} kind="question" />
    </>
  );
}

/** 지난 질문 목록 (홈 질문 탭 아래). 날짜 · 질문 · 댓글 수, 누르면 /question/[id] */
export function PastQuestionList({ questions }: { questions: QuestionWithCount[] }) {
  if (questions.length === 0) return null;
  return (
    <section className="border-t-8 border-zinc-100 dark:border-zinc-900" aria-label="지난 질문">
      <h3 className="px-4 pt-4 pb-1 text-sm font-semibold">지난 질문</h3>
      <ul>
        {questions.map((q) => (
          <li key={q.id}>
            <Link href={`/question/${q.id}`} className="tap block border-b border-zinc-100 px-4 py-3 dark:border-zinc-900">
              <p className="text-xs text-zinc-500">{questionDateLabel(q.question_date)}</p>
              <p className="mt-1 text-sm font-semibold break-keep">{q.question}</p>
              <p className="mt-1 text-xs text-zinc-500">댓글 {q.comment_count}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
