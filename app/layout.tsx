import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { RouteMemory } from "@/components/BackHeader";
import BottomTab, { TabBar } from "@/components/BottomTab";
import DevPresence from "@/components/DevPresence";
import LoginSheet from "@/components/LoginSheet";
import VisitTracker from "@/components/VisitTracker";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BINGO",
  description: "같은 작품, 다른 관점을 나누는 감상 공유",
};

// 공통 레이아웃 (담당: 준희): 모바일 폭 가운데 정렬 + 하단 탭
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <div className="mx-auto min-h-screen max-w-md pb-16">{children}</div>
        <Suspense fallback={<TabBar />}>
          <BottomTab />
        </Suspense>
        {/* (남길 추가) 앱 방문 기록 app_visit: 사람당 1시간에 한 번, 리텐션 계산용 (components/VisitTracker.tsx, docs/METRICS.md) */}
        {/* 지금 주소(usePathname)를 읽으므로 <Suspense> 안에 둔다 (밖에 두면 빌드 시 미리 그리기 오류) */}
        <Suspense fallback={null}>
          <VisitTracker />
        </Suspense>
        {/* 바로 전 화면 기억: 위쪽 막대의 ← 가 정해진 화면(예: 홈)으로 돌아갈 때 쓴다 (components/BackHeader.tsx) */}
        <Suspense fallback={null}>
          <RouteMemory />
        </Suspense>
        {/* 로그인 팝업: 로그인 안 한 사람이 좋아요 · 댓글 · 글쓰기 등을 누르면 화면 위에 뜬다 (components/LoginSheet.tsx) */}
        <Suspense fallback={null}>
          <LoginSheet />
        </Suspense>
        {/* 개발 중 배지: npm run dev에서만 보인다 (components/DevPresence.tsx) */}
        {process.env.NODE_ENV === "development" && <DevPresence />}
      </body>
    </html>
  );
}
