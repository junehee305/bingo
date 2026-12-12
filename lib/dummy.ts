// 더미 데이터 (담당: 준희) — DB 연결 전 화면용.
// - 칸 이름은 DB와 똑같다. DB를 연결할 때는 이 데이터를 Supabase 조회로 바꾸기만 하면 된다.
// - works · posts · comments의 id와 내용은 supabase/seed.sql과 같다.
//   (profiles id만 다름: 실제 DB에서는 테스트 계정의 id)

import type {
  Comment,
  Match,
  Message,
  Post,
  PostWithRelations,
  Profile,
  UserWork,
  Work,
} from "./types";

const uid = (n: number) => `b0000000-0000-4000-8000-00000000000${n}`;
const wid = (n: number) => `a0000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const pid = (n: number) => `c1000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const cid = (n: number) => `c2000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;

export const dummyProfiles: Profile[] = [
  { id: uid(1), nickname: "밤새읽는고양이42", avatar_url: null, preference: "잠들기 전에 책 한 권, 주말엔 영화 두 편. 인물의 성장 이야기와 여운이 긴 결말을 좋아해요.", openchat_url: "https://open.kakao.com/o/dummy1", onboarded: true },
  { id: uid(2), nickname: "극장맨앞줄", avatar_url: null, preference: "SF랑 스케일 큰 영화는 무조건 극장에서. 문장보다 이미지로 기억되는 작품을 좋아합니다.", openchat_url: "https://open.kakao.com/o/dummy2", onboarded: true },
  { id: uid(3), nickname: "책갈피수집가", avatar_url: null, preference: "밑줄 긋는 맛에 책을 읽어요. 감정을 과장하지 않고 담담하게 그리는 이야기가 취향이에요.", openchat_url: null, onboarded: true },
  { id: uid(4), nickname: "엔딩크레딧까지", avatar_url: null, preference: "드라마 정주행 전문. 설정이 탄탄하고 몰입감 있는 장르물을 좋아하고, 교훈적인 이야기는 조금 피곤해요.", openchat_url: "https://open.kakao.com/o/dummy4", onboarded: true },
  { id: uid(5), nickname: "느린산책자", avatar_url: null, preference: "자극적인 것보다 따뜻하고 소소한 이야기가 좋아요. 읽고 나서 누군가에게 다정해지는 책이면 최고.", openchat_url: null, onboarded: true },
];

export const dummyWorks: Work[] = [
  { id: wid(1), title: "데미안", creator: "헤르만 헤세", type: "book", cover_url: null },
  { id: wid(2), title: "채식주의자", creator: "한강", type: "book", cover_url: null },
  { id: wid(3), title: "82년생 김지영", creator: "조남주", type: "book", cover_url: null },
  { id: wid(4), title: "아몬드", creator: "손원평", type: "book", cover_url: null },
  { id: wid(5), title: "불편한 편의점", creator: "김호연", type: "book", cover_url: null },
  { id: wid(6), title: "기생충", creator: "봉준호", type: "movie", cover_url: null },
  { id: wid(7), title: "헤어질 결심", creator: "박찬욱", type: "movie", cover_url: null },
  { id: wid(8), title: "인터스텔라", creator: "크리스토퍼 놀란", type: "movie", cover_url: null },
  { id: wid(9), title: "오징어 게임", creator: "황동혁", type: "drama", cover_url: null },
  { id: wid(10), title: "나의 아저씨", creator: "김원석", type: "drama", cover_url: null },
];

export const dummyUserWorks: UserWork[] = [
  { user_id: uid(1), work_id: wid(1), rating: 5 },
  { user_id: uid(1), work_id: wid(2), rating: 1 },
  { user_id: uid(1), work_id: wid(6), rating: 5 },
  { user_id: uid(1), work_id: wid(7), rating: 3 },
  { user_id: uid(1), work_id: wid(10), rating: 5 },
  { user_id: uid(2), work_id: wid(2), rating: 5 },
  { user_id: uid(2), work_id: wid(6), rating: 1 },
  { user_id: uid(2), work_id: wid(8), rating: 5 },
  { user_id: uid(2), work_id: wid(9), rating: 3 },
  { user_id: uid(3), work_id: wid(1), rating: 1 },
  { user_id: uid(3), work_id: wid(3), rating: 3 },
  { user_id: uid(3), work_id: wid(4), rating: 5 },
  { user_id: uid(3), work_id: wid(7), rating: 5 },
  { user_id: uid(3), work_id: wid(9), rating: 1 },
  { user_id: uid(3), work_id: wid(10), rating: 5 },
  { user_id: uid(4), work_id: wid(3), rating: 5 },
  { user_id: uid(4), work_id: wid(5), rating: 1 },
  { user_id: uid(4), work_id: wid(8), rating: 1 },
  { user_id: uid(4), work_id: wid(9), rating: 5 },
  { user_id: uid(5), work_id: wid(4), rating: 1 },
  { user_id: uid(5), work_id: wid(5), rating: 5 },
  { user_id: uid(5), work_id: wid(7), rating: 1 },
];

// 작성 시간은 고정값 (화면이 매번 같게 보이도록). 2026-11-24 ~ 2026-12-01
export const dummyPosts: Post[] = [
  { id: pid(1), author_id: uid(1), work_id: wid(1), created_at: "2026-11-24T14:00:00+09:00", content: "스무 살에 읽었을 때는 어렵기만 했는데, 다시 읽으니 싱클레어가 꼭 나 같았다. 알을 깨고 나온다는 게 누군가를 따라가는 게 아니라 내 안의 목소리를 듣는 거라는 걸 이제야 알 것 같다. 밑줄을 너무 많이 그어서 책이 엉망이 됐다." },
  { id: pid(2), author_id: uid(3), work_id: wid(1), created_at: "2026-11-25T06:00:00+09:00", content: "고전이라 기대하고 읽었는데 솔직히 잘 안 맞았다. 데미안이 너무 완벽한 인도자로만 그려져서 싱클레어가 스스로 성장한다기보다 이끌려 가는 느낌이었다. 상징이 많아서 문장마다 멈추게 되니 몰입이 자꾸 끊겼다." },
  { id: pid(3), author_id: uid(2), work_id: wid(2), created_at: "2026-11-25T12:00:00+09:00", content: "책인데 장면이 영화처럼 머릿속에 박혔다. 영혜는 거의 말을 하지 않는데, 주변 사람들 시선으로만 보여 주니까 오히려 그 침묵이 더 크게 들린다. 불편한데 눈을 뗄 수 없는 이미지들이 며칠째 생각난다." },
  { id: pid(4), author_id: uid(1), work_id: wid(2), created_at: "2026-11-26T00:00:00+09:00", content: "좋은 작품이라는 건 알겠는데 읽는 내내 너무 힘들었다. 영혜의 마음을 끝까지 이해할 수 없어서 바깥에서 고통을 구경하는 기분이 들었다. 성장하거나 회복하는 이야기를 좋아하는 나한테는 버거운 책이었다." },
  { id: pid(5), author_id: uid(1), work_id: wid(6), created_at: "2026-11-26T08:00:00+09:00", content: "계단이랑 냄새, 이 두 가지로 계급을 이렇게 선명하게 보여 줄 수 있다니. 웃으면서 보다가 어느 순간 웃음이 싹 사라지는 흐름이 대단했다. 마지막 장면의 기우 표정이 아직도 생각난다." },
  { id: pid(6), author_id: uid(2), work_id: wid(6), created_at: "2026-11-26T16:00:00+09:00", content: "연출은 감탄하면서 봤지만 메시지가 너무 직접적이라 오히려 힘이 빠졌다. 상징 하나하나에 설명이 붙어 있는 느낌이랄까. 후반부 폭력은 갑작스럽게 느껴졌고, 다시 볼 생각은 별로 안 든다." },
  { id: pid(7), author_id: uid(3), work_id: wid(7), created_at: "2026-11-27T04:00:00+09:00", content: "사랑한다는 말이 한 번도 나오지 않는데 영화 전체가 고백 같았다. 번역기를 거친 서래의 말투, 산과 바다의 대비, 붕괴라는 단어까지 전부 계산돼 있다. 두 번째 볼 때 훨씬 더 좋았다." },
  { id: pid(8), author_id: uid(5), work_id: wid(7), created_at: "2026-11-27T11:00:00+09:00", content: "다들 인생 영화라고 해서 봤는데 나는 끝까지 감정을 따라가지 못했다. 장면은 아름다운데 인물들이 서로 왜 끌리는지 납득이 안 돼서, 마지막 장면도 슬프기보다 멍했다. 따뜻한 이야기를 좋아하는 사람에겐 차갑게 느껴질 수 있다." },
  { id: pid(9), author_id: uid(1), work_id: wid(7), created_at: "2026-11-27T22:00:00+09:00", content: "영상미와 대사는 정말 좋았다. 다만 수사극과 멜로가 섞이면서 중반부가 조금 늘어지는 느낌이 있었다. 좋았던 장면은 많은데 한 편의 이야기로는 아직 정리가 안 된다. 한 번 더 보면 달라질지도." },
  { id: pid(10), author_id: uid(2), work_id: wid(8), created_at: "2026-11-28T09:00:00+09:00", content: "아이맥스로 다시 봤는데 또 울었다. 밀러 행성의 파도 장면에서 숨을 못 쉬었고, 쿠퍼가 밀린 영상 메시지를 보는 장면은 몇 번을 봐도 무너진다. 과학 이야기인 척하는 부모와 자식 이야기라서 더 좋다." },
  { id: pid(11), author_id: uid(4), work_id: wid(8), created_at: "2026-11-28T19:00:00+09:00", content: "세 시간 가까이 설명을 듣는 기분이었다. 설정은 흥미로운데 대사로 이론을 너무 많이 풀어서 몰입이 깨졌고, 사랑이 차원을 넘는다는 결론은 좀 억지스러웠다. 음악은 정말 좋았다." },
  { id: pid(12), author_id: uid(4), work_id: wid(9), created_at: "2026-11-29T07:00:00+09:00", content: "하루 만에 정주행했다. 어릴 때 하던 놀이를 이렇게 무섭게 바꿀 수 있다니 설정이 미쳤다. 게임마다 규칙이 단순해서 바로 이해되니까 긴장감이 끝까지 간다. 구슬치기 에피소드는 레전드." },
  { id: pid(13), author_id: uid(3), work_id: wid(9), created_at: "2026-11-29T14:00:00+09:00", content: "화제작이라 끝까지 보긴 했는데 폭력 묘사가 너무 많아서 지쳤다. 인물들 사연을 쌓아 놓고 바로 죽이는 방식이 반복되니까 나중에는 감정이 무뎌졌다. 사회 비판도 대사로 직접 말해서 여운이 덜했다." },
  { id: pid(14), author_id: uid(5), work_id: wid(5), created_at: "2026-11-30T05:00:00+09:00", content: "퇴근길 지하철에서 읽다가 몇 번이나 울컥했다. 독고 씨가 손님 한 명 한 명에게 건네는 말이 크지 않아서 더 따뜻했다. 다 읽고 동네 편의점 사장님께 괜히 한 번 더 인사하게 됐다." },
  { id: pid(15), author_id: uid(4), work_id: wid(5), created_at: "2026-12-01T03:00:00+09:00", content: "착한 이야기인 건 알겠는데 너무 예상대로 흘러가서 심심했다. 에피소드마다 결국 다 좋은 사람이 되는 구조라 긴장감이 없었다. 마음이 지쳐 있을 때 읽으면 위로가 될 수도 있겠다." },
];

export const dummyComments: Comment[] = [
  { id: cid(1), post_id: pid(1), author_id: uid(3), created_at: "2026-11-25T00:00:00+09:00", content: "저는 데미안이 너무 완벽하게 그려져서 별로였는데, 내 안의 목소리라는 해석으로 보니 조금 다르게 읽히네요." },
  { id: cid(2), post_id: pid(2), author_id: uid(1), created_at: "2026-11-25T09:00:00+09:00", content: "이끌려 간다는 느낌 공감해요. 저는 그 부분이 오히려 청춘 같아서 좋았어요." },
  { id: cid(3), post_id: pid(3), author_id: uid(1), created_at: "2026-11-25T14:00:00+09:00", content: "침묵이 더 크게 들린다는 표현 좋네요. 저는 너무 힘들어서 그걸 느낄 여유가 없었어요." },
  { id: cid(4), post_id: pid(4), author_id: uid(2), created_at: "2026-11-26T02:00:00+09:00", content: "이해하려고 하지 않고 이미지로 받아들이면 덜 힘들 수도 있어요. 3부를 다시 읽어 보시는 거 추천!" },
  { id: cid(5), post_id: pid(6), author_id: uid(1), created_at: "2026-11-26T19:00:00+09:00", content: "저는 그 직접적인 게 좋았는데 이렇게 볼 수도 있군요. 후반부가 갑작스럽다는 건 인정해요." },
  { id: cid(6), post_id: pid(7), author_id: uid(5), created_at: "2026-11-27T08:00:00+09:00", content: "두 번 보면 좋아지나요? 저는 한 번 보고 너무 차갑다고 느꼈는데 다시 도전해 볼까 봐요." },
  { id: cid(7), post_id: pid(8), author_id: uid(3), created_at: "2026-11-27T14:00:00+09:00", content: "왜 끌리는지 설명하지 않는 게 이 영화의 매력이라고 생각했는데, 그게 단점이 될 수도 있겠네요." },
  { id: cid(8), post_id: pid(11), author_id: uid(2), created_at: "2026-11-29T00:00:00+09:00", content: "설명이 많은 건 맞아요 ㅎㅎ 그래도 그 설명 덕분에 마지막 장면이 더 와닿았어요." },
  { id: cid(9), post_id: pid(13), author_id: uid(4), created_at: "2026-11-29T16:00:00+09:00", content: "사연 쌓고 바로 탈락시키는 게 저는 오히려 잔인하게 현실적이라서 좋았어요. 취향 차이인 듯!" },
  { id: cid(10), post_id: pid(15), author_id: uid(5), created_at: "2026-12-01T07:00:00+09:00", content: "예상대로 흘러가는 게 저한테는 안심이 되는 포인트였어요. 지친 날 읽어서 더 좋았나 봐요." },
];

export const dummyMatches: Match[] = [
  { id: "d0000000-0000-4000-8000-000000000001", user_a: uid(1), user_b: uid(2), work_id: wid(6), match_type: "different", ai_summary: "같은 기생충을 두고 한 분은 계단과 냄새로 계급을 선명하게 보여 준 연출에 감탄했고, 다른 한 분은 메시지가 너무 직접적이라 힘이 빠졌다고 느꼈어요. 좋은 영화의 메시지는 얼마나 드러나야 하는지 이야기해 보면 재미있을 거예요.", created_at: "2026-12-01T09:00:00+09:00" },
  { id: "d0000000-0000-4000-8000-000000000002", user_a: uid(3), user_b: uid(1), work_id: wid(10), match_type: "common", ai_summary: "두 분 모두 나의 아저씨를 좋았다고 평가했어요. 감정을 과장하지 않고 담담하게 위로하는 이야기를 좋아하는 취향이 닮았어요. 비슷한 결의 다른 작품을 서로 추천해 보세요.", created_at: "2026-12-01T09:00:00+09:00" },
];

const mid = (n: number) => `d0000000-0000-4000-8000-00000000000${n}`;

export const dummyMessages: Message[] = [
  { id: "e0000000-0000-4000-8000-000000000001", match_id: mid(1), sender_id: uid(2), created_at: "2026-12-01T09:12:00+09:00", content: "안녕하세요! 기생충 글 잘 읽었어요. 저랑 완전 반대로 보셨더라고요 ㅎㅎ" },
  { id: "e0000000-0000-4000-8000-000000000002", match_id: mid(1), sender_id: uid(1), created_at: "2026-12-01T09:20:00+09:00", content: "안녕하세요! 저도 메시지가 너무 직접적이었다는 글 보고 궁금했어요. 어떤 장면이 제일 그렇게 느껴지셨어요?" },
  { id: "e0000000-0000-4000-8000-000000000003", match_id: mid(1), sender_id: uid(2), created_at: "2026-12-01T09:24:00+09:00", content: "수석이요. 상징이라고 계속 대사로 말해 주니까 저는 좀 깼어요." },
  { id: "e0000000-0000-4000-8000-000000000004", match_id: mid(1), sender_id: uid(1), created_at: "2026-12-01T09:31:00+09:00", content: "아 그건 인정... 그래도 저는 그 노골적인 게 블랙코미디라서 좋았던 것 같아요." },
];

/** 로그인 기능 연결 전, "나"로 가정하는 더미 사용자 (밤새읽는고양이42) */
export const DUMMY_ME_ID = uid(1);

// ---------------------------------------------------------
// 화면용 조회 함수 — 모두 Supabase 조회 결과와 같은 모양을 돌려준다.
// DB 연결 시 각 함수 안을 Supabase 조회로 바꾸면 된다.
// ---------------------------------------------------------

function withRelations(post: Post): PostWithRelations {
  return {
    ...post,
    author: dummyProfiles.find((p) => p.id === post.author_id)!,
    work: dummyWorks.find((w) => w.id === post.work_id) ?? null,
    comment_count: dummyComments.filter((c) => c.post_id === post.id).length,
    like_count: 0,
  };
}

const newestFirst = (a: Post, b: Post) => b.created_at.localeCompare(a.created_at);

/** 피드: 전체 글 최신순 */
export function getDummyFeed(): PostWithRelations[] {
  return [...dummyPosts].sort(newestFirst).map(withRelations);
}

export function getDummyProfile(id: string): Profile | null {
  return dummyProfiles.find((p) => p.id === id) ?? null;
}

export function getDummyWork(id: string): Work | null {
  return dummyWorks.find((w) => w.id === id) ?? null;
}

/** 이 사람이 본 작품 + 평가 (user_works + works) */
export function getDummyWatched(userId: string): (Work & { rating: UserWork["rating"] })[] {
  return dummyUserWorks
    .filter((uw) => uw.user_id === userId)
    .map((uw) => ({ ...getDummyWork(uw.work_id)!, rating: uw.rating }));
}

/** 이 사람이 쓴 글 최신순 */
export function getDummyPostsByAuthor(authorId: string): PostWithRelations[] {
  return dummyPosts.filter((p) => p.author_id === authorId).sort(newestFirst).map(withRelations);
}

/** 이 작품의 글 최신순 */
export function getDummyPostsByWork(workId: string): PostWithRelations[] {
  return dummyPosts.filter((p) => p.work_id === workId).sort(newestFirst).map(withRelations);
}

/** 작품 목록 + 글 수 (글 많은 순) — 게시판의 작품별 바로가기용 */
export function getDummyWorksWithPostCount(): (Work & { post_count: number })[] {
  return dummyWorks
    .map((w) => ({ ...w, post_count: dummyPosts.filter((p) => p.work_id === w.id).length }))
    .sort((a, b) => b.post_count - a.post_count);
}

/** 오늘의 매칭: 내가 user_a 또는 user_b인 매칭 + 상대 · 작품 · 서로의 평가 */
export function getDummyTodayMatches(meId: string) {
  return dummyMatches
    .filter((m) => m.user_a === meId || m.user_b === meId)
    .map((m) => {
      const partnerId = m.user_a === meId ? m.user_b : m.user_a;
      const ratingOf = (userId: string) =>
        dummyUserWorks.find((uw) => uw.user_id === userId && uw.work_id === m.work_id)?.rating ?? null;
      return {
        ...m,
        partner: getDummyProfile(partnerId)!,
        work: m.work_id ? getDummyWork(m.work_id) : null,
        my_rating: ratingOf(meId),
        partner_rating: ratingOf(partnerId),
      };
    });
}

/** 대화창: 매칭 id로 상대 · 작품 · 메시지 조회.
 *  "direct-<상대 id>"는 프로필에서 누른 대화 (DB에서는 match_type = 'direct' 매칭을 찾거나 새로 만든다) */
export function getDummyChat(matchId: string, meId: string) {
  let match: Match | undefined = dummyMatches.find((m) => m.id === matchId);
  if (!match && matchId.startsWith("direct-")) {
    const partnerId = matchId.slice("direct-".length);
    if (!getDummyProfile(partnerId) || partnerId === meId) return null;
    match = { id: matchId, user_a: meId, user_b: partnerId, work_id: null, match_type: "direct", ai_summary: null, created_at: "2026-12-01T09:00:00+09:00" };
  }
  if (!match || (match.user_a !== meId && match.user_b !== meId)) return null;

  const partnerId = match.user_a === meId ? match.user_b : match.user_a;
  return {
    match,
    partner: getDummyProfile(partnerId)!,
    work: match.work_id ? getDummyWork(match.work_id) : null,
    messages: dummyMessages
      .filter((msg) => msg.match_id === match.id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at)),
  };
}

/** 내 채팅 목록: 내 매칭 + 상대 · 작품 · 마지막 메시지, 최근 대화 순 */
export function getDummyChatList(meId: string) {
  return dummyMatches
    .filter((m) => m.user_a === meId || m.user_b === meId)
    .map((m) => {
      const partnerId = m.user_a === meId ? m.user_b : m.user_a;
      const last = dummyMessages
        .filter((msg) => msg.match_id === m.id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;
      return {
        match_id: m.id,
        match_type: m.match_type,
        partner: getDummyProfile(partnerId)!,
        work: m.work_id ? getDummyWork(m.work_id) : null,
        last_message: last,
        updated_at: last?.created_at ?? m.created_at,
      };
    })
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

/** 프로필의 "대화하기"가 갈 대화방 id: 이미 매칭이 있으면 그 방, 없으면 direct 방 */
export function getDummyChatIdWith(meId: string, partnerId: string): string {
  const existing = dummyMatches.find(
    (m) => (m.user_a === meId && m.user_b === partnerId) || (m.user_b === meId && m.user_a === partnerId),
  );
  return existing?.id ?? `direct-${partnerId}`;
}

/** 이 작품의 평가 분포 (좋았다 / 그저 그랬다 / 별로였다 사람 수) */
export function getDummyRatingSummary(workId: string): Record<1 | 3 | 5, number> {
  const summary = { 5: 0, 3: 0, 1: 0 };
  for (const uw of dummyUserWorks) {
    if (uw.work_id === workId && uw.rating) summary[uw.rating] += 1;
  }
  return summary;
}
