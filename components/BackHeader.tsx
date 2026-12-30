"use client";
// 뒤로 가기 + 제목이 있는 위쪽 막대 (담당: 준희)
// 사용: <BackHeader title="작품 게시판" />
// 오른쪽 끝에 버튼을 두려면: <BackHeader title="대화" right={<메뉴 />} /> (남길 추가: 채팅 · 프로필 ⋮ 메뉴)
// 정해진 화면으로 돌아가야 하면: <BackHeader title="홈" backHref="/" />
//   바로 전 화면이 backHref면 브라우저 뒤로 가기(스크롤 위치 유지), 아니면 backHref로 이동한다
import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

/** 바로 전 화면 · 지금 화면 주소 (탭마다 따로, RouteMemory가 저장) */
const PREV_KEY = "bingo_prev_path";
const CUR_KEY = "bingo_cur_path";

type Props = { title?: string; right?: ReactNode; backHref?: string };

export default function BackHeader({ title, right, backHref }: Props) {
  const router = useRouter();

  function goBack() {
    if (!backHref) {
      if (window.history.length > 1) router.back();
      else router.push("/");
      return;
    }
    if (window.history.length > 1 && readSession(PREV_KEY) === backHref) router.back();
    else router.push(backHref);
  }

  return (
    <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-zinc-200 bg-background/95 px-2 py-2 backdrop-blur dark:border-zinc-800">
      <button type="button" onClick={goBack} className="tap rounded-full px-3 py-1.5 text-lg" aria-label="뒤로 가기">
        ←
      </button>
      {title && <h1 className="truncate text-lg font-semibold">{title}</h1>}
      {right && <div className="ml-auto shrink-0">{right}</div>}
    </header>
  );
}

/** 화면이 바뀔 때마다 바로 전 화면 주소를 기억한다 (app/layout.tsx에 한 번 끼워져 있다).
 *  지금 주소를 읽으므로 <Suspense> 안에 둔다 */
export function RouteMemory() {
  const pathname = usePathname();
  useEffect(() => {
    const current = readSession(CUR_KEY);
    if (current === pathname) return;
    try {
      if (current) sessionStorage.setItem(PREV_KEY, current);
      sessionStorage.setItem(CUR_KEY, pathname);
    } catch {
      // 저장소를 못 쓰는 브라우저(사생활 보호 모드 등): 기억 없이 backHref로 이동한다
    }
  }, [pathname]);
  return null;
}

function readSession(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
