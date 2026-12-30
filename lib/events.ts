// 행동 로그(이벤트) 이름과 보내는 함수 (담당: 남길). 브라우저 화면에서 쓴다.
// DB에 흔적이 남지 않는 행동(보기 · 누르기 · 방문)만 events 테이블에 남긴다.
// 글 · 댓글 · 평가 · 메시지 · 매칭 · 좋아요 · 팔로우는 각 테이블에 이미 남으므로 이벤트로 또 남기지 않는다.
// 무엇을 왜 남기는지, 지표 계산 SQL: docs/METRICS.md
//
// 저장은 서버 주소 POST /api/events (app/api/events/route.ts)가 로그인한 본인 이름으로 한다.
// (준희 12/28) 로그인 안 한 방문자도 ANON_EVENTS(방문 · 로그인 팝업)는 남긴다. 사람 대신 브라우저마다 만든 임의 id(anon_id)로 센다.
//   모든 이벤트에 anon_id를 같이 보내서, 로그인한 뒤의 기록과 로그인 전 방문을 이을 수 있다 (가입 전환 계산용)
// 기록에 실패해도 화면 동작에는 영향이 없게 조용히 넘어간다.

import { createClient } from "@/lib/supabase/client";

/** 남기는 이벤트와 함께 남기는 정보 (이 목록에 없는 이름 · 칸은 서버가 버린다) */
export type EventProps = {
  /** 앱을 엶 (사람당 1시간에 한 번). source: 알림 메일 링크로 왔으면 "email", 아니면 "direct"
   *  standalone: 홈 화면에 설치한 앱으로 열었으면 true, 브라우저로 열었으면 false */
  app_visit: { source: "email" | "direct"; standalone: boolean };
  /** 새 글 쓰기 화면에 들어옴 (작품을 미리 골라서 들어왔으면 그 작품) */
  post_write_opened: { work_id?: string };
  /** 남의 글 상세를 엶 (내 글은 남기지 않음) */
  post_viewed: { post_id: string };
  /** 남의 스포일러 글에서 "스포일러 확인하기"를 누름 (댓글 스포일러는 남기지 않음) */
  spoiler_revealed: { post_id: string };
  /** 다른 사람 프로필을 봄 (내 프로필은 남기지 않음) */
  profile_viewed: { profile_id: string };
  /** "대화하기"를 누름. from: 어느 화면에서 눌렀는지 */
  chat_clicked: { match_id: string; from: "profile" | "match" };
  /** 오늘의 매칭 화면을 봄. match_count: 그때 보인 매칭 수 (0이면 아직 매칭 없음) */
  match_viewed: { match_count: number };
  /** 채팅을 열었는데 휴대폰 인증 화면이 나옴 */
  phone_verify_viewed: Record<string, never>;
  /** 휴대폰 인증을 마침 */
  phone_verify_completed: Record<string, never>;
  /** (준희 12/28) 로그인 팝업이 뜸. trigger: 무엇을 하려다 떴는지, next: 로그인 후 가려던 화면 */
  login_prompt_shown: { trigger: LoginTrigger; next: string };
  /** (준희 12/28) 첫 온보딩(닉네임 정하기)을 마침 = 가입 완료 */
  onboarding_completed: Record<string, never>;
  /** (준희 12/28) 매칭 시작하기를 끝까지 마치고 매칭이 켜짐 */
  match_started: Record<string, never>;
  /** (준희 12/28) 매칭 중지 */
  match_stopped: Record<string, never>;
};

/** 로그인 팝업이 뜬 이유. like: 좋아요 / comment: 댓글 / bookmark: 작품 즐겨찾기 · 고정
 *  link: 로그인이 필요한 화면으로 가는 링크(글쓰기, 프로필 · 채팅 탭, 매칭 시작하기 등)
 *  page: 화면을 열자마자 (로그인 안 하고 채팅 탭) / redirect: 주소를 직접 열어서 proxy가 홈으로 보냄 */
export type LoginTrigger = "like" | "comment" | "bookmark" | "link" | "page" | "redirect";

export type EventName = keyof EventProps;

/** 서버가 받아 주는 이벤트 이름과 칸 (route.ts가 이걸로 걸러 낸다) */
export const EVENT_FIELDS: { [K in EventName]: (keyof EventProps[K])[] } = {
  app_visit: ["source", "standalone"],
  post_write_opened: ["work_id"],
  post_viewed: ["post_id"],
  spoiler_revealed: ["post_id"],
  profile_viewed: ["profile_id"],
  chat_clicked: ["match_id", "from"],
  match_viewed: ["match_count"],
  phone_verify_viewed: [],
  phone_verify_completed: [],
  login_prompt_shown: ["trigger", "next"],
  onboarding_completed: [],
  match_started: [],
  match_stopped: [],
};

/** 로그인 안 해도 남기는 이벤트 (나머지는 로그인해야 하는 화면에서만 생긴다) */
export const ANON_EVENTS: EventName[] = ["app_visit", "login_prompt_shown"];

const ANON_ID_KEY = "bingo_anon_id";

/** 이 브라우저의 임의 id (처음 한 번 만들어 저장). 저장소를 못 쓰면 null */
export function getAnonId(): string | null {
  try {
    let id = localStorage.getItem(ANON_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(ANON_ID_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/** 이벤트 하나를 서버로 보낸다. 저장됐으면 true (로그인 안 했는데 ANON_EVENTS가 아님 · 실패면 false).
 *  keepalive: 링크를 눌러 화면이 바로 바뀌어도 보내던 요청이 끊기지 않게 한다 */
export async function sendEvent<K extends EventName>(name: K, properties: EventProps[K]): Promise<boolean> {
  try {
    // 홈 피드 · 게시판은 로그인 없이 보이므로, 로그인 안 했으면 ANON_EVENTS만 보낸다 (서버도 같은 기준으로 거절)
    if (!ANON_EVENTS.includes(name)) {
      const { data } = await createClient().auth.getSession();
      if (!data.session) return false;
    }
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, properties, anon_id: getAnonId() }),
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}
