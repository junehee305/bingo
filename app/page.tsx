import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import NotificationBell from "@/components/NotificationBell";
import PostCard from "@/components/PostCard";
import WriteButton from "@/components/WriteButton";
import { getFeed, getHotFeed, getRecommendedFeed } from "@/app/board/queries";
import PullToRefresh from "@/app/board/PullToRefresh";
import { ReplyProvider } from "@/app/board/[postId]/ReplyContext";
import { getPastQuestions, getToday } from "@/app/question/queries";
import QuestionThread, { PastQuestionList } from "@/app/question/QuestionThread";
import { QuestionNewDot } from "@/app/question/QuestionTabDot";

// 홈 피드 (담당: 준희). 실제 DB 글을 추천 · 최신순 · HOT 순으로 보여 준다.
// - (하연 12/31) 추천(기본, /): getRecommendedFeed — 팔로우한 사람의 안 읽은 글 → 내가 본 작품의 안 읽은 글
//   → 최근 댓글 달린 글 → 최신순 (규칙: app/board/queries.ts rankPosts)
// - 최신순(/?sort=latest): app/board/queries.ts의 getFeed (최신순 20개)
// - HOT(/?sort=hot): getHotFeed (최근 글 100개 중 좋아요 · 댓글 · 최신을 반영한 점수 높은 순 20개)
// - (하연 12/31) 오늘의 질문(/?sort=question, 정렬 줄 왼쪽): 피드 대신 오늘 질문 + 댓글 + 아래 고정 입력창, 그 밑에 지난 질문 (app/question)
// 로그인 쿠키 · 주소의 sort를 읽으므로 <Suspense> 안에서 조회한다 (cacheComponents 규칙).
// 글을 눌렀다 뒤로 오면 브라우저 뒤로 가기라서 고른 정렬이 그대로 남는다.
type Sort = "question" | "recommended" | "latest" | "hot";
type HomeSearchParams = PageProps<"/">["searchParams"];

async function readSort(searchParams: HomeSearchParams): Promise<Sort> {
  const { sort } = await searchParams;
  if (sort === "question" || sort === "hot" || sort === "latest") return sort;
  return "recommended";
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main>
      <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div>
          <h1 className="text-xl"><Logo /></h1>
          <p className="text-xs text-zinc-500">같은 작품, 다른 관점</p>
        </div>
        {/* (하연 추가) 알림 종: 안 읽은 알림 수, 누르면 /notifications */}
        <NotificationBell />
      </header>

      {/* 왼쪽: 오늘의 질문 / 오른쪽 끝: 정렬 고르기 */}
      <Suspense fallback={<SortTabs sort="recommended" />}>
        <SortTabsFromUrl searchParams={searchParams} />
      </Suspense>

      {/* (남길 추가) 아래로 당겨서 새로고침 + 다른 화면 · 탭에 갔다 오면 새 글 불러오기 (app/board/PullToRefresh.tsx) */}
      <PullToRefresh>
        <Suspense fallback={<FeedSkeleton />}>
          <Feed searchParams={searchParams} />
        </Suspense>
      </PullToRefresh>

      {/* (남길 추가) 떠 있는 글쓰기 버튼. 오늘의 질문 탭에는 아래에 답변 입력칸이 있어서 겹치지 않게 뺀다 */}
      <Suspense fallback={null}>
        <WriteButtonFromUrl searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SortTabsFromUrl({ searchParams }: { searchParams: HomeSearchParams }) {
  return <SortTabs sort={await readSort(searchParams)} />;
}

async function WriteButtonFromUrl({ searchParams }: { searchParams: HomeSearchParams }) {
  return (await readSort(searchParams)) === "question" ? null : <WriteButton />;
}

function SortTabs({ sort }: { sort: Sort }) {
  // 보이는 높이 28px, 누르는 영역 44px (before:). 위아래로 8px씩 넓히고, 아래 글 카드와는 4px 띄운다
  const tab = (value: Sort, label: ReactNode, href: string) => (
    <Link
      href={href}
      replace
      scroll={false}
      aria-current={sort === value ? "page" : undefined}
      className={`tap relative flex h-7 items-center rounded-full px-3 before:absolute before:inset-x-0 before:-inset-y-2 ${sort === value ? "bg-zinc-100 font-semibold text-foreground dark:bg-zinc-800" : "text-zinc-500"}`}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="정렬" className="flex justify-end pt-2 pb-3 pr-2 pl-4 text-xs">
      {/* (하연 추가) 오늘의 질문: 정렬 탭 바로 왼쪽, 안 본 새 질문이 있으면 빨간 점 */}
      {tab(
        "question",
        <span className="relative">
          오늘의 질문
          <QuestionNewDot />
        </span>,
        "/?sort=question",
      )}
      {/* 오늘의 질문과 정렬 탭 사이 구분선 (점이 어느 탭 것인지 헷갈리지 않게) */}
      <span className="my-1.5 w-px bg-zinc-200 dark:bg-zinc-800" aria-hidden />
      {tab("recommended", "추천", "/")}
      {tab("latest", "최신순", "/?sort=latest")}
      {tab("hot", "HOT", "/?sort=hot")}
    </nav>
  );
}

async function Feed({ searchParams }: { searchParams: HomeSearchParams }) {
  const sort = await readSort(searchParams);
  if (sort === "question") return <TodayQuestion />;
  const posts =
    sort === "hot" ? await getHotFeed() : sort === "latest" ? await getFeed() : await getRecommendedFeed();

  if (posts.length === 0) {
    return (
      <p className="px-4 py-16 text-center text-sm text-zinc-500">
        아직 글이 없어요. 첫 감상을 남겨 보세요.
      </p>
    );
  }

  return (
    <section className="pb-20" aria-label={sort === "hot" ? "HOT 감상 글" : sort === "latest" ? "최신 감상 글" : "추천 감상 글"}>
      {posts.map((post) => (
        <PostCard key={post.id} post={post} from="home" />
      ))}
    </section>
  );
}

/** (하연 추가) 오늘의 질문 탭: 오늘 질문 + 댓글 + 아래 고정 입력창, 그 밑에 지난 질문 (최대 6개) */
async function TodayQuestion() {
  const [question, past] = await Promise.all([getToday(), getPastQuestions()]);
  return (
    <div className="pb-24">
      {question ? (
        <ReplyProvider>
          <QuestionThread question={question} isToday />
        </ReplyProvider>
      ) : (
        <p className="px-4 py-16 text-center text-sm text-zinc-500">
          오늘의 질문을 불러오지 못했어요.
          <br />
          잠시 후 다시 들어와 주세요.
        </p>
      )}
      <PastQuestionList questions={past} />
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className="animate-pulse" aria-busy>
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-2 border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
          <div className="h-4 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-full rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-2/3 rounded bg-zinc-200 dark:bg-zinc-800" />
        </div>
      ))}
    </div>
  );
}
