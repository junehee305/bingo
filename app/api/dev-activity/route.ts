// 개발 중 배지용 API (components/DevPresence.tsx가 1분마다 부른다). 담당: 준희
// 내 컴퓨터의 지금 브랜치, 바뀐 파일 목록, 그 파일들을 마지막으로 수정한 시각, 로컬호스트를 켠 시각을 알려 준다.
// npm run dev(개발 모드)에서만 동작하고, 배포 사이트에서는 404.
import { execFile } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { connection } from "next/server";

/** 로컬호스트를 켤 때 Next.js가 자동으로 다시 쓰는 파일: 내가 고친 게 아니라서 뺀다 */
const AUTO_FILES = new Set(["next-env.d.ts", "AGENTS.md"]);

/** 브랜치 앞부분 → 이름 (CLAUDE.md 브랜치 규칙: 이름/MMDD-작업요약) */
const NAMES: Record<string, string> = { junehee: "준희", hayeon: "하연", namgil: "남길" };

export async function GET() {
  await connection(); // 요청이 올 때마다 새로 계산 (빌드 때 미리 만들어 두지 않음)
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ error: "개발 모드에서만 쓸 수 있어요" }, { status: 404 });
  }

  const root = process.cwd();
  const [branch, { files, uncommitted, unpushed }] = await Promise.all([readBranch(root), changedFiles(root)]);
  // 마지막 파일 수정 = "작업 중인 파일"(내가 고친 파일) 중 가장 최근 수정 시각.
  // 프로젝트 전체를 보면 main pull로 받은 파일도 "방금 수정"으로 잡혀서 이렇게 한다. 로컬호스트를 켠 뒤 고친 파일이 없으면 0
  // 머지하면 작업 중인 파일이 0개가 되므로, 서버가 켜져 있는 동안은 지금까지 본 가장 최근 수정 시각을 기억해 둔다
  // (globalThis에 두는 이유: 개발 모드에서 이 파일을 고치면 모듈이 다시 불려도 값이 남도록)
  const memory = globalThis as typeof globalThis & { __devLastSavedAt?: number };
  const lastSavedAt = Math.max(memory.__devLastSavedAt ?? 0, await latestMtime(root, files));
  memory.__devLastSavedAt = lastSavedAt;
  // 로컬호스트(개발 서버)를 켠 시각 = 지금 - 서버가 켜져 있던 시간
  const startedAt = Date.now() - process.uptime() * 1000;

  const name = process.env.DEV_NAME || NAMES[branch?.split("/")[0] ?? ""] || "누군가";
  return Response.json({ name, branch, files, uncommitted, unpushed, lastSavedAt, startedAt });
}

/** 작업 중인 파일: 이 브랜치에서 main과 달라진 파일 (커밋 안 한 것 · 새 파일 포함), 이름순.
 *  uncommitted = 아직 커밋 안 한 파일 (로컬 수정), unpushed = 커밋했지만 GitHub 브랜치에 아직 안 올린 파일.
 *  둘 다 아니면 푸시한 파일이다. 브랜치를 한 번도 푸시 안 했으면 커밋한 파일은 모두 unpushed */
async function changedFiles(root: string): Promise<{ files: string[]; uncommitted: string[]; unpushed: string[] }> {
  const git = (...args: string[]) =>
    promisify(execFile)("git", args, { cwd: root }).then(({ stdout }) => stdout, () => null);
  const [committed, working, upstream] = await Promise.all([
    git("diff", "--name-only", "main...HEAD"), // 이 브랜치에서 커밋한 것
    git("status", "--porcelain", "--untracked-files=all"), // 아직 커밋 안 한 것 (새 파일 포함)
    git("rev-parse", "--abbrev-ref", "@{u}"), // GitHub 브랜치 (푸시한 적 없으면 null)
  ]);
  const keep = (file: string) => Boolean(file) && !AUTO_FILES.has(file);
  const lines = (out: string | null) => (out ?? "").split("\n").filter(keep);
  const committedFiles = lines(committed);
  const uncommitted = (working ?? "")
    .split("\n")
    .map((line) => line.slice(3).split(" -> ").pop() ?? "")
    .filter(keep);
  // 푸시 안 한 커밋에 들어 있는 파일 (GitHub 브랜치가 없으면 커밋한 파일 전부)
  const unpushed = upstream
    ? lines(await git("log", "@{u}..HEAD", "--name-only", "--format="))
    : committedFiles;
  const files = [...new Set([...committedFiles, ...uncommitted])].sort();
  const uniq = (list: string[]) => [...new Set(list)].filter((f) => files.includes(f)).sort();
  return { files, uncommitted: uniq(uncommitted), unpushed: uniq(unpushed) };
}

/** 파일들 중 가장 최근에 수정된 시각 (ms). 지운 파일은 건너뛴다. 없으면 0 */
async function latestMtime(root: string, files: string[]): Promise<number> {
  const times = await Promise.all(
    files.map((file) =>
      stat(path.join(root, file)).then(
        (s) => s.mtimeMs,
        () => 0,
      ),
    ),
  );
  return Math.max(0, ...times);
}

/** .git/HEAD → "ref: refs/heads/junehee/1205-dev-presence" 에서 브랜치 이름만 */
async function readBranch(root: string): Promise<string | null> {
  try {
    const head = (await readFile(path.join(root, ".git", "HEAD"), "utf8")).trim();
    return head.startsWith("ref: refs/heads/") ? head.slice("ref: refs/heads/".length) : null;
  } catch {
    return null;
  }
}
