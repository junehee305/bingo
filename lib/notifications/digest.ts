// 하루 1번 알림 메일 (담당: 하연) — 서버 전용.
// 매일 오후 6시 매칭(app/api/match/route.ts)이 끝난 뒤 이어서 부른다. 예비로 app/api/notify-digest(오후 7시대)도 부른다.
// 1. 아직 안 읽었고 메일로도 안 알린 알림(read_at · emailed_at이 빈 것)을 사람별로 모은다
// 2. 사람마다 "읽지 않은 알림 N개" 메일 1통 + [BINGO에서 보기] 링크 (→ /notifications)
// 3. 보낸 알림에 emailed_at을 채운다 (같은 알림은 메일이 두 번 가지 않는다)
// 메일은 Gmail로 보낸다: .env.local · Vercel 환경 변수의 GMAIL_USER, GMAIL_APP_PASSWORD (앱 비밀번호)
// 받는 사람 이메일은 profiles에 없어서 서비스 키로 로그인 계정(auth.users)에서 읽는다.
import nodemailer from "nodemailer";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Notification } from "@/lib/types";
import { notificationText, type NotificationView } from "./text";

/** 메일 본문에 보여 줄 알림 줄 수 (나머지는 "외 N개") */
const MAX_LINES = 5;

export type DigestResult = { users: number; sent: number; skipped: number; failed: number };

type Row = Pick<Notification, "id" | "user_id" | "type" | "post_id" | "match_id" | "question_id" | "created_at"> & {
  actor: { nickname: string | null } | null;
  post: { work: { title: string } | null } | null;
};

/**
 * matchMail: (준희 추가) 오후 6시 매칭 · 관리자 매칭 버튼 뒤에 보낼 때. 매칭 알림이 있는 사람은 제목 · 첫 줄을 "오늘의 매칭이 도착했어요"로,
 *            버튼은 오늘의 매칭 화면(/match)으로. 다른 읽지 않은 알림은 아래에 "외 읽지 않은 알림 N건"으로 같이 담는다.
 *            (그 사람에게 매칭 알림이 없으면 보통 메일과 같다)
 * onlyUsers: 이 사람들에게만 보낸다 (준희 추가: 관리자 "지금 매칭 돌리기"로 새로 매칭된 사람에게 바로 알릴 때).
 *            그 사람의 다른 읽지 않은 알림도 같은 메일에 같이 담고, 보낸 알림은 emailed_at이 채워져 오후 6시에 또 가지 않는다.
 */
export async function sendDailyDigest(
  origin: string,
  { dry = false, onlyUsers, matchMail = false }: { dry?: boolean; onlyUsers?: string[]; matchMail?: boolean } = {},
): Promise<DigestResult> {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("GMAIL_USER · GMAIL_APP_PASSWORD가 설정되지 않았어요 (.env.local · Vercel 환경 변수)");

  if (onlyUsers && onlyUsers.length === 0) return { users: 0, sent: 0, skipped: 0, failed: 0 };

  const supabase = createAdminClient();
  let query = supabase
    .from("notifications")
    .select(
      `id, user_id, type, post_id, match_id, question_id, created_at,
      actor:profiles!notifications_actor_id_fkey(nickname),
      post:posts(work:works(title))`,
    )
    .is("read_at", null)
    .is("emailed_at", null);
  if (onlyUsers) query = query.in("user_id", onlyUsers);
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .overrideTypes<Row[], { merge: false }>();
  if (error) throw error;

  // 사람별로 모으기 (최신순 유지)
  const byUser = new Map<string, Row[]>();
  for (const row of data) byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row]);

  const result: DigestResult = { users: byUser.size, sent: 0, skipped: 0, failed: 0 };
  if (dry || byUser.size === 0) return result;

  const transporter = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  // (남길 추가) ?from=email: 메일 링크로 들어온 방문을 따로 센다 (components/VisitTracker.tsx의 app_visit source)
  const link = `${origin}/notifications?from=email`;

  for (const [userId, rows] of byUser) {
    const ids = rows.map((r) => r.id);
    try {
      const { data: account } = await supabase.auth.admin.getUserById(userId);
      const email = account?.user?.email;

      // 메일 주소가 없거나 예시 주소(테스트 계정)면 보내지 않고 "알린 것"으로만 표시 → 매일 다시 시도하지 않게
      if (email && !email.endsWith("@example.com") && matchMail && rows.some((r) => r.type === "match")) {
        const others = rows.filter((r) => r.type !== "match");
        const lines = others.slice(0, MAX_LINES).map((r) => notificationText(toView(r)));
        const more = others.length - lines.length;
        const matchLink = `${origin}/match?from=email`;
        await transporter.sendMail({
          from: `BINGO <${user}>`,
          to: email,
          subject: "[BINGO] 오늘의 매칭이 도착했어요",
          text: [
            "오늘의 매칭이 도착했어요. 어떤 분과 이어졌는지 확인해 보세요.",
            "",
            `매칭 확인하기: ${matchLink}`,
            ...(others.length > 0
              ? ["", `외 읽지 않은 알림 ${others.length}건`, ...lines.map((l) => `- ${l}`), ...(more > 0 ? [`그리고 ${more}건 더`] : [])]
              : []),
          ].join("\n"),
          html: matchHtml(others.length, lines, more, matchLink),
        });
        result.sent++;
      } else if (email && !email.endsWith("@example.com")) {
        const lines = rows.slice(0, MAX_LINES).map((r) => notificationText(toView(r)));
        const more = rows.length - lines.length;
        await transporter.sendMail({
          from: `BINGO <${user}>`,
          to: email,
          subject: `BINGO에 읽지 않은 알림 ${rows.length}개가 있어요`,
          text: [
            `읽지 않은 알림 ${rows.length}개가 있어요.`,
            "",
            ...lines.map((l) => `- ${l}`),
            ...(more > 0 ? [`외 ${more}개`] : []),
            "",
            `BINGO에서 보기: ${link}`,
          ].join("\n"),
          html: digestHtml(rows.length, lines, more, link),
        });
        result.sent++;
      } else {
        result.skipped++;
      }

      const { error: updateError } = await supabase
        .from("notifications")
        .update({ emailed_at: new Date().toISOString() })
        .in("id", ids);
      if (updateError) throw updateError;
    } catch (e) {
      // 한 사람이 실패해도 나머지 사람에게는 계속 보낸다 (실패한 사람은 다음 날 다시 시도)
      console.error("[notify-digest]", userId, e);
      result.failed++;
    }
  }
  return result;
}

