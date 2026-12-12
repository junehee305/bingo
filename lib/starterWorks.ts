// 온보딩 "다들 봤을 법한 작품" 목록 (담당: 준희, 12/12).
// 각자 검색해서 고른 작품은 거의 안 겹쳐서 매칭이 대부분 랜덤이 됐다 → 모두에게 같은 목록을 보여 주고 평가를 받는다.
// - 온보딩 2단계(app/onboarding/StarterWorks.tsx)에서 보여 주고, 처음 보는 작품은 works에 저장한다 (source + external_id로 중복 방지)
// - 매칭(lib/match/engine.ts)에서는 이 작품들만 겹치는 쌍을 낮은 점수로 친다: 거의 모두가 겹치기 때문
// - 고르는 기준: 많이 봤을 작품 + 평이 갈리는 작품을 섞는다. 묶음마다 많이 봤을 작품을 앞에 둔다
// - 바꿀 때: external_id는 /api/search 결과 그대로 쓴다 (다른 사람이 검색으로 고른 같은 작품과 겹치게)
import type { WorkType } from "@/lib/types";

export type StarterWork = {
  source: "kakao" | "tmdb";
  external_id: string;
  title: string;
  creator: string | null;
  type: WorkType;
  cover_url: string | null;
  note?: string; // 작품 아래 작은 안내 (예: 시리즈를 대표하는 작품)
};

export const STARTER_GROUPS: { label: string; works: StarterWork[] }[] = [
  {
    label: "영화",
    works: [
      {
        source: "tmdb",
        external_id: "movie:157336",
        title: "인터스텔라",
        creator: "크리스토퍼 놀란",
        type: "movie",
        cover_url: "https://image.tmdb.org/t/p/w342/gDN2NWtHbs8ZWEBQM8Dh5OVXdb4.jpg",
      },
      {
        source: "tmdb",
        external_id: "movie:299534",
        title: "어벤져스: 엔드게임",
        creator: "안소니 루소, 조 루소",
        type: "movie",
        cover_url: "https://image.tmdb.org/t/p/w342/z7ilT5rNN9kDo8JZmgyhM6ej2xv.jpg",
        note: "마블 시리즈 전체 느낌으로 눌러도 돼요",
      },
      {
        source: "tmdb",
        external_id: "movie:496243",
        title: "기생충",
        creator: "봉준호",
        type: "movie",
        cover_url: "https://image.tmdb.org/t/p/w342/jjHccoFjbqlfr4VGLVLT7yek0Xn.jpg",
      },
      {
        source: "tmdb",
        external_id: "movie:313369",
        title: "라라랜드",
        creator: "데이미언 셔젤",
        type: "movie",
        cover_url: "https://image.tmdb.org/t/p/w342/ad9ndytwOckyShSc0A6tx1rZRkW.jpg",
      },
      {
        source: "tmdb",
        external_id: "movie:919207",
        title: "서울의 봄",
        creator: "김성수",
        type: "movie",
        cover_url: "https://image.tmdb.org/t/p/w342/ukVVnY9ovwl78WE5KndcpA6SnAm.jpg",
      },
      {
        source: "tmdb",
        external_id: "movie:872585",
        title: "오펜하이머",
        creator: "크리스토퍼 놀란",
        type: "movie",
        cover_url: "https://image.tmdb.org/t/p/w342/jpD6z9fgNe7OqsHoDeAWQWoULde.jpg",
      },
      {
        source: "tmdb",
        external_id: "movie:705996",
        title: "헤어질 결심",
        creator: "박찬욱",
        type: "movie",
        cover_url: "https://image.tmdb.org/t/p/w342/rXEJ28XDQsogIGqwVEgwM2oDdpl.jpg",
      },
    ],
  },
  {
    label: "드라마",
    works: [
      {
        source: "tmdb",
        external_id: "tv:136283",
        title: "더 글로리",
        creator: "김은숙, 안길호",
        type: "drama",
        cover_url: "https://image.tmdb.org/t/p/w342/v2PhLwwWkeodAuF1ePtlIn5m2VI.jpg",
      },
      {
        source: "tmdb",
        external_id: "tv:93405",
        title: "오징어 게임",
        creator: "황동혁",
        type: "drama",
        cover_url: "https://image.tmdb.org/t/p/w342/yACIAqAkSLkX4coHafpyLWAtQjw.jpg",
        note: "시즌 상관없이 눌러도 돼요",
      },
      {
        source: "tmdb",
        external_id: "tv:197067",
        title: "이상한 변호사 우영우",
        creator: "문지원, 유인식",
        type: "drama",
        cover_url: "https://image.tmdb.org/t/p/w342/yv57TccCkgdy3St7rspBPKROeRK.jpg",
      },
      {
        source: "tmdb",
        external_id: "tv:64010",
        title: "응답하라 1988",
        creator: "신원호, 이우정",
        type: "drama",
        cover_url: "https://image.tmdb.org/t/p/w342/lZo7G1kEU70PHP1dCe46I0cUKiF.jpg",
      },
      {
        source: "tmdb",
        external_id: "tv:219246",
        title: "폭싹 속았수다",
        creator: "임상춘, 김원석",
        type: "drama",
        cover_url: "https://image.tmdb.org/t/p/w342/koMkV9qm0PEZHDmX5dRpBpMH1FY.jpg",
      },
      {
        source: "tmdb",
        external_id: "tv:76662",
        title: "나의 아저씨",
        creator: "박해영, 김원석",
        type: "drama",
        cover_url: "https://image.tmdb.org/t/p/w342/aPjpO3UBZ8v4rmj1RmMS1CkypDq.jpg",
      },
    ],
  },
  {
    label: "책",
    works: [
      {
        source: "kakao",
        external_id: "9788932917245",
        title: "어린 왕자",
        creator: "앙투안 드 생텍쥐페리",
        type: "book",
        cover_url:
          "https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F507587%3Ftimestamp%3D20251119111036",
      },
      {
        source: "kakao",
        external_id: "9791193790403",
        title: "해리 포터와 마법사의 돌",
        creator: "조앤 K. 롤링",
        type: "book",
        cover_url:
          "https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F6764139%3Ftimestamp%3D20241114161552",
        note: "책이나 영화로 본 느낌으로 눌러도 돼요",
      },
      {
        source: "kakao",
        external_id: "9788937460449",
        title: "데미안",
        creator: "헤르만 헤세",
        type: "book",
        cover_url:
          "https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F540810%3Ftimestamp%3D20261203111034",
      },
      {
        source: "kakao",
        external_id: "9788936434267",
        title: "아몬드",
        creator: "손원평",
        type: "book",
        cover_url:
          "https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F532619%3Ftimestamp%3D20231124191358",
      },
      {
        source: "kakao",
        external_id: "9791161571188",
        title: "불편한 편의점",
        creator: "김호연",
        type: "book",
        cover_url:
          "https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F5643183%3Ftimestamp%3D20261120121740",
      },
      {
        source: "kakao",
        external_id: "9788936434595",
        title: "채식주의자",
        creator: "한강",
        type: "book",
        cover_url:
          "https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F6042324%3Ftimestamp%3D20261206120210",
      },
    ],
  },
];

export const STARTER_WORKS: StarterWork[] = STARTER_GROUPS.flatMap((g) => g.works);

/** works 행이 목록 작품인지 */
export function isStarterWork(w: { source: string | null; external_id: string | null }): boolean {
  return STARTER_WORKS.some((s) => s.source === w.source && s.external_id === w.external_id);
}
