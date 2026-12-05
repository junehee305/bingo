// 작품 정보 출처 표시 (담당: 하연) — 내 프로필 맨 아래 "앱 정보"
// - 영화·드라마: TMDB (API 이용 조건: 공식 로고 + 정해진 영어 문구)
// - 책: Kakao (카카오 책 검색 API)
// 로고: TMDB 공식 로고(themoviedb.org/about/logos-attribution, "Alt short")를 그대로 쓴다.
//       파일 내용(색 · 비율)은 고치지 않고, 높이만 정해서 작게 보여 준다.
import tmdbLogo from "./tmdb-logo.svg";

export default function TmdbAttribution() {
  return (
    <section className="border-t-8 border-zinc-100 px-4 pt-5 pb-8 dark:border-zinc-900" aria-label="앱 정보">
      <h3 className="text-xs font-semibold text-zinc-500">앱 정보</h3>
      <a
        href="https://www.themoviedb.org/"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-block"
        aria-label="TMDB 사이트 열기"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- 작은 SVG 로고라 일반 img 사용 */}
        <img src={tmdbLogo.src} alt="TMDB" className="h-3 w-auto shrink-0" />
      </a>
      <p className="mt-2 text-[11px] leading-relaxed break-words text-zinc-500">
        This product uses the TMDB API but is not endorsed or certified by TMDB.
      </p>
      {/* 책 정보 출처 (카카오 책 검색 API). 카카오 로고는 브랜드 사용 규칙이 따로 있어 글자로만 표기 */}
      <p className="mt-4 text-[11px] text-zinc-500">책 정보 제공: Kakao</p>
    </section>
  );
}
