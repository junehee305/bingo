// 가입 환영 메일 (담당: 준희, 12/12) — 서버 전용. 온보딩을 마치면 한 번 보낸다 (POST /api/welcome ← app/onboarding/Done.tsx).
// 첫 메일을 받은편지함에서 확인하게 해서, 스팸함에 있으면 "스팸 아님"을 누르게 하려는 목적도 있다
// (한 번 누르면 Gmail이 그 사람에게는 다음 알림 메일부터 받은편지함으로 넣는다).
// 메일 계정: .env.local · Vercel 환경 변수의 GMAIL_USER, GMAIL_APP_PASSWORD (하루 1번 알림 메일 lib/notifications/digest.ts와 같은 계정)
import nodemailer from "nodemailer";

export async function sendWelcomeMail({ to, nickname, siteUrl }: { to: string; nickname: string; siteUrl: string }) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("GMAIL_USER · GMAIL_APP_PASSWORD가 설정되지 않았어요 (.env.local · Vercel 환경 변수)");

  const transporter = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  await transporter.sendMail({
    from: `BINGO <${user}>`,
    to,
    subject: "[BINGO] 가입을 환영해요",
    text: [
      `${nickname}님, BINGO에 오신 걸 환영해요!`,
      "",
      "매일 오후 6시에 나와 잘 맞는 대화 상대를 이어 드려요.",
      "매칭 · 채팅 알림은 이 주소로 보내 드릴게요.",
      "",
      "이 메일이 스팸함에 있었다면 '스팸 아님'을 눌러 주세요. 그래야 알림을 놓치지 않아요.",
      "",
      `BINGO 열기: ${siteUrl}`,
    ].join("\n"),
    html: welcomeHtml(nickname, siteUrl),
  });
}

/** 메일 화면 (메일 앱마다 CSS 지원이 달라서 표 · 인라인 스타일로 단순하게, digest.ts와 같은 모양) */
function welcomeHtml(nickname: string, siteUrl: string) {
  return `<!doctype html>
<html lang="ko"><body style="margin:0;padding:24px;background:#f4f4f5;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#18181b;">
  <table role="presentation" width="100%" style="max-width:420px;margin:0 auto;background:#ffffff;border-radius:16px;padding:24px;">
    <tr><td>
      <p style="margin:0 0 4px;font-size:20px;font-weight:800;">BINGO</p>
      <p style="margin:0 0 16px;font-size:15px;"><b>${escapeHtml(nickname)}</b>님, 가입을 환영해요!</p>
      <p style="margin:0 0 8px;font-size:14px;line-height:1.6;">매일 오후 6시에 나와 잘 맞는 대화 상대를 이어 드려요.<br>매칭 · 채팅 알림은 이 주소로 보내 드릴게요.</p>
      <p style="margin:0 0 20px;font-size:13px;line-height:1.6;color:#71717a;">이 메일이 스팸함에 있었다면 <b>'스팸 아님'</b>을 눌러 주세요. 그래야 알림을 놓치지 않아요.</p>
      <a href="${escapeHtml(siteUrl)}" style="display:block;text-align:center;background:#18181b;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px;border-radius:10px;">BINGO 열기</a>
    </td></tr>
  </table>
</body></html>`;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
