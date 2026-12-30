import { Suspense } from "react";
import { notFound } from "next/navigation";
import BackHeader from "@/components/BackHeader";
import PullToRefresh from "@/app/board/PullToRefresh";
import { ReplyProvider } from "@/app/board/[postId]/ReplyContext";
import { kstToday } from "../daily";
import { getQuestion } from "../queries";
import QuestionThread from "../QuestionThread";

// 질문 하나 + 댓글 (담당: 하연). 홈 "오늘의 질문" 탭의 지난 질문 · 답글 알림에서 들어온다. 기능 명세: app/question/README.md
// 7일 지난 질문은 지워져서 없는 페이지(404)
// 주소의 id와 DB 조회(로그인 쿠키)는 요청 때 정해지므로 <Suspense> 안에서 읽는다 (cacheComponents 규칙)
export default function QuestionPage({ params }: PageProps<"/question/[id]">) {
  return (
    <main>
      <BackHeader title="오늘의 질문" />
      <PullToRefresh>
        <Suspense fallback={<p className="px-4 py-10 text-center text-sm text-zinc-500">불러오는 중…</p>}>
          <ReplyProvider>
            <div className="pb-24">
              <Question params={params} />
            </div>
          </ReplyProvider>
        </Suspense>
      </PullToRefresh>
    </main>
  );
}

async function Question({ params }: { params: PageProps<"/question/[id]">["params"] }) {
  const { id } = await params;
  const question = await getQuestion(id);
  if (!question) notFound();
  return <QuestionThread question={question} isToday={question.question_date === kstToday()} />;
}