function toView(r: Row): NotificationView {
  return {
    type: r.type,
    post_id: r.post_id,
    match_id: r.match_id,
    question_id: r.question_id,
    actor_nickname: r.actor?.nickname ?? null,
    work_title: r.post?.work?.title ?? null,
  };
}

/** 메일 화면 (메일 앱마다 CSS 지원이 달라서 표 · 인라인 스타일로 단순하게) */
function digestHtml(total: number, lines: string[], more: number, link: string) {
  const items = lines
    .map((l) => `<li style="margin:0 0 8px;">${escapeHtml(l)}</li>`)
    .join("");
  return `<!doctype html>
<html lang="ko"><body style="margin:0;padding:24px;background:#f4f4f5;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#18181b;">
  <table role="presentation" width="100%" style="max-width:420px;margin:0 auto;background:#ffffff;border-radius:16px;padding:24px;">
    <tr><td>
      <p style="margin:0 0 4px;font-size:20px;font-weight:800;">BINGO</p>
      <p style="margin:0 0 20px;font-size:15px;">읽지 않은 알림 <b>${total}개</b>가 있어요.</p>
      <ul style="margin:0 0 ${more > 0 ? "4px" : "20px"};padding-left:18px;font-size:14px;line-height:1.5;">${items}</ul>
      ${more > 0 ? `<p style="margin:0 0 20px;font-size:13px;color:#71717a;">외 ${more}개</p>` : ""}
      <a href="${escapeHtml(link)}" style="display:block;text-align:center;background:#18181b;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px;border-radius:10px;">BINGO에서 보기</a>
      <p style="margin:16px 0 0;font-size:11px;color:#a1a1aa;">하루 한 번, 읽지 않은 알림이 있을 때만 보내요.</p>
    </td></tr>
  </table>
</body></html>`;
}

/** (준희 추가) 매칭 메일 화면: 매칭 안내 + 버튼, 다른 읽지 않은 알림이 있으면 아래에 작게 */
function matchHtml(otherTotal: number, lines: string[], more: number, link: string) {
  const items = lines.map((l) => `<li style="margin:0 0 6px;">${escapeHtml(l)}</li>`).join("");
  return `<!doctype html>
<html lang="ko"><body style="margin:0;padding:24px;background:#f4f4f5;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#18181b;">
  <table role="presentation" width="100%" style="max-width:420px;margin:0 auto;background:#ffffff;border-radius:16px;padding:24px;">
    <tr><td>
      <p style="margin:0 0 4px;font-size:20px;font-weight:800;">BINGO</p>
      <p style="margin:0 0 6px;font-size:16px;font-weight:700;">오늘의 매칭이 도착했어요</p>
      <p style="margin:0 0 20px;font-size:14px;color:#52525b;">어떤 분과 이어졌는지 확인해 보세요.</p>
      <a href="${escapeHtml(link)}" style="display:block;text-align:center;background:#18181b;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px;border-radius:10px;">매칭 확인하기</a>
      ${
        otherTotal > 0
          ? `<p style="margin:24px 0 8px;font-size:13px;font-weight:600;">외 읽지 않은 알림 ${otherTotal}건</p>
      <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.5;color:#52525b;">${items}</ul>
      ${more > 0 ? `<p style="margin:4px 0 0;font-size:12px;color:#71717a;">그리고 ${more}건 더</p>` : ""}`
          : ""
      }
    </td></tr>
  </table>
</body></html>`;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
