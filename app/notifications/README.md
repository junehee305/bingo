# 알림 (담당: 하연)

앱 안 알림창 + 하루 1번 메일 + 채팅 안 읽은 수.

## 어떤 알림이 오나
| 언제 | 누구에게 | 문구 | 누르면 |
|---|---|---|---|
| 내 글에 남이 댓글 | 글 작성자 | ○○님이 회원님의 글에 댓글을 남겼어요 | 그 글 |
| ⭐ 즐겨찾기한 작품에 남이 새 글 | 즐겨찾기한 사람들 | 즐겨찾기한 '작품'에 ○○님의 새 글이 올라왔어요 | 그 글 |
| 오늘의 매칭 (AI 매칭, direct 제외) | 두 사람 | 오늘의 매칭이 도착했어요 | /match |
| 대화방의 **첫 메시지** | 상대 | ○○님이 대화를 시작했어요 | 그 대화방 |

- 내가 차단한 사람이 만든 알림은 오지 않는다.
- 알림은 DB 트리거가 만든다 (`supabase/migrations/20261211_hayeon_notifications.sql`). 그래서 게시판 · 채팅 · 매칭 코드는 알림을 신경 쓰지 않아도 된다.
- 문구 · 이동할 곳: `lib/notifications/text.ts` (화면과 메일이 같이 쓴다)

## 파일
- `page.tsx` · `queries.ts` · `NotificationList.tsx` · `actions.ts`: 알림 목록 `/notifications`
- `components/NotificationBell.tsx`: 홈 위쪽 🔔 + 안 읽은 수
- `components/ChatUnreadBadge.tsx`: 하단 탭 "채팅" 안 읽은 메시지 수
- `lib/notifications/digest.ts`: 하루 1번 메일. 매일 18시 매칭(`app/api/match/route.ts`)이 끝나면 이어서 보낸다 → 매칭 알림이 항상 같은 메일에 들어간다
  - 예비: `app/api/notify-digest/route.ts` (vercel.json cron, 19시대 KST). 매칭 쪽에서 못 보냈을 때만 보낼 게 남는다 (같은 알림은 한 번만)

## 체크리스트
- [x] DB: `notifications` · `chat_reads` 테이블, 알림 트리거 4개, `my_unread_chat_counts()` 함수
- [x] 홈 위쪽 🔔 + 안 읽은 알림 수 (9개 넘으면 9+)
- [x] 알림 목록: 최근 50개, 안 읽은 알림 강조, 누르면 읽음 + 그 화면으로, "모두 읽음"
- [x] 채팅 안 읽은 수: 하단 탭 "채팅" 배지 + 채팅 목록 방마다 빨간 숫자, 방에 들어가면 읽음
- [x] 하루 1번 메일: 읽지 않은 알림 N개 + 최대 5줄 + [BINGO에서 보기] 링크, 같은 알림은 한 번만
- [ ] 배포 사이트 메일: Vercel 환경 변수 `GMAIL_USER` · `GMAIL_APP_PASSWORD` 확인 (준희)

## 메일 직접 보내 보기 (로컬)
```
curl -H "Authorization: Bearer <CRON_SECRET>" "http://localhost:3000/api/notify-digest?dry=1"   # 몇 명에게 갈지만
curl -H "Authorization: Bearer <CRON_SECRET>" "http://localhost:3000/api/notify-digest"         # 진짜 발송
```
- test1~5 계정(example.com)은 메일을 보내지 않고 건너뛴다.
