// 새 채팅 메일 (담당: 준희, 12/12) — 서버 전용. app/chat/actions.ts의 sendMessage가 저장 직후 after()로 부른다.
// 메일 폭탄을 막는 규칙:
// - 상대가 지금 이 방 화면을 보고 있으면 보내지 않는다 (partnerInRoom: 보내는 사람 화면이 실시간 presence로 확인, app/chat/[matchId]/ChatRoom.tsx)
//   방에 있으면 메시지가 바로 보이고 읽음 표시(chat_reads)도 바로 남는다
// - 방에 없으면 이번 턴에 처음 보내는 메시지에만 보낸다 = 상대가 마지막으로 읽은 뒤 내가 먼저 보낸 메시지가 없을 때 → 읽기 전까지 방마다 1통
// - 상대가 나를 차단했거나, 메일 주소가 없거나 예시 주소(테스트 계정)면 보내지 않는다
// - (남길 추가) 상대가 휴대폰 인증 전이면 메시지 내용은 빼고 보낸다 (인증한 사람만 메시지를 읽을 수 있어서)
// 보낸 뒤에는 이 방의 아직 메일로 안 알린 채팅 알림에 emailed_at을 채운다 → 오후 6시 묶음 메일(digest.ts)에 다시 안 나온다
// 메일 계정: .env.local · Vercel 환경 변수의 GMAIL_USER, GMAIL_APP_PASSWORD (digest.ts와 같은 계정)
import nodemailer from "nodemailer";
import { createAdminClient } from "@/lib/supabase/admin";
import { SITE_URL } from "@/lib/siteUrl";

const PREVIEW_MAX = 60;
/** 휴대폰 인증 전인 사람에게 메시지 내용 대신 보여 주는 말 */
const LOCKED = "휴대폰 인증을 하면 메시지를 볼 수 있어요.";

type Sent = { matchId: string; messageId: string; senderId: string; content: string; createdAt: string; partnerInRoom: boolean };

export async function mailNewChat(msg: Sent): Promise<"sent" | "skipped"> {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return "skipped";

  if (msg.partnerInRoom) return "skipped";

  const supabase = createAdminClient();
  const { data: match } = await supabase
    .from("matches")
    .select("user_a, user_b")
    .eq("id", msg.matchId)
    .maybeSingle<{ user_a: string; user_b: string }>();
  if (!match) return "skipped";
  const receiverId = match.user_a === msg.senderId ? match.user_b : match.user_a;

  // 상대가 나를 차단 중이면 보내지 않는다
  const { count: blocked } = await supabase
    .from("user_blocks")
    .select("blocker_id", { count: "exact", head: true })
    .eq("blocker_id", receiverId)
    .eq("blocked_id", msg.senderId)
    .is("unblocked_at", null);
  if (blocked) return "skipped";

  const { data: read } = await supabase
    .from("chat_reads")
    .select("last_read_at")
    .eq("user_id", receiverId)
    .eq("match_id", msg.matchId)
    .maybeSingle<{ last_read_at: string }>();
  const lastRead = read?.last_read_at ?? null;

  // 마지막으로 읽은 뒤 내가 먼저 보낸 메시지가 있으면 그때 메일로 알렸으니 이번엔 안 보냄
  let earlier = supabase
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("match_id", msg.matchId)
    .eq("sender_id", msg.senderId)
    .neq("id", msg.messageId)
    .lte("created_at", msg.createdAt);
  if (lastRead) earlier = earlier.gt("created_at", lastRead);
  const { count: unreadBefore } = await earlier;
  if (unreadBefore) return "skipped";

  const { data: account } = await supabase.auth.admin.getUserById(receiverId);
  const email = account?.user?.email;
  if (!email || email.endsWith("@example.com")) return "skipped";

  const { data: sender } = await supabase
    .from("profiles")
    .select("nickname")
    .eq("id", msg.senderId)
    .maybeSingle<{ nickname: string | null }>();
  const name = sender?.nickname ?? "누군가";
  const verified = !!account.user?.phone && !!account.user.phone_confirmed_at;
  const preview = !verified ? null : msg.content.length > PREVIEW_MAX ? `${msg.content.slice(0, PREVIEW_MAX)}…` : msg.content;
  // ?from=email: 메일 링크로 들어온 방문을 따로 센다 (components/VisitTracker.tsx)
  const link = `${SITE_URL}/chat/${msg.matchId}?from=email`;

  const transporter = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  await transporter.sendMail({
    from: `BINGO <${user}>`,
    to: email,
    subject: `[BINGO] ${name}님이 채팅을 보냈어요`,
    text: [`${name}님이 채팅을 보냈어요.`, "", preview === null ? LOCKED : `"${preview}"`, "", `답장하기: ${link}`].join("\n"),
    html: chatHtml(name, preview ?? LOCKED, link),
  });

  // 이 방의 첫 메시지 알림(DB 트리거가 만든 것)이 오후 6시 묶음 메일에 또 나오지 않게
  await supabase
    .from("notifications")
    .update({ emailed_at: new Date().toISOString() })
    .eq("user_id", receiverId)
    .eq("match_id", msg.matchId)
    .eq("type", "chat")
    .is("emailed_at", null);

  return "sent";
}

/** 메일 화면 (digest.ts · welcome.ts와 같은 모양) */
function chatHtml(name: string, preview: string, link: string) {
  return `<!doctype html>
<html lang="ko"><body style="margin:0;padding:24px;background:#f4f4f5;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#18181b;">
  <table role="presentation" width="100%" style="max-width:420px;margin:0 auto;background:#ffffff;border-radius:16px;padding:24px;">
    <tr><td>
      <p style="margin:0 0 4px;font-size:20px;font-weight:800;">BINGO</p>
      <p style="margin:0 0 16px;font-size:15px;"><b>${escapeHtml(name)}</b>님이 채팅을 보냈어요.</p>
      <p style="margin:0 0 20px;padding:12px 14px;background:#f4f4f5;border-radius:12px;font-size:14px;line-height:1.5;">${escapeHtml(preview)}</p>
      <a href="${escapeHtml(link)}" style="display:block;text-align:center;background:#18181b;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px;border-radius:10px;">답장하기</a>
      <p style="margin:16px 0 0;font-size:11px;color:#a1a1aa;">읽기 전까지는 대화방마다 한 번만 보내요.</p>
    </td></tr>
  </table>
</body></html>`;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
