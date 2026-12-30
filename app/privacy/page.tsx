import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "개인정보처리방침 · BINGO" };

// 개인정보처리방침 (담당: 준희) — 로그인 없이 열린다 (lib/supabase/proxy.ts의 isPublicPath)
// 구글 OAuth 앱 게시에 필요한 공개 페이지이기도 하다. 수집 항목·외부 서비스가 바뀌면 이 페이지도 같이 고친다.
const UPDATED_AT = "2026년 12월 30일";
const CONTACT_EMAIL = "nmon.global@gmail.com";

export default function PrivacyPage() {
  return (
    <main className="px-4 py-8 text-sm leading-relaxed">
      <Link href="/login" className="tap-text text-xs text-zinc-500">
        ← BINGO
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">개인정보처리방침</h1>
      <p className="mt-1 text-xs text-zinc-500">최종 수정일: {UPDATED_AT}</p>

      <p className="mt-6">
        BINGO(이하 &quot;서비스&quot;)는 같은 작품을 본 사람끼리 감상을 나누는 서비스입니다. 서비스를 운영하는 데 꼭
        필요한 정보만 모으고, 아래 목적 밖으로는 쓰지 않습니다.
      </p>

      <Section title="1. 모으는 정보">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>가입 정보:</b> 이메일 주소. 구글로 가입하면 구글 계정의 이메일, 이름, 프로필 사진 주소를 함께 받습니다. 이름과 프로필 사진은 로그인 처리에만 남고, 다른 사용자에게 보이는 닉네임과 프로필 사진으로는 쓰지 않습니다.
          </li>
          <li>
            <b>휴대폰 번호:</b> 채팅을 처음 이용할 때 문자 인증을 위해 받습니다. 채팅을 쓰지 않으면 받지 않습니다.
          </li>
          <li>
            <b>직접 입력한 정보:</b> 닉네임, 취향 소개글, 본 작품과 평가, 게시글, 댓글, 채팅 메시지, 즐겨찾기한 작품
          </li>
          <li>
            <b>문의 내용:</b> 문의하기로 보낸 내용. 답변을 위해 닉네임, 이메일 주소와 함께 서비스 메일함으로 받습니다.
          </li>
          <li>
            <b>서비스 이용 기록:</b> 매칭 기록, 접속과 화면 이용 기록(서비스 개선을 위한 통계용)
          </li>
        </ul>
        <p className="mt-2">비밀번호는 서비스가 직접 보관하지 않고, 인증 서비스(Supabase)가 암호화해서 관리합니다.</p>
      </Section>

      <Section title="2. 쓰는 목적">
        <ul className="list-disc space-y-1 pl-5">
          <li>로그인과 계정 관리</li>
          <li>게시판, 댓글, 프로필, 채팅 등 서비스 기능 제공</li>
          <li>휴대폰 번호 확인을 통한 채팅 이용자 관리, 안전한 대화 환경 유지</li>
          <li>비슷하거나 다른 관점을 가진 사람과의 매칭, 매칭 소개 문장 만들기</li>
          <li>새 메시지와 매칭 알림 이메일 보내기</li>
          <li>문의 확인과 답변</li>
          <li>오류 확인과 서비스 개선을 위한 통계</li>
        </ul>
      </Section>

      <Section title="3. AI 기능과 외부 전송">
        <p>
          매칭과 소개 문장을 만들 때 Anthropic의 AI(Claude)를 씁니다. 이때 <b>취향 소개글, 평가한 작품의 제목과 평가,
          게시글 일부(글마다 200자까지)</b>가 Anthropic으로 전송됩니다. 채팅 메시지, 이메일 주소, 휴대폰 번호, 이름은 보내지
          않습니다.
        </p>
        <p className="mt-2">Anthropic은 상용 API 약관에 따라 API로 받은 내용을 기본적으로 AI 학습에 쓰지 않습니다.</p>
      </Section>

      <Section title="4. 처리를 맡기는 곳">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b>Supabase:</b> 데이터 저장, 로그인 처리
          </li>
          <li>
            <b>Vercel:</b> 웹사이트 운영(호스팅)
          </li>
          <li>
            <b>Twilio(미국):</b> 인증번호 문자 발송 (휴대폰 번호와 인증번호 문자 내용이 전송됨)
          </li>
          <li>
            <b>Anthropic:</b> AI 매칭과 소개 문장 (위 3번)
          </li>
          <li>
            <b>Google:</b> 구글 로그인, 알림 이메일 발송과 문의 접수(Gmail)
          </li>
          <li>
            <b>카카오, TMDB:</b> 작품 검색 (검색어만 전송되고 개인정보는 보내지 않음)
          </li>
        </ul>
      </Section>

      <Section title="5. 다른 사용자에게 보이는 정보">
        <p>
          게시글과 댓글, 그리고 글쓴이의 닉네임, 프로필 사진, 그 작품에 남긴 평가는 로그인하지 않은 방문자를 포함해
          누구에게나 보입니다. 취향 소개글, 본 작품과 평가 목록(프로필)은 로그인한 다른 사용자에게만 보입니다. 채팅
          메시지는 그 대화방의 두 사람에게만 보입니다. 이메일 주소와 휴대폰 번호는 다른 사용자에게 보이지 않습니다.
        </p>
      </Section>

      <Section title="6. 보관 기간과 삭제">
        <p>
          휴대폰 번호와 채팅 메시지를 포함한 정보는 탈퇴할 때까지 보관합니다. 탈퇴나 정보 삭제를 원하면 아래 이메일로 요청해 주세요. 요청을 받으면 계정과
          작성한 내용을 지체 없이 삭제합니다.
        </p>
      </Section>

      <Section title="7. 문의">
        <p>
          개인정보 관련 문의: <a href={`mailto:${CONTACT_EMAIL}`} className="tap-text underline">{CONTACT_EMAIL}</a>
        </p>
        <p className="mt-2">이 방침이 바뀌면 이 페이지에 최종 수정일과 함께 알립니다.</p>
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}
