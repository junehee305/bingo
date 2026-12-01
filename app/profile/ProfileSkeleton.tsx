// 프로필을 불러오는 동안 보이는 회색 틀 (담당: 하연)
export default function ProfileSkeleton() {
  return (
    <div className="animate-pulse px-4 pt-6" aria-busy>
      <div className="flex items-center gap-4">
        <div className="h-16 w-16 rounded-full bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-5 w-32 rounded bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="mt-4 h-4 w-full rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-2 h-4 w-2/3 rounded bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}
