// 알림 조회 (담당: 하연). 보안 규칙(RLS)상 받는 본인 알림만 보인다.
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Notification } from "@/lib/types";
import type { NotificationView } from "@/lib/notifications/text";

/** 한 번에 보여 줄 최근 알림 수 */
export const NOTIFICATION_LIMIT = 50;

export type NotificationItem = Notification &
  NotificationView & {
    actor_avatar_url: string | null;
  };

type Row = Notification & {
  actor: { nickname: string | null; avatar_url: string | null } | null;
  post: { work: { title: string } | null } | null;
};

/** 지금 로그인한 사람의 최근 알림 (최신순). 로그인 안 했으면 null */
export async function getMyNotifications(): Promise<NotificationItem[] | null> {
  // 로그인 쿠키 · 현재 시각을 쓰므로 실제 요청 때만 실행 (cacheComponents 규칙)
  await connection();
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const myId = claims?.claims?.sub;
  if (!myId) return null;

  const { data, error } = await supabase
    .from("notifications")
    .select(
      `id, user_id, type, actor_id, post_id, match_id, question_id, read_at, emailed_at, created_at,
      actor:profiles!notifications_actor_id_fkey(nickname, avatar_url),
      post:posts(work:works(title))`,
    )
    .eq("user_id", myId)
    .order("created_at", { ascending: false })
    .limit(NOTIFICATION_LIMIT)
    .overrideTypes<Row[], { merge: false }>();
  if (error) throw error;

  return data.map(({ actor, post, ...n }) => ({
    ...n,
    actor_nickname: actor?.nickname ?? null,
    actor_avatar_url: actor?.avatar_url ?? null,
    work_title: post?.work?.title ?? null,
  }));
}
