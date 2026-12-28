// 행동 로그(이벤트) 이름과 보내는 함수 (담당: 남길). 브라우저 화면에서 쓴다.
// DB에 흔적이 남지 않는 행동(보기 · 누르기 · 방문)만 events 테이블에 남긴다.
// 글 · 댓글 · 평가 · 메시지 · 매칭 · 좋아요 · 팔로우는 각 테이블에 이미 남으므로 이벤트로 또 남기지 않는다.
// 무엇을 왜 남기는지, 지표 계산 SQL: docs/METRICS.md
//
// 저장은 서버 주소 POST /api/events (app/api/events/route.ts)가 로그인한 본인 이름으로 한다.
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
};

export type EventName = keyof EventProps;

/** 서버가 받아 주는 이벤트 이름과 칸 (route.ts가 이걸로 걸러 낸다) */
export const EVENT_FIELDS: { [K in EventName]: (keyof EventProps[K])[] } = {
  app_visit: ["source", "standalone"],
  post_write_opened: ["work_id"],
  post_viewed: ["post_id"],
  profile_viewed: ["profile_id"],
  chat_clicked: ["match_id", "from"],
  match_viewed: ["match_count"],
  phone_verify_viewed: [],
  phone_verify_completed: [],
};

/** 이벤트 하나를 서버로 보낸다. 저장됐으면 true (로그인 안 함 · 실패면 false).
 *  keepalive: 링크를 눌러 화면이 바로 바뀌어도 보내던 요청이 끊기지 않게 한다 */
export async function sendEvent<K extends EventName>(name: K, properties: EventProps[K]): Promise<boolean> {
  try {
    // (준희 12/28) 홈 피드 · 게시판은 로그인 없이 보이므로, 로그인 안 했으면 보내지 않는다 (서버가 어차피 401로 거절)
    const { data } = await createClient().auth.getSession();
    if (!data.session) return false;
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, properties }),
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}
