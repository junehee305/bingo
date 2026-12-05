import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import BottomTab, { TabBar } from "@/components/BottomTab";
import DevPresence from "@/components/DevPresence";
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
        {/* 개발 중 배지: npm run dev에서만 보인다 (components/DevPresence.tsx) */}
        {process.env.NODE_ENV === "development" && <DevPresence />}
      </body>
    </html>
  );
}
