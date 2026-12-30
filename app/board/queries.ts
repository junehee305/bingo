// 게시판 조회 함수 (담당: 남길). 서버(page.tsx)에서만 쓴다.
// lib/dummy.ts의 getDummy… 함수를 대신하는 Supabase 조회. 돌려주는 모양은 더미 함수와 같다.
// 로그인 쿠키를 읽으므로, 부르는 화면 쪽은 반드시 <Suspense> 안에 둔다 (cacheComponents 규칙).
// (준희 12/28) 글 · 댓글 · 작품 · 좋아요는 로그인 안 한 사람도 조회된다 (홈 피드 · 게시판 공개).
//   단 로그인 안 한 사람은 profiles에서 id · 닉네임 · 프사 칸만, user_works는 그 작품에 글을 쓴 사람의 평가만 읽을 수 있다
//   (supabase/migrations/20261228_junehee_public_feed_match_active.sql). 다른 칸을 고르면 조회 전체가 실패하니 주의.
import { connection } from "next/server";
import { createClient as createSupabase } from "@/lib/supabase/server";
import type { Comment, PostWithRelations, Profile, Rating, Work } from "@/lib/types";

/** DB 연결. Supabase가 로그인 토큰 만료 확인에 현재 시각(Date.now)을 쓰므로,
 *  connection()으로 "미리 그리기(prerender/prefetch) 말고 실제 요청 때만 실행"이라고 표시한다. */
async function createClient() {
  await connection();
  return createSupabase();
}

const WORK_COLUMNS = "id, title, creator, type, cover_url";
// 글쓴이 칸: 로그인 안 한 사람도 읽을 수 있는 칸만 (위 설명). 취향 소개 등을 더하면 로그인 안 한 사람의 피드가 깨진다
const AUTHOR_COLUMNS = "id, nickname, avatar_url";
const POST_SELECT = `id, author_id, work_id, content, created_at, has_spoiler, question,
  author:profiles(${AUTHOR_COLUMNS}),
  work:works(${WORK_COLUMNS}),
  comments(count),
  post_likes(count),
  likers:post_likes(created_at, person:profiles(id, nickname, avatar_url))`;

export const FEED_LIMIT = 20;

type LikerRow = { created_at: string; person: { id: string; nickname: string | null; avatar_url: string | null } | null };

type PostRow = Omit<PostWithRelations, "comment_count" | "like_count" | "likers"> & {
  comments: { count: number }[];
  post_likes: { count: number }[];
  likers?: LikerRow[];
};

/** (준희 추가) 좋아요 누른 사람 중 최근 3명 — 하트 옆 작은 프로필 아이콘용 (app/board/LikeButton.tsx) */
export function recentLikers(rows: LikerRow[] | undefined) {
  return [...(rows ?? [])]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .flatMap((row) => (row.person ? [row.person] : []))
    .slice(0, 3);
}

/** Supabase가 주는 comments: [{ count }] · post_likes: [{ count }] 를 PostCard가 받는 comment_count · like_count로 바꾼다 */
function toPost({ comments, post_likes, likers, ...post }: PostRow): PostWithRelations {
  return {
    ...post,
    comment_count: comments?.[0]?.count ?? 0,
    like_count: post_likes?.[0]?.count ?? 0,
    likers: recentLikers(likers),
  };
}

type SupabaseClient = Awaited<ReturnType<typeof createSupabase>>;

/** 글마다 글쓴이가 그 작품에 준 평가(user_works.rating)를 author_rating으로 붙인다 — 글 카드 · 글 상세의 평가 표시용.
 *  posts와 user_works는 (글쓴이, 작품) 두 칸으로 이어져서 한 번에 조회가 안 되므로, 글을 먼저 받고 평가를 한 번 더 조회한다.
 *  평가는 부가 정보라 조회에 실패해도 글은 그대로 보여 준다 (평가 표시만 빠짐).
 *  프로필(app/profile/data.ts)도 같은 표시를 하려고 가져다 쓴다. */
