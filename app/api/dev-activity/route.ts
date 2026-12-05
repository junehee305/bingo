// 개발 중 배지용 API (components/DevPresence.tsx가 1분마다 부른다). 담당: 준희
// 내 컴퓨터의 지금 브랜치, 바뀐 파일 목록, 파일을 마지막으로 수정한 시각, 로컬호스트를 켠 시각을 알려 준다.
// npm run dev(개발 모드)에서만 동작하고, 배포 사이트에서는 404.
import { execFile } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { connection } from "next/server";

/** 수정 시각을 볼 때 빼는 폴더: 패키지(너무 많음), Next.js 작업 폴더·Git 기록(작업 안 해도 스스로 바뀜) */
const SKIP_DIRS = new Set(["node_modules", ".next", ".git"]);

/** 브랜치 앞부분 → 이름 (CLAUDE.md 브랜치 규칙: 이름/MMDD-작업요약) */
const NAMES: Record<string, string> = { junehee: "준희", hayeon: "하연", namgil: "남길" };

export async function GET() {
  await connection(); // 요청이 올 때마다 새로 계산 (빌드 때 미리 만들어 두지 않음)
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ error: "개발 모드에서만 쓸 수 있어요" }, { status: 404 });
  }

  const root = process.cwd();
  const [branch, lastSavedAt, files] = await Promise.all([readBranch(root), latestMtime(root), changedFiles(root)]);
  // 로컬호스트(개발 서버)를 켠 시각 = 지금 - 서버가 켜져 있던 시간
  const startedAt = Date.now() - process.uptime() * 1000;

  const name = process.env.DEV_NAME || NAMES[branch?.split("/")[0] ?? ""] || "누군가";
  return Response.json({ name, branch, files, lastSavedAt, startedAt });
}

/** 이 브랜치에서 main과 달라진 파일 (커밋 안 한 것 · 새 파일 포함), 이름순 */
async function changedFiles(root: string): Promise<string[]> {
  const git = (...args: string[]) =>
    promisify(execFile)("git", args, { cwd: root }).then(({ stdout }) => stdout, () => "");
  const [committed, working] = await Promise.all([
    git("diff", "--name-only", "main...HEAD"), // 이 브랜치에서 커밋한 것
    git("status", "--porcelain", "--untracked-files=all"), // 아직 커밋 안 한 것 (새 파일 포함)
  ]);
  const files = [
    ...committed.split("\n"),
    ...working.split("\n").map((line) => line.slice(3).split(" -> ").pop() ?? ""),
  ].filter(Boolean);
  return [...new Set(files)].sort();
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

/** 폴더 안 파일 중 가장 최근에 수정된 시각 (ms). SKIP_DIRS는 건너뛴다. 폴더가 없으면 0 */
async function latestMtime(dir: string): Promise<number> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  const times = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return SKIP_DIRS.has(entry.name) ? 0 : latestMtime(full);
      if (!entry.isFile()) return 0;
      try {
        return (await stat(full)).mtimeMs;
      } catch {
        return 0;
      }
    }),
  );
  return Math.max(0, ...times);
}
