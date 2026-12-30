// 알림 문구 · 이동할 주소 (담당: 하연). 알림 화면(app/notifications)과 하루 1번 메일(digest.ts)이 같이 쓴다.
import type { NotificationType } from "@/lib/types";

/** 문구를 만드는 데 필요한 알림 정보 (상대 닉네임 · 글의 작품 제목은 조회해서 채운다) */
export type NotificationView = {
  type: NotificationType;
  post_id: string | null;
  match_id: string | null;
  question_id?: string | null; // (하연 추가) 오늘의 질문 답글 알림
  actor_nickname: string | null;
  work_title: string | null;
};

export function notificationText(n: NotificationView): string {
  const name = n.actor_nickname ?? "누군가";
  switch (n.type) {
    case "comment":
      return `${name}님이 회원님의 글에 댓글을 남겼어요`;
    case "reply": // (남길 추가) 내 댓글에 답글
      return `${name}님이 회원님의 댓글에 답글을 남겼어요`;
    case "question_reply": // (하연 추가) 오늘의 질문 내 댓글에 답글
      return `${name}님이 오늘의 질문에 남긴 회원님의 댓글에 답글을 달았어요`;
    case "favorite_post":
      return n.work_title
        ? `즐겨찾기한 '${n.work_title}'에 ${name}님의 새 글이 올라왔어요`
        : `즐겨찾기한 작품에 ${name}님의 새 글이 올라왔어요`;
    case "match":
      return "오늘의 매칭이 도착했어요";
    case "chat":
      return `${name}님이 대화를 시작했어요`;
  }
}

/** 알림을 누르면 갈 주소 */
export function notificationHref(n: Pick<NotificationView, "type" | "post_id" | "match_id" | "question_id">): string {
  switch (n.type) {
    case "comment":
    case "reply":
    case "favorite_post":
      return n.post_id ? `/board/${n.post_id}` : "/board";
    case "question_reply":
      return n.question_id ? `/question/${n.question_id}` : "/?sort=question";
    case "match":
      return "/match";
    case "chat":
      return n.match_id ? `/chat/${n.match_id}` : "/chat";
  }
}
