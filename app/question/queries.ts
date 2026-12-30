// 오늘의 질문 조회 (담당: 하연). 서버(page.tsx)에서만 쓴다. 로그인 쿠키를 읽으므로 부르는 화면은 <Suspense> 안에 둔다.
// 질문 · 댓글 · 좋아요는 로그인 안 한 사람도 조회된다 (supabase/migrations/20261231_hayeon_daily_questions.sql)
import { connection } from "next/server";
import { createClient as createSupabase } from "@/lib/supabase/server";
import type { CommentThread, CommentWithAuthor } from "@/app/board/queries";
import type { Profile } from "@/lib/types";
import { addDays, getTodayQuestion, KEEP_DAYS, kstToday, type DailyQuestion } from "./daily";

/** DB 연결 (현재 시각 · 로그인 쿠키를 쓰므로 실제 요청 때만 실행, app/board/queries.ts와 같은 이유) */
async function createClient() {
  await connection();
  return createSupabase();
}

export type QuestionWithCount = DailyQuestion & { comment_count: number };

/** 오늘 질문 (없으면 지금 만든다). 만들지 못하면 null */
export async function getToday(): Promise<DailyQuestion | null> {
  return getTodayQuestion(await createClient());
}

/** 지난 질문 (어제부터 6일 전까지, 최근 날짜 먼저) + 댓글 수 ("삭제된 댓글"은 안 셈) */
export async function getPastQuestions(): Promise<QuestionWithCount[]> {
  const supabase = await createClient();
  const today = kstToday();
  const { data, error } = await supabase
    .from("daily_questions")
    .select("id, question_date, question, daily_question_comments(count)")
    .is("daily_question_comments.deleted_at", null)
    .lt("question_date", today)
    .gte("question_date", addDays(today, -(KEEP_DAYS - 1)))
    .order("question_date", { ascending: false })
    .overrideTypes<(DailyQuestion & { daily_question_comments: { count: number }[] })[], { merge: false }>();
  if (error) return []; // 지난 질문은 부가 정보라 실패해도 오늘 질문은 보이게
  return data.map(({ daily_question_comments, ...q }) => ({ ...q, comment_count: daily_question_comments?.[0]?.count ?? 0 }));
}

/** 질문 하나 (7일 안의 것만). 없거나 지난 질문이면 null */
export async function getQuestion(id: string): Promise<DailyQuestion | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("daily_questions")
    .select("id, question_date, question")
    .eq("id", id)
    .gte("question_date", addDays(kstToday(), -(KEEP_DAYS - 1)))
    .maybeSingle<DailyQuestion>();
  return data;
}

type Row = {
  id: string;
  question_id: string;
  author_id: string;
  content: string;
  created_at: string;
  has_spoiler: boolean;
  parent_id: string | null;
  deleted_at: string | null;
  author: Profile;
  daily_question_comment_likes: { count: number }[];
};

/** 이 질문의 댓글 오래된 순, 답글은 원댓글 아래로 묶는다 — app/board/queries.ts getComments와 같은 모양.
 *  게시판 댓글 조각(CommentItem)을 그대로 쓰려고 post_id 자리에 질문 id를 넣는다 */
export async function getQuestionComments(questionId: string): Promise<CommentThread[]> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const myId = claims?.claims?.sub ?? null;

  const [{ data, error }, mine] = await Promise.all([
    supabase
      .from("daily_question_comments")
      .select(
        `id, question_id, author_id, content, created_at, has_spoiler, parent_id, deleted_at,
        author:profiles(id, nickname, avatar_url), daily_question_comment_likes(count)`,
      )
      .eq("question_id", questionId)
      .order("created_at", { ascending: true })
      .overrideTypes<Row[], { merge: false }>(),
    // 이 질문의 댓글 중 내가 좋아요한 것
    myId
      ? supabase
          .from("daily_question_comment_likes")
          .select("comment_id, daily_question_comments!inner(question_id)")
          .eq("user_id", myId)
          .eq("daily_question_comments.question_id", questionId)
          .overrideTypes<{ comment_id: string }[], { merge: false }>()
      : null,
  ]);
  if (error) throw error;

  const liked = new Set(mine?.data?.map((l) => l.comment_id));
  const comments: CommentWithAuthor[] = data.map(({ daily_question_comment_likes, question_id, ...c }) => ({
    ...c,
    post_id: question_id,
    like_count: daily_question_comment_likes[0]?.count ?? 0,
    liked_by_me: liked.has(c.id),
  }));

  const threads = new Map<string, CommentThread>();
  for (const c of comments) if (!c.parent_id) threads.set(c.id, { ...c, replies: [] });
  for (const c of comments) if (c.parent_id) threads.get(c.parent_id)?.replies.push(c);
  return [...threads.values()];
}

/** 지금 로그인한 사람의 id (로그인 안 했으면 null) */
export async function getMyId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
}
