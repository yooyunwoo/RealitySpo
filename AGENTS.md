<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## 현실스포 작업 규칙

Claude Code와 Codex가 함께 따른다. (`CLAUDE.md`는 이 파일을 불러온다.)

### 절대 넣지 않는 것: 로그인·계정
수업 팀플 조건이 "CRUD 포함, 로그인 없음"이다. 로그인·회원가입·계정·탈퇴 기능은 넣지도, 제안하지도 않는다.
작성자 확인, 비공개, 신고, 운영자 도구는 계정 없이 동작하게 만든다. 지금은 소유 키(작성한 브라우저의 localStorage)와 고유 주소, DB 대시보드(`docs/operations.md`)를 쓴다.

### 검사가 통과하면 바로 커밋·push
수정 단위가 끝날 때마다 사용자에게 묻지 않고 커밋하고 `main`에 push한다.
1. `npm run check`(lint + typecheck + test)를 돌린다. 화면이나 라우트를 바꿨으면 `npm run build`도 돌린다.
2. 검사가 실패하면 커밋하지 않고 사용자에게 알린다.
3. `.env*`나 `*.db` 파일이 스테이징되지 않았는지 확인한다.
4. 커밋 메시지는 한국어로, 무엇을 왜 바꿨는지 쓴다. 관련 이슈가 있으면 `Refs #N`을 붙인다.
5. `git push origin main`으로 push한다.

이슈 닫기, 강제 push, 히스토리 수정 같은 다른 외부 작업은 여전히 먼저 묻는다.

### 이슈와 문서
- 이슈와 스펙은 GitHub Issues(`yooyunwoo/vibe-finalterm-202502080`)에 `gh` CLI로 올린다. 자세한 방법은 `docs/agents/issue-tracker.md`에 있다.
- 분류 라벨은 needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix 다섯 개다 (`docs/agents/triage-labels.md`).
- 용어는 루트의 `GLOSSARY.md`, 설계 결정은 `docs/adr/`를 따른다 (`docs/agents/domain.md`).

### 알아 둘 것
- AI 리포트·요약은 서버에서만 OpenAI API를 부른다 (`.env`의 `OPENAI_API_KEY`, `OPENAI_MODEL`). 키는 코드나 커밋에 넣지 않는다.
- 카테고리 요약은 사용자가 "AI 요약 보기" 버튼을 눌러야 만들어진다. 요약에 걸리는 사이트는 기록 글에 이름이 실제로 나온 곳만 남긴다 (`lib/category-report.ts`의 `groundPlaces`).