export async function attachAuthorRatings(
  supabase: SupabaseClient,
  posts: PostWithRelations[],
): Promise<PostWithRelations[]> {
  const withWork = posts.filter((p) => p.work_id);
  if (withWork.length === 0) return posts.map((p) => ({ ...p, author_rating: null }));

  const authorIds = [...new Set(withWork.map((p) => p.author_id))];
  const workIds = [...new Set(withWork.map((p) => p.work_id!))];
  const { data, error } = await supabase
    .from("user_works")
    .select("user_id, work_id, rating")
    .in("user_id", authorIds)
    .in("work_id", workIds)
    .not("rating", "is", null)
    .overrideTypes<{ user_id: string; work_id: string; rating: Rating }[], { merge: false }>();
  if (error) return posts;

  const ratingOf = new Map(data.map((r) => [`${r.user_id}:${r.work_id}`, r.rating]));
  return posts.map((p) => ({
    ...p,
    author_rating: p.work_id ? (ratingOf.get(`${p.author_id}:${p.work_id}`) ?? null) : null,
  }));
}

/** (남길 추가) 글마다 내가 좋아요를 눌렀는지(liked_by_me)를 붙인다 — 하트를 채워 그릴지 정하는 용도.
 *  좋아요 수(like_count)는 글 조회에서 post_likes(count)로 같이 받고, 여기서는 내 좋아요만 한 번 더 조회한다.
 *  부가 정보라 조회에 실패하면 모두 안 누른 것으로 보여 준다 (숫자는 그대로).
 *  프로필(app/profile/data.ts)도 가져다 쓴다. */
export async function attachMyLikes(
  supabase: SupabaseClient,
  posts: PostWithRelations[],
): Promise<PostWithRelations[]> {
  if (posts.length === 0) return posts;
  const { data: claims } = await supabase.auth.getClaims();
  const myId = claims?.claims?.sub;
  if (!myId) return posts.map((p) => ({ ...p, liked_by_me: false }));

  const { data, error } = await supabase
    .from("post_likes")
    .select("post_id")
    .eq("user_id", myId)
    .in(
      "post_id",
      posts.map((p) => p.id),
    )
    .overrideTypes<{ post_id: string }[], { merge: false }>();
  const liked = new Set(error ? [] : data.map((l) => l.post_id));
  return posts.map((p) => ({ ...p, liked_by_me: liked.has(p.id) }));
}

/** 글을 받은 뒤 붙이는 부가 정보: 글쓴이 평가 + 내 좋아요 */
async function attachExtras(supabase: SupabaseClient, posts: PostWithRelations[]) {
  return attachMyLikes(supabase, await attachAuthorRatings(supabase, posts));
}

/** 피드: 전체 글 최신순 20개 */
export async function getFeed(): Promise<PostWithRelations[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .select(POST_SELECT)
    .is("comments.deleted_at", null) // 댓글 수에서 "삭제된 댓글"(답글이 남아 줄만 남은 댓글)은 빼기
    .order("created_at", { ascending: false })
    .limit(FEED_LIMIT)
    .overrideTypes<PostRow[], { merge: false }>();
  if (error) throw error;
  return attachExtras(supabase, data.map(toPost));
}

/** (준희 추가) HOT 피드에서 점수를 매길 최근 글 수. 이 안에서 점수 높은 20개를 보여 준다 */
const HOT_POOL = 100;

/** (준희 추가) HOT 점수: 반응(좋아요 1 + 댓글 2)을 글 쓴 뒤 지난 시간으로 나눈다.
 *  - 댓글은 대화가 붙은 글이라 좋아요의 2배
 *  - +0.5: 반응 없는 글끼리는 새 글이 위 (반응 1개짜리 글보다는 아래)
 *  - (시간 + 2)^0.8: 오래될수록 내려간다. 숫자가 크면 최신순에 가까워지고, 작으면 반응 많은 글이 더 오래 버틴다
 *    (1.5로 했더니 반응이 적은 지금은 최신순과 똑같이 나와서 0.8로 낮춤) */
