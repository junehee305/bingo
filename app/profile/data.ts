// 프로필 화면용 조회 함수 (담당: 하연). 서버(page.tsx, 서버 컴포넌트)에서만 쓴다.
// - posts는 남길 담당 테이블: 읽기만 한다.
import { connection } from "next/server";
import { createClient as createSupabase } from "@/lib/supabase/server";
import { attachAuthorRatings, attachMyLikes, recentLikers } from "@/app/board/queries";
import type { PostWithRelations, Profile, Rating, Work } from "@/lib/types";

export type Watched = Work & { rating: Rating | null };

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

/** 이 사람이 쓴 글 전부 최신순 (PostCard 모양). (남길 변경) 20개 제한을 없앰: 작품별 게시판처럼 전부 보이고 게시글 수도 정확하게 */
export async function getPostsByAuthor(authorId: string): Promise<PostWithRelations[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .select("id, author_id, work_id, content, created_at, has_spoiler, author:profiles(*), work:works(id, title, creator, type, cover_url), comments(count), post_likes(count), likers:post_likes(created_at, person:profiles(id, nickname, avatar_url))")
    .eq("author_id", authorId)
    .is("comments.deleted_at", null) // (남길 추가) 댓글 수에서 "삭제된 댓글" 빼기 (게시판과 같게)
    .order("created_at", { ascending: false });
  if (error || !data) return [];

  type Row = Omit<PostWithRelations, "comment_count" | "like_count" | "likers"> & {
    comments: { count: number }[];
    post_likes: { count: number }[];
    likers?: Parameters<typeof recentLikers>[0];
  };
  const posts = (data as unknown as Row[]).map(({ comments, post_likes, likers, ...post }) => ({
    ...post,
    comment_count: comments[0]?.count ?? 0,
    like_count: post_likes?.[0]?.count ?? 0, // (남길 추가) 좋아요 수
    likers: recentLikers(likers), // (준희 추가) 하트 옆 좋아요 누른 사람 아이콘
  }));
  // (남길 추가) 글 카드의 글쓴이 평가 표시 · 스포일러 가리기(has_spoiler) · 좋아요를 게시판과 똑같이 보여 주려고
  return attachMyLikes(supabase, await attachAuthorRatings(supabase, posts));
}

// ---------------------------------------------------------
// (남길 추가) 팔로우 — follows 테이블 (supabase/migrations/20261212_namgil_likes_follows.sql)
// follows는 profiles를 두 번 가리켜서(follower_id, following_id) 사람을 붙여 올 때 어느 칸인지 외래 키 이름으로 정해 준다
// ---------------------------------------------------------

export type FollowStats = {
  followers: number; // 이 사람을 팔로우하는 사람 수
  following: number; // 이 사람이 팔로우하는 사람 수
  followedByMe: boolean; // 내가 이 사람을 팔로우하는지 (내 프로필이면 false)
};

/** 팔로워 · 팔로잉 수 + 내가 팔로우 중인지. 부가 정보라 조회에 실패하면 0 / false로 보여 준다 */
export async function getFollowStats(userId: string, meId: string): Promise<FollowStats> {
  const supabase = await createClient();
  const [followers, following, mine] = await Promise.all([
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", userId),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", userId),
    userId === meId
      ? Promise.resolve({ data: null })
      : supabase.from("follows").select("id").eq("follower_id", meId).eq("following_id", userId).maybeSingle(),
  ]);
  return {
    followers: followers.count ?? 0,
    following: following.count ?? 0,
    followedByMe: !!mine.data,
  };
}

export type FollowPerson = Pick<Profile, "id" | "nickname" | "avatar_url">;

/** 팔로워 목록(kind "followers": 이 사람을 팔로우하는 사람들) 또는
 *  팔로잉 목록(kind "following": 이 사람이 팔로우하는 사람들). 최근에 팔로우한 순 */
export async function getFollowList(userId: string, kind: "followers" | "following"): Promise<FollowPerson[]> {
  const supabase = await createClient();
  const query =
    kind === "followers"
      ? supabase
          .from("follows")
          .select("person:profiles!follows_follower_id_fkey(id, nickname, avatar_url)")
          .eq("following_id", userId)
      : supabase
          .from("follows")
          .select("person:profiles!follows_following_id_fkey(id, nickname, avatar_url)")
          .eq("follower_id", userId);
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .overrideTypes<{ person: FollowPerson | null }[], { merge: false }>();
  if (error) throw error;
  return data.flatMap((row) => (row.person ? [row.person] : []));
}
