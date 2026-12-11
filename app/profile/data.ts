// 프로필 화면용 조회 함수 (담당: 하연). 서버(page.tsx, 서버 컴포넌트)에서만 쓴다.
// - posts는 남길 담당 테이블: 읽기만 한다.
import { connection } from "next/server";
import { createClient as createSupabase } from "@/lib/supabase/server";
import { attachAuthorRatings } from "@/app/board/queries";
import type { PostWithRelations, Profile, Rating, Work } from "@/lib/types";

export type Watched = Work & { rating: Rating | null };

const POSTS_LIMIT = 20;

/**
 * 요청 때만 실행되는 Supabase 연결.
 * Supabase 로그인 라이브러리가 안에서 Date.now()(지금 시각)로 로그인 만료를 확인하는데,
 * Next.js는 미리 만들어 두는 화면(prerender)에서 지금 시각을 쓰면 막는다.
 * connection()을 먼저 부르면 "이건 요청이 올 때마다 새로 만드는 부분"이라고 알려 줄 수 있다.
 */
async function createClient() {
  await connection();
  return createSupabase();
}

/** 로그인한 사람 (없으면 null) */
export async function getCurrentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

/** 프로필 한 명. 없는 사람이거나 id 모양이 잘못됐으면 null */
export async function getProfile(id: string): Promise<Profile | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, nickname, avatar_url, preference, openchat_url, onboarded")
    .eq("id", id)
    .maybeSingle();
  if (error) return null;
  return data as Profile | null;
}

/** 이 사람이 본 작품 + 평가 (최근 등록 순) */
export async function getWatched(userId: string): Promise<Watched[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_works")
    .select("rating, work:works(id, title, creator, type, cover_url)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error || !data) return [];

  return (data as unknown as { rating: Rating | null; work: Work | null }[])
    .filter((row) => row.work)
    .map((row) => ({ ...row.work!, rating: row.rating }));
}

/** 이 사람이 쓴 글 최신순 (PostCard 모양) */
export async function getPostsByAuthor(authorId: string): Promise<PostWithRelations[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .select("id, author_id, work_id, content, created_at, has_spoiler, author:profiles(*), work:works(id, title, creator, type, cover_url), comments(count)")
    .eq("author_id", authorId)
    .order("created_at", { ascending: false })
    .limit(POSTS_LIMIT);
  if (error || !data) return [];

  type Row = Omit<PostWithRelations, "comment_count"> & { comments: { count: number }[] };
  const posts = (data as unknown as Row[]).map(({ comments, ...post }) => ({
    ...post,
    comment_count: comments[0]?.count ?? 0,
  }));
  // (남길 추가) 글 카드의 글쓴이 평가 표시 · 스포일러 가리기(has_spoiler)를 게시판과 똑같이 보여 주려고
  return attachAuthorRatings(supabase, posts);
}