export function hotScore(post: Pick<PostWithRelations, "like_count" | "comment_count" | "created_at">, now = Date.now()) {
  const hours = Math.max(0, (now - new Date(post.created_at).getTime()) / 3_600_000);
  return (post.like_count + post.comment_count * 2 + 0.5) / Math.pow(hours + 2, 0.8);
}

/** (준희 추가) HOT 피드: 최근 글 100개에 HOT 점수를 매겨 높은 순 20개 */
export async function getHotFeed(): Promise<PostWithRelations[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .select(POST_SELECT)
    .is("comments.deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(HOT_POOL)
    .overrideTypes<PostRow[], { merge: false }>();
  if (error) throw error;
  const now = Date.now();
  const hot = data
    .map(toPost)
    .map((post) => ({ post, score: hotScore(post, now) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, FEED_LIMIT)
    .map(({ post }) => post);
  return attachExtras(supabase, hot);
}

export type WorkWithPostStats = Work & {
  post_count: number;
  latest_post_at: string | null; // 이 작품에 마지막으로 글이 올라온 시각 (글 없으면 null)
  rater_count: number; // 이 작품을 평가한(감상한) 사람 수
};

/** 작품 목록 + 글 수 + 마지막 글 시각 (글 많은 순) — 게시판 작품 그리드용 */
export async function getWorksWithPostCount(): Promise<WorkWithPostStats[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("works")
    .select(`${WORK_COLUMNS}, posts(created_at), user_works(rating)`)
    .overrideTypes<
      (Work & { posts: { created_at: string }[]; user_works: { rating: number | null }[] })[],
      { merge: false }
    >();
  if (error) throw error;
  return data
    .map(({ posts, user_works, ...work }) => {
      const times = (posts ?? []).map((p) => p.created_at).sort();
      const raterCount = (user_works ?? []).filter((u) => u.rating !== null).length;
      return { ...work, post_count: times.length, latest_post_at: times.at(-1) ?? null, rater_count: raterCount };
    })
    .sort((a, b) => b.post_count - a.post_count);
}

export type WorkBookmark = { is_favorite: boolean; is_pinned: boolean; pinned_at: string | null };

/** 내 즐겨찾기 · 상단 고정 { work_id: 표시 } — 게시판 작품 그리드용.
 *  아직 work_bookmarks 테이블을 안 만들었거나 오류가 나면 빈 값 (화면은 그대로 열리게) */
export async function getMyBookmarks(): Promise<Record<string, WorkBookmark>> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const myId = claims?.claims?.sub;
  if (!myId) return {};
  const { data, error } = await supabase
    .from("work_bookmarks")
    .select("work_id, is_favorite, is_pinned, pinned_at")
    .eq("user_id", myId)
    .overrideTypes<({ work_id: string } & WorkBookmark)[], { merge: false }>();
  if (error) return {};
  return Object.fromEntries(data.map(({ work_id, ...mark }) => [work_id, mark]));
}

/** 작품 전체 (제목순) — 새 글 쓰기에서 ?workId 미리 선택 · 내가 본 작품 표시용 */
export async function getWorks(): Promise<Work[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("works")
    .select(WORK_COLUMNS)
    .order("title")
    .overrideTypes<Work[], { merge: false }>();
  if (error) throw error;
  return data;
}

/** 작품 하나. 없거나 주소가 잘못된 id면 null */
export async function getWork(id: string): Promise<Work | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("works").select(WORK_COLUMNS).eq("id", id).maybeSingle<Work>();
  return data;
}

// ─────────────────────────────────────────────────────────────
// (하연 추가 12/31) 추천 정렬 — 홈 "추천" 탭 · 작품별 게시판
//   1. 팔로우한 사람의 글 중 안 읽은 것 — 그 안에서 내가 본 작품의 글 먼저, 각각 최신 글 먼저 (홈만 해당, 12/31)
//   2. 내가 본 작품(user_works에 있는 작품, 평가 없어도 포함)의 글 중 안 읽은 것 (최신 글 먼저) — 홈만
//   3. 댓글이 달린 글: 마지막 댓글이 최근인 순 ("삭제된 댓글"은 안 셈)
//   4. 그 외: 글 작성 최신순
//   - 읽음 = 글 상세를 연 적 있음 (post_reads, MarkRead.tsx가 기록). 내 글은 항상 읽은 글로 본다
//   - 로그인 안 했으면 팔로우 · 읽음이 없으니 3 → 4만 적용된다
// ─────────────────────────────────────────────────────────────

/** 홈 추천 탭에서 순서를 매길 최근 글 수. 이 안에서 앞 20개를 보여 준다 */
const RECOMMEND_POOL = 300;

/** 순서를 정하는 데 필요한 칸만 (글 내용 · 작성자 정보 없이 가볍게) */
const RANK_SELECT = "id, author_id, work_id, created_at, comments(created_at)";
type RankRow = {
  id: string;
  author_id: string;
  work_id: string | null;
  created_at: string;
  comments: { created_at: string }[];
};

type RankContext = {
  myId: string | null;
  followIds: Set<string>; // 내가 팔로우한 사람
  seenWorkIds: Set<string>; // 내가 본 작품 (작품별 게시판에서는 빈 값 → 2번 묶음 없음)
  readIds: Set<string>; // 내가 읽은 글
};

/** 글 id들을 추천 순서로 늘어놓는다 (위 1~4 규칙) */
export function rankPosts(rows: RankRow[], ctx: RankContext): string[] {
  const ranked = rows.map((row) => {
    const unread = row.author_id !== ctx.myId && !ctx.readIds.has(row.id);
    const lastComment = row.comments.reduce<string | null>(
      (latest, c) => (latest === null || c.created_at > latest ? c.created_at : latest),
      null,
    );
    const seenWork = !!row.work_id && ctx.seenWorkIds.has(row.work_id);
    let group: number;
    let time: string;
    // 1번 묶음 안에서도 내가 본 작품의 글이 먼저 (1.0 → 1.5)
    if (unread && ctx.followIds.has(row.author_id)) [group, time] = [seenWork ? 1 : 1.5, row.created_at];
    else if (unread && seenWork) [group, time] = [2, row.created_at];
    else if (lastComment) [group, time] = [3, lastComment];
    else [group, time] = [4, row.created_at];
    return { id: row.id, group, time };
  });
  // 묶음 번호 작은 순 → 같은 묶음 안에서는 시각이 최근인 순
  ranked.sort((a, b) => a.group - b.group || b.time.localeCompare(a.time));
  return ranked.map((r) => r.id);
}

/** 순서 정하기에 쓰는 내 정보: 팔로우한 사람 · 내가 본 작품 · 읽은 글.
 *  부가 정보라 하나가 실패하면 그것만 빈 값으로 본다 (화면은 3 → 4 순서로라도 열리게) */
async function getRankContext(supabase: SupabaseClient, withSeenWorks: boolean): Promise<RankContext> {
  const { data: claims } = await supabase.auth.getClaims();
  const myId = claims?.claims?.sub ?? null;
  if (!myId) return { myId: null, followIds: new Set(), seenWorkIds: new Set(), readIds: new Set() };

  const [follows, works, reads] = await Promise.all([
    supabase
      .from("follows")
      .select("following_id")
      .eq("follower_id", myId)
      .overrideTypes<{ following_id: string }[], { merge: false }>(),
    withSeenWorks
      ? supabase
          .from("user_works")
          .select("work_id")
          .eq("user_id", myId)
          .overrideTypes<{ work_id: string }[], { merge: false }>()
      : null,
    supabase
      .from("post_reads")
      .select("post_id")
      .eq("user_id", myId)
      .overrideTypes<{ post_id: string }[], { merge: false }>(),
  ]);
  return {
    myId,
    followIds: new Set(follows.error ? [] : follows.data.map((f) => f.following_id)),
    seenWorkIds: new Set(!works || works.error ? [] : works.data.map((w) => w.work_id)),
    readIds: new Set(reads.error ? [] : reads.data.map((r) => r.post_id)),
  };
}

/** 받은 글들을 정해 둔 id 순서대로 다시 늘어놓는다 */
function inOrder(posts: PostWithRelations[], ids: string[]): PostWithRelations[] {
  const byId = new Map(posts.map((p) => [p.id, p]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** (하연 추가) 홈 "추천" 탭: 최근 글 300개를 추천 순서로 정렬해 앞 20개 */
export async function getRecommendedFeed(): Promise<PostWithRelations[]> {
  const supabase = await createClient();
  const [{ data: rows, error }, ctx] = await Promise.all([
    supabase
      .from("posts")
      .select(RANK_SELECT)
      .is("comments.deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(RECOMMEND_POOL)
      .overrideTypes<RankRow[], { merge: false }>(),
    getRankContext(supabase, true),
  ]);
  if (error) throw error;

  const ids = rankPosts(rows, ctx).slice(0, FEED_LIMIT);
  if (ids.length === 0) return [];
  const { data, error: postError } = await supabase
    .from("posts")
    .select(POST_SELECT)
    .is("comments.deleted_at", null) // 댓글 수에서 "삭제된 댓글"(답글이 남아 줄만 남은 댓글)은 빼기
    .in("id", ids)
    .overrideTypes<PostRow[], { merge: false }>();
  if (postError) throw postError;
  return attachExtras(supabase, inOrder(data.map(toPost), ids));
}

/** 이 작품의 글 전부, 추천 순서 (하연 12/31: 최신순 → 1 팔로우 안 읽은 글 · 3 최근 댓글 · 4 최신순) */
export async function getPostsByWork(workId: string): Promise<PostWithRelations[]> {
  const supabase = await createClient();
  const [{ data, error }, { data: rows, error: rankError }, ctx] = await Promise.all([
    supabase
      .from("posts")
      .select(POST_SELECT)
      .is("comments.deleted_at", null) // 댓글 수에서 "삭제된 댓글"(답글이 남아 줄만 남은 댓글)은 빼기
      .eq("work_id", workId)
      .order("created_at", { ascending: false })
      .overrideTypes<PostRow[], { merge: false }>(),
    // 마지막 댓글 시각을 알려고 댓글 시각만 따로 받는다
    supabase
      .from("posts")
      .select(RANK_SELECT)
      .is("comments.deleted_at", null)
      .eq("work_id", workId)
      .overrideTypes<RankRow[], { merge: false }>(),
    getRankContext(supabase, false),
  ]);
  if (error) throw error;
  const posts = data.map(toPost);
  // 순서 정보 조회가 실패하면 최신순 그대로
  const ordered = rankError ? posts : inOrder(posts, rankPosts(rows, ctx));
  return attachExtras(supabase, ordered);
}

export type Rater = { id: string; nickname: string | null; avatar_url: string | null; rating: Rating };

/** 이 작품을 평가한 사람들 (최근에 평가한 사람부터) — 작품별 게시판의 "감상한 사람" 줄 · 평가 분포용 */
export async function getRaters(workId: string): Promise<Rater[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_works")
    .select("rating, user:profiles(id, nickname, avatar_url)")
    .eq("work_id", workId)
    .not("rating", "is", null)
    .order("created_at", { ascending: false })
    .overrideTypes<{ rating: Rating; user: Omit<Rater, "rating"> | null }[], { merge: false }>();
  if (error) throw error;
  return data.filter((r) => r.user).map((r) => ({ ...r.user!, rating: r.rating }));
}

export type Liker = { id: string; nickname: string | null; avatar_url: string | null };

/** (준희 추가) 이 글에 좋아요를 누른 사람들, 최근에 누른 순 — /board/[postId]/likes */
export async function getLikers(postId: string): Promise<Liker[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("post_likes")
    .select("person:profiles(id, nickname, avatar_url)")
    .eq("post_id", postId)
    .order("created_at", { ascending: false })
    .overrideTypes<{ person: Liker | null }[], { merge: false }>();
  if (error) throw error;
  return data.flatMap((row) => (row.person ? [row.person] : []));
}

/** 글 하나 (작성자 · 작품 · 댓글 수 포함). 없거나 주소가 잘못된 id면 null */
export async function getPost(id: string): Promise<PostWithRelations | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("posts")
    .select(POST_SELECT)
    .is("comments.deleted_at", null) // 댓글 수에서 "삭제된 댓글"(답글이 남아 줄만 남은 댓글)은 빼기
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<PostRow, { merge: false }>();
  if (!data) return null;
  const [post] = await attachExtras(supabase, [toPost(data)]);
  return post;
}

/** like_count: 좋아요 수 / liked_by_me: 내가 눌렀는지 (comment_likes) */
export type CommentWithAuthor = Comment & { author: Profile; like_count: number; liked_by_me: boolean };
type CommentRow = Comment & { author: Profile; comment_likes: { count: number }[] };
/** 댓글 + 그 댓글에 달린 답글들 (답글은 한 단계만) */
export type CommentThread = CommentWithAuthor & { replies: CommentWithAuthor[] };

/** 이 글의 댓글 오래된 순. 답글(parent_id 있음)은 원댓글 아래 replies로 묶는다 (답글도 오래된 순).
 *  "삭제된 댓글"(deleted_at 있음)은 답글이 남아 있어서 줄만 남은 것이라 그대로 넣고, 화면에서 내용 대신 안내 문구를 보인다.
 *  내 좋아요는 부가 정보라 조회에 실패하면 안 누른 것으로 보여 준다 (숫자는 그대로, 글의 attachMyLikes와 같게) */
export async function getComments(postId: string): Promise<CommentThread[]> {
  const supabase = await createClient();
  const myId = await getMyId();
  const [{ data, error }, mine] = await Promise.all([
    supabase
      .from("comments")
      .select(
        `id, post_id, author_id, content, created_at, has_spoiler, parent_id, deleted_at, author:profiles(${AUTHOR_COLUMNS}), comment_likes(count)`,
      )
      .eq("post_id", postId)
      .order("created_at", { ascending: true })
      .overrideTypes<CommentRow[], { merge: false }>(),
    // 이 글의 댓글 중 내가 좋아요한 것
    myId
      ? supabase
          .from("comment_likes")
          .select("comment_id, comments!inner(post_id)")
          .eq("user_id", myId)
          .eq("comments.post_id", postId)
          .overrideTypes<{ comment_id: string }[], { merge: false }>()
      : null,
  ]);
  if (error) throw error;

  const liked = new Set(mine?.data?.map((l) => l.comment_id));
  const comments: CommentWithAuthor[] = data.map(({ comment_likes, ...c }) => ({
    ...c,
    like_count: comment_likes[0]?.count ?? 0,
    liked_by_me: liked.has(c.id),
  }));

  const threads = new Map<string, CommentThread>();
  for (const c of comments) if (!c.parent_id) threads.set(c.id, { ...c, replies: [] });
  for (const c of comments) if (c.parent_id) threads.get(c.parent_id)?.replies.push(c);
  return [...threads.values()];
}

/** 내가 평가한 작품들 { work_id: rating } — 새 글 쓰기에서 평가 미리 선택용 */
export async function getMyRatings(): Promise<Record<string, Rating>> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const myId = claims?.claims?.sub;
  if (!myId) return {};
  const { data, error } = await supabase
    .from("user_works")
    .select("work_id, rating")
    .eq("user_id", myId)
    .not("rating", "is", null)
    .overrideTypes<{ work_id: string; rating: Rating }[], { merge: false }>();
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.work_id, r.rating]));
}

/** 지금 로그인한 사람의 id (로그인 안 했으면 null) */
export async function getMyId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
}
