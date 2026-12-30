"use client";
// 댓글 입력창 (담당: 남길). 하단 탭 바로 위에 고정된다.
// 하단 탭(components/BottomTab, 준희)은 건드리지 않고, 탭 높이(약 45px)만큼 띄워서 붙인다.
// → 하단 탭 높이가 바뀌면 아래 TAB_HEIGHT도 같이 바꿔야 한다.
// (하연 추가) 입력을 시작하면 입력칸 위에 "스포일러 포함" 체크가 나온다 → comments.has_spoiler
// (준희 12/28) 로그인 안 한 사람이 등록을 누르면 쓰던 내용을 이 브라우저에 잠깐 저장하고 로그인 화면으로 (lib/loginGate.ts).
//   로그인하고 이 글로 돌아오면 쓰던 내용을 다시 채운다 (등록은 한 번 더 눌러야 한다)
// (남길 추가) 댓글의 "답글 달기"를 누르면 답글 모드: 입력칸 위에 "○○님에게 답글 남기는 중 ✕", 입력칸에 바로 커서가 간다
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { ensureMember } from "@/lib/loginGate";
import { createQuestionComment } from "@/app/question/actions";
import { createComment } from "../actions";
import type { CommentKind } from "../commentKind";
import { COMMENT_MAX } from "../limits";
import SpoilerCheckbox, { SPOILER_HINT } from "../SpoilerCheckbox";
import { useReply } from "./ReplyContext";

const TAB_HEIGHT = 45; // px
const MAX_HEIGHT = 96; // 입력칸이 늘어나는 최대 높이 (약 4줄)
const DRAFT_KEY = "bingo_comment_draft"; // 로그인하러 가기 전에 쓰던 댓글 { postId, content, hasSpoiler }

type Draft = { postId: string; content: string; hasSpoiler: boolean };

/** 이 글에 쓰다 만 댓글이 있으면 꺼내고 지운다 (저장소를 못 쓰는 브라우저면 null) */
function takeDraft(postId: string): Draft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as Draft;
    if (draft.postId !== postId) return null;
    sessionStorage.removeItem(DRAFT_KEY);
    return draft;
  } catch {
    return null;
  }
}

// (하연 추가 12/31) kind="question": 오늘의 질문 댓글 입력창으로도 쓴다 (postId 자리에 질문 id, 저장은 createQuestionComment)
export default function CommentForm({ postId, kind = "post" }: { postId: string; kind?: CommentKind }) {
  const [content, setContent] = useState("");
  const [hasSpoiler, setHasSpoiler] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { target, setTarget } = useReply();

  // 로그인하고 돌아왔으면 쓰던 댓글 다시 채우기
  useEffect(() => {
    const draft = takeDraft(postId);
    if (!draft) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저 저장소는 화면이 뜬 뒤에만 읽을 수 있다
    setContent(draft.content);
    setHasSpoiler(draft.hasSpoiler);
    requestAnimationFrame(resize);
  }, [postId]);

  // 답글 달기를 누르면 바로 입력할 수 있게 입력칸으로 (휴대폰은 키보드가 올라온다)
  useEffect(() => {
    if (target) textareaRef.current?.focus();
  }, [target]);

  const length = content.trim().length;
  const canSubmit = length >= 1 && content.length <= COMMENT_MAX && !submitting;

  /** 내용에 맞춰 입력칸 높이를 늘리고 줄인다 (최대 약 4줄, 넘으면 안에서 스크롤) */
  function resize() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    // scrollHeight에는 테두리가 빠져 있어서 더한다 (안 더하면 쓰기 시작할 때 2px 줄어든다)
    const border = el.offsetHeight - el.clientHeight;
    el.style.height = `${Math.min(el.scrollHeight + border, MAX_HEIGHT)}px`;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ postId, content, hasSpoiler } satisfies Draft));
    } catch {}
    if (!(await ensureMember("comment"))) return; // 로그인 화면으로 간다 (돌아오면 위에서 다시 채움)
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {}
    startSubmit(async () => {
      const save = kind === "question" ? createQuestionComment : createComment;
      const result = await save(postId, content, hasSpoiler, target?.commentId ?? null);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setContent("");
      setHasSpoiler(false);
      setTarget(null);
      requestAnimationFrame(resize);
    });
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="fixed inset-x-0 z-10 border-t border-zinc-200 bg-background/95 backdrop-blur dark:border-zinc-800"
      style={{ bottom: TAB_HEIGHT }}
    >
      <div className="mx-auto max-w-md px-4 py-2">
        {error && (
          <p role="alert" className="pb-1.5 text-xs text-red-600">
            {error}
          </p>
        )}
        {content.length > COMMENT_MAX && (
          <p className="pb-1.5 text-xs text-red-600">
            {content.length.toLocaleString()} / {COMMENT_MAX.toLocaleString()}자
          </p>
        )}
        {/* 답글 모드: 누구에게 답글 중인지 + ✕로 일반 댓글로 돌아가기 */}
        {target && (
          <div className="flex items-center justify-between pb-1.5 text-xs text-zinc-500">
            <span className="min-w-0 truncate">
              <span className="font-semibold text-foreground">{target.nickname}</span>님에게 답글 남기는 중
            </span>
            <button
              type="button"
              onClick={() => setTarget(null)}
              disabled={submitting}
              aria-label="답글 취소"
              className="-my-1.5 -mr-1.5 shrink-0 rounded-full p-1.5 hover:text-foreground"
            >
              <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        )}
        {/* 입력을 시작했을 때만 보여서 평소에는 입력창이 크게 차지하지 않게 */}
        {(content.length > 0 || hasSpoiler) && (
          <div className="flex items-center justify-between pb-1.5">
            <SpoilerCheckbox checked={hasSpoiler} onChange={setHasSpoiler} disabled={submitting} />
            {hasSpoiler && <span className="text-xs text-zinc-500">{SPOILER_HINT}</span>}
          </div>
        )}
        {/* 한 줄일 때 입력칸과 등록 버튼 높이가 같다: 36px */}
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              resize();
            }}
            rows={1}
            disabled={submitting}
            placeholder={target ? "답글을 남겨 보세요" : "생각을 남겨 보세요"}
            aria-label={target ? "답글 입력" : "댓글 입력"}
            className="min-w-0 flex-1 resize-none rounded-lg border border-zinc-300 bg-transparent px-3 py-[7px] text-sm leading-5 outline-none focus:border-foreground dark:border-zinc-700"
            style={{ maxHeight: MAX_HEIGHT }}
          />
          <button
            type="submit"
            disabled={!canSubmit}
            className="h-9 shrink-0 rounded-lg bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-30"
          >
            {submitting ? "등록 중" : "등록"}
          </button>
        </div>
      </div>
    </form>
  );
}
