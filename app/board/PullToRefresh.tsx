"use client";
// 아래로 당겨서 새로고침 + 자동 새로고침 (담당: 남길). 게시판 · 작품별 게시판 · 글 상세 · 홈에서 목록을 감싸서 쓴다.
//   <PullToRefresh><Suspense …>목록</Suspense></PullToRefresh>
// - 당겨서 새로고침: 화면 맨 위에서 손가락으로 아래로 당겼다 놓으면 서버에서 목록을 다시 받아온다 (router.refresh)
//   입력 중인 글 · 검색어 같은 화면 상태와 스크롤은 그대로 남는다 (서버 화면만 새로 그림)
// - 자동 새로고침(표시 없이): 다른 앱 · 탭에 갔다 돌아왔을 때, 또는 다른 화면에 갔다 이 화면으로 돌아왔을 때
//   마지막 새로고침에서 30초가 지났으면 한 번 다시 받아온다 → 그사이 다른 사람이 쓴 글 · 댓글, "N분 전" 시간이 맞춰진다
// - 내가 글 · 댓글을 쓰거나 지우면 app/board/actions.ts의 revalidatePath가 바로 반영하므로 여기서는 따로 안 한다
// 이 Next.js는 화면을 떠나도 숨겨 두므로(Activity), 이벤트 등록 · 브라우저 기본 당겨서 새로고침 끄기는
// 화면이 보일 때만 켜고 숨겨질 때 정리 함수에서 되돌린다.
import { useEffect, useEffectEvent, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";

const THRESHOLD = 64; // 이만큼(px) 당겼다 놓으면 새로고침
const MAX_PULL = 96; // 표시가 내려오는 최대 높이
const RESISTANCE = 0.5; // 손가락 움직임의 절반만 내려와서 고무줄처럼 느껴지게
const REFRESHING_HEIGHT = 44; // 새로고침 중 표시 높이
const AUTO_REFRESH_AFTER = 30 * 1000; // 자동 새로고침 간격 (너무 자주 서버를 부르지 않게)

/** 여기서 시작한 터치는 당겨서 새로고침으로 보지 않는다
 *  입력칸(안쪽 스크롤 · 글자 선택), 화면에 고정된 막대(하단 탭 nav · 댓글 입력창 form), 메뉴 · 확인 창 */
const IGNORE_SELECTOR =
  "textarea, input, select, [contenteditable='true'], form, nav, [role='menu'], [role='dialog'], [role='alertdialog'], [data-no-pull]";

export default function PullToRefresh({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [refreshing, startRefresh] = useTransition(); // 당겨서 새로고침: 다 받아올 때까지 빙글빙글 표시
  const [, startQuietRefresh] = useTransition(); // 자동 새로고침: 표시 없이
  const lastRefreshAt = useRef(0);

  const refresh = useEffectEvent((quiet: boolean) => {
    lastRefreshAt.current = Date.now();
    (quiet ? startQuietRefresh : startRefresh)(() => router.refresh());
  });
  const isRefreshing = useEffectEvent(() => refreshing);

  // 자동 새로고침: 화면이 다시 보일 때 (다른 화면에서 돌아옴 · 다른 앱/탭에서 돌아옴)
  useEffect(() => {
    const refreshIfStale = () => {
      if (Date.now() - lastRefreshAt.current > AUTO_REFRESH_AFTER) refresh(true);
    };
    // 처음 열 때는 방금 받아온 화면이므로 시각만 기록, 숨겨졌다 다시 보일 때(Activity)는 오래됐으면 새로고침
    if (lastRefreshAt.current === 0) lastRefreshAt.current = Date.now();
    else refreshIfStale();

    const onVisibility = () => {
      if (document.visibilityState === "visible") refreshIfStale();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // 당겨서 새로고침: 터치 따라가기
  useEffect(() => {
    // 휴대폰 브라우저(안드로이드 크롬)의 기본 당겨서 새로고침(페이지 전체 다시 불러오기)과 겹치지 않게 끈다
    const root = document.documentElement;
    const prevOverscroll = root.style.overscrollBehaviorY;
    root.style.overscrollBehaviorY = "contain";

    let tracking = false; // 맨 위에서 손가락 하나로 시작한 터치인지
    let decided = false; // 처음 조금 움직였을 때 "아래로 당기기"인지 정했는지
    let pulling = false;
    let startX = 0;
    let startY = 0;
    let current = 0;

    const setPullTo = (value: number) => {
      current = value;
      setPull(value);
    };
    const reset = () => {
      tracking = false;
      pulling = false;
      setDragging(false);
      setPullTo(0);
    };

    function onStart(e: TouchEvent) {
      const target = e.target instanceof Element ? e.target : null;
      tracking =
        e.touches.length === 1 && window.scrollY <= 0 && !isRefreshing() && !target?.closest(IGNORE_SELECTOR);
      if (!tracking) return;
      decided = false;
      pulling = false;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }

    function onMove(e: TouchEvent) {
      if (!tracking) return;
      if (e.touches.length !== 1) return reset(); // 두 손가락(확대)이면 취소
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!decided) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; // 살짝 누른 건 아직 판단 안 함
        decided = true;
        // 아래로, 세로로 움직였을 때만 (옆으로 넘기는 줄 · 위로 스크롤은 그대로 둔다)
        pulling = dy > 0 && Math.abs(dy) > Math.abs(dx) && window.scrollY <= 0;
        if (!pulling) {
          tracking = false;
          return;
        }
        setDragging(true);
      }

      if (dy <= 0) return setPullTo(0); // 다시 위로 올렸으면 표시를 거둔다
      if (e.cancelable) e.preventDefault(); // 당기는 동안 화면이 같이 끌려 내려가지 않게
      setPullTo(Math.min(MAX_PULL, dy * RESISTANCE));
    }

    function onEnd() {
      if (!tracking) return;
      const shouldRefresh = pulling && current >= THRESHOLD;
      reset();
      if (shouldRefresh) refresh(false);
    }

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false }); // preventDefault를 쓰려면 passive: false
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", reset);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", reset);
      root.style.overscrollBehaviorY = prevOverscroll;
      reset(); // 당기던 중에 화면이 숨겨져도 표시가 남지 않게
    };
  }, []);

  const height = refreshing ? REFRESHING_HEIGHT : pull;
  const ready = pull >= THRESHOLD;

  return (
    <>
      {/* 당기는 만큼 내려오는 표시. 손을 떼면 부드럽게 접힌다 */}
      <div
        aria-hidden
        className={`flex items-end justify-center overflow-hidden ${dragging ? "" : "transition-[height] duration-200"}`}
        style={{ height }}
      >
        <span className="flex h-11 shrink-0 items-center">
          <svg
            viewBox="0 0 24 24"
            className={`h-5 w-5 ${refreshing ? "animate-spin text-zinc-500" : ready ? "text-foreground" : "text-zinc-400"}`}
            style={refreshing ? undefined : { transform: `rotate(${pull * 4}deg)`, opacity: Math.min(1, pull / THRESHOLD) }}
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
          >
            <path d="M12 3a9 9 0 1 0 9 9" />
          </svg>
        </span>
      </div>
      <p role="status" className="sr-only">
        {refreshing ? "새로고침 중" : ""}
      </p>
      {children}
    </>
  );
}
