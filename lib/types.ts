// 공통 타입 (담당: 준희) — 칸 이름은 supabase/schema.sql과 똑같이 유지한다.

export type WorkType = "book" | "movie" | "drama" | "musical" | "etc";

/** 공통 작품 모양: WorkSearch와 lib/dummy.ts가 똑같이 이 모양을 넘긴다 */
export type Work = {
  id: string;
  title: string;
  creator: string | null; // 저자 / 감독
  type: WorkType;
  cover_url: string | null;
};

export type Profile = {
  id: string;
  nickname: string | null;
  avatar_url: string | null;
  preference: string | null; // 취향 소개글
  openchat_url: string | null; // 카카오 오픈채팅 링크
  onboarded: boolean; // 닉네임까지 정함 (12/28부터 온보딩 = 닉네임만)
  match_active?: boolean; // "매칭 시작하기"를 눌러 오후 6시 매칭에 들어가 있는지 (12/28)
};

export type Rating = 1 | 3 | 5; // 별로예요 1 / 그저 그래요 3 / 좋아요 5

export type UserWork = {
  user_id: string;
  work_id: string;
  rating: Rating | null;
};

export type Post = {
  id: string;
  author_id: string;
  work_id: string | null;
  content: string;
  created_at: string;
  has_spoiler?: boolean; // (남길 추가) 글쓴이가 체크한 "스포일러 포함". 조회에 안 넣었으면 없음
  question?: string | null; // (남길 추가) 글을 쓸 때 고른 질문 (app/board/questions.ts). 안 골랐으면 null
};

export type Comment = {
  id: string;
  post_id: string;
  author_id: string;
  content: string;
  created_at: string;
  has_spoiler?: boolean; // (하연 추가) 댓글 쓴 사람이 체크한 "스포일러 포함". 조회에 안 넣었으면 없음
  parent_id?: string | null; // (남길 추가) 답글이면 원댓글 id (답글은 한 단계만). 일반 댓글은 null
  deleted_at?: string | null; // (남길 추가) 답글이 달린 댓글을 지우면 줄은 남고 이 시각이 채워진다 → "삭제된 댓글이에요"
};

export type Match = {
  id: string;
  user_a: string;
  user_b: string;
  work_id: string | null;
  match_type: "common" | "different" | "taste" | "random" | "direct"; // 같은 평가 / 다른 평가 / 비슷한 취향 / 랜덤 / 프로필에서 대화 (화면에는 매칭 · 프로필에서 대화만 구분)
  ai_summary: string | null;
  created_at: string;
};

/** AI가 정리한 취향 카드 (taste_profiles). 취향 짝짓기에 쓴다 (lib/match/taste.ts) */
export type TasteProfile = {
  user_id: string;
  tags: string[]; // 12/12부터 안 쓴다 (항상 빈 목록)
  summary: string | null;
  source_hash: string | null;
  updated_at: string;
};

/** 앱 내 채팅 메시지 (매칭 하나 = 대화방 하나) */
export type Message = {
  id: string;
  match_id: string;
  sender_id: string;
  content: string;
  created_at: string;
};

/** 채팅 사용자 차단 기록. 해제해도 지우지 않고 unblocked_at만 채운다 (차단 중 = unblocked_at이 null).
 *  조회는 차단한 본인만 가능 (supabase/migrations/20261210_namgil_user_blocks.sql) */
export type UserBlock = {
  id: string;
  blocker_id: string;
  blocked_id: string;
  created_at: string;
  unblocked_at: string | null;
};

/** (하연 추가) 앱 안 알림. DB 트리거가 만들고, 조회 · 읽음 표시는 받는 본인만 (supabase/migrations/20261211_hayeon_notifications.sql)
 *  comment: 내 글에 댓글 / favorite_post: 즐겨찾기한 작품에 새 글 / match: 오늘의 매칭 / chat: 대화방 첫 메시지 */
export type NotificationType = "comment" | "favorite_post" | "match" | "chat" | "reply" | "question_reply"; // reply: 내 댓글에 답글 (남길 추가) / question_reply: 오늘의 질문 내 댓글에 답글 (하연 추가)

export type Notification = {
  id: string;
  user_id: string;
  type: NotificationType;
  actor_id: string | null;
  post_id: string | null;
  match_id: string | null;
  question_id?: string | null; // (하연 추가) 오늘의 질문 답글 알림이면 그 질문
  read_at: string | null;
  emailed_at: string | null;
  created_at: string;
};

/** 피드·글 상세에서 쓰는 모양. Supabase 조회:
 *  .from('posts').select('*, author:profiles(*), work:works(*), comments(count)')
 */
export type PostWithRelations = Post & {
  author: Profile;
  work: Work | null;
  comment_count: number;
  author_rating?: Rating | null; // (남길 추가) 글쓴이가 이 작품에 준 평가 (user_works.rating). 조회에 안 넣었으면 없음
  like_count: number; // (남길 추가) 좋아요 수 (post_likes)
  liked_by_me?: boolean; // (남길 추가) 내가 좋아요를 눌렀는지. 조회에 안 넣었으면 없음
  likers?: Pick<Profile, "id" | "nickname" | "avatar_url">[]; // (준희 추가) 최근에 좋아요 누른 사람 최대 3명 (하트 옆 아이콘). 조회에 안 넣었으면 없음
};

/** (남길 추가) 글 좋아요. 같은 사람이 같은 글에 한 번만, 취소하면 행을 지운다
 *  조회는 로그인한 사람 누구나, 누르기 · 취소는 본인만 (supabase/migrations/20261212_namgil_likes_follows.sql) */
export type PostLike = {
  id: string;
  post_id: string;
  user_id: string;
  created_at: string;
};

/** (남길 추가) 댓글 · 답글 좋아요. 규칙은 PostLike와 같다 (supabase/migrations/20261230_namgil_comment_likes.sql) */
export type CommentLike = {
  id: string;
  comment_id: string;
  user_id: string;
  created_at: string;
};

/** (남길 추가) 팔로우. follower_id가 following_id를 팔로우한다. 언팔로우하면 행을 지운다
 *  조회는 로그인한 사람 누구나, 팔로우 · 언팔로우는 본인만 (같은 파일) */
export type Follow = {
  id: string;
  follower_id: string;
  following_id: string;
  created_at: string;
};

/** app/api/search 응답 한 줄 */
export type SearchResult = {
  source: "kakao" | "tmdb";
  external_id: string;
  title: string;
  creator: string | null;
  type: WorkType;
  cover_url: string | null;
};

export const RATING_LABEL: Record<Rating, string> = {
  5: "좋아요",
  3: "그저 그래요",
  1: "별로예요",
};

export const WORK_TYPE_LABEL: Record<WorkType, string> = {
  book: "책",
  movie: "영화",
  drama: "드라마",
  musical: "뮤지컬",
  etc: "기타",
};
