// 문의 메일 (담당: 남길) — 서버 전용. app/contact/actions.ts의 sendContact가 부른다.
// 서비스 메일(GMAIL_USER)이 자기 자신에게 보낸다. 알림 메일(digest.ts · chatMail.ts · welcome.ts)과 같은 계정이다.
// 답장: Reply-To를 문의한 사람으로 두지만, 보낸 사람과 받는 사람이 같은 메일이라 Gmail의 답장 버튼이
//       서비스 메일을 가리킬 수 있다. 그래서 본문에도 이메일 주소와 "답장 쓰기" 링크를 넣는다.
import nodemailer from "nodemailer";
import { SITE_URL } from "@/lib/siteUrl";

type Contact = { kind: string; content: string; userId: string; nickname: string; email: string | null };

export async function sendContactMail({ kind, content, userId, nickname, email }: Contact) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("GMAIL_USER · GMAIL_APP_PASSWORD가 설정되지 않았어요 (.env.local · Vercel 환경 변수)");

  const profile = `${SITE_URL}/profile/${userId}`;
  const reply = email && `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`[BINGO] ${kind}에 대한 답변`)}`;
  // 제목이 같으면 Gmail이 서로 다른 문의를 한 묶음으로 합칠 수 있어서 내용 앞부분을 넣는다
  const oneLine = content.replace(/\s+/g, " ");
  const summary = oneLine.length > 30 ? `${oneLine.slice(0, 30)}…` : oneLine;

  const transporter = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  await transporter.sendMail({
    from: `BINGO 문의 <${user}>`,
    to: user,
    replyTo: email ?? undefined,
    subject: `[BINGO ${kind}] ${summary}`,
    text: [content, "", "---", `종류: ${kind}`, `닉네임: ${nickname}`, `이메일: ${email ?? "없음"}`, `프로필: ${profile}`].join("\n"),
    html: `<!doctype html>
<html lang="ko"><body style="margin:0;padding:24px;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#18181b;font-size:14px;line-height:1.6;">
  <p style="margin:0 0 16px;white-space:pre-wrap;">${escapeHtml(content)}</p>
  <hr style="border:0;border-top:1px solid #e4e4e7;">
  <p style="margin:16px 0 0;">종류: ${escapeHtml(kind)}<br>닉네임: <a href="${escapeHtml(profile)}">${escapeHtml(nickname)}</a><br>이메일: ${escapeHtml(email ?? "없음")}</p>
  ${reply ? `<p style="margin:12px 0 0;"><a href="${escapeHtml(reply)}">답장 쓰기</a></p>` : ""}
</body></html>`,
  });
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
