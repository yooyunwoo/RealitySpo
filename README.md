# 현실스포 (RealitySpo)

> 하기 전에는 몰랐고, 해보고 나서야 알게 된 것들. **당신이 겪은 현실이 누군가의 준비가 됩니다.**

새로운 경험을 하기 전의 **사전 예상**과 경험 후의 **현실**을 하나의 경험 기록으로 남기고, 나와 같은 조건의 공개 기록을 모아 분포·중앙값과 서술형 **현실 리포트**로 보여 주는 웹앱입니다.

- **배포 주소:** https://vibe-finalterm-202502080.vercel.app
- **팀:** 바이브코딩 팀 프로젝트 4조 (유연우, 임도영)
- **기획서:** [현실스포_서비스_기획서(유연우, 임도영).md](<./현실스포_서비스_기획서(유연우, 임도영).md>) · **용어집:** [GLOSSARY.md](./GLOSSARY.md)

## 주요 기능

| 기능 | 설명 |
|---|---|
| 경험 기록 작성 | 세부 주제를 고르고 기간(일)·비용(원)·난이도(1~5점)를 사전 예상과 현실로 기록합니다. 조건 태그(전공, 개발 경험 등)를 그룹마다 하나씩 고릅니다. |
| 두 가지 작성 유형 | **사전 기록형**은 경험 전에 예상을 남기고 나중에 현실을 추가합니다. 현실을 추가하면 사전 예상은 잠겨 고칠 수 없습니다. **회고 작성형**은 경험 후 한 번에 씁니다. |
| 로그인 없는 소유 | 계정도 비밀번호도 없습니다. 기록을 **작성한 브라우저**가 첫 화면의 "내 기록"에서 다시 열어 고치고, 공개 여부를 바꾸고, 삭제합니다. |
| 공개 기록과 동일 조건 탐색 | 기록은 기본 비공개입니다. 공개한 기록은 작성자 표시 없이 보이며, 고른 조건 태그가 모두 같은 기록만 모아 볼 수 있습니다. |
| 집계 | 같은 조건의 공개 기록을 작성 유형별로 모아 응답 수, 분포, 중앙값, 범위, 예상 대비 변화(사전 기록형만)를 보여 줍니다. 3건 미만이면 "표본 부족"만 표시합니다. |
| 카테고리 리포트 | 카테고리별 공개 기록의 예상 대비 변화 비율은 서버가 직접 세고, 공개 기록의 글(경험 이름·예상·현실·다시 한다면?)을 OpenAI API에 넘겨 요약·좋았던 점·아쉬웠던 점을 만듭니다. 비공개·숨긴 기록과 고유 주소는 넘기지 않습니다. |
| 경험에 질문하기 | 공개 경험을 찾거나 질문에 관련된 내용을 요약합니다. 최근 공개 기록 100건에서 분야를 고르고 관련 기록 최대 20건을 살펴보므로 오래된 기록이나 일부 내용은 빠질 수 있습니다. |
| 기타 기록과 제안 | 목록에 없는 경험은 카테고리의 `기타`로 경험 이름과 글을 남깁니다(집계 제외). 새 카테고리·세부 주제·조건 태그를 제안할 수 있습니다. |
| 신고 | 부적절한 공개 기록을 신고할 수 있습니다. 신고만으로는 숨겨지지 않고, 운영자가 확인한 뒤 숨기거나 삭제합니다. |

관리자 화면은 없습니다. 운영자는 Turso 대시보드에서 SQL로 신고·제안·기타 기록을 처리합니다. 방법은 [docs/operations.md](./docs/operations.md)에 있습니다.

## 기술 스택

- **Next.js 16** (App Router, Cache Components) · React 19 · TypeScript
- **Tailwind CSS 4**
- **Turso** (libSQL/SQLite) · `@libsql/client`
- **OpenAI API** (리포트·카테고리 요약·경험 질문 등, 서버에서만 호출)
- **Vitest** (HTTP API 테스트) · ESLint
- **Vercel** 배포 (`main`에 push하면 자동 배포)

## 로컬에서 실행하기

Node.js 20.9 이상이 필요합니다.

```bash
npm install
```

프로젝트 루트에 `.env.local`을 만들고 아래 환경변수를 넣습니다. 이 파일은 Git에 올리지 않습니다.

```bash
# 로컬 파일 DB로 시작할 때 (Turso 계정 없이)
TURSO_DATABASE_URL=file:local.db
TURSO_AUTH_TOKEN=
OPENAI_API_KEY=sk-...   # 없으면 AI 기능을 사용할 수 없습니다
```

```bash
npm run dev     # http://localhost:3000
```

표와 초기 카탈로그(경험 카테고리 9개, 첫 세부 주제 `첫 바이브 코딩 웹앱 프로젝트`)는 첫 접속 때 자동으로 만들어집니다. 따로 마이그레이션을 돌릴 필요가 없습니다.

### 환경변수

| 이름 | 필수 | 설명 |
|---|---|---|
| `TURSO_DATABASE_URL` | 예 | Turso DB 주소(`libsql://...`). 로컬은 `file:local.db` |
| `TURSO_AUTH_TOKEN` | 원격 DB일 때 | Turso 인증 토큰 |
| `OPENAI_API_KEY` | AI 기능에 필요 | 서버에서만 쓰고 화면에 나오지 않습니다 |
| `OPENAI_MODEL` | 아니요 | AI 기능에 사용할 모델. 기본 `gpt-4.1-mini` |
| `MIN_SAMPLE_SIZE` | 아니요 | 최소 표본 수. 기본 3 |

Vercel에는 같은 이름으로 Project Settings → Environment Variables에 넣습니다.

## 테스트와 검사

```bash
npm run check   # lint + 타입 검사 + 테스트를 한 번에
npm test        # 테스트만
npm run build   # 프로덕션 빌드
```

테스트는 라우트 핸들러에 실제 요청과 같은 `Request`를 보내는 **HTTP API 테스트**입니다. 메모리 DB(`:memory:`)에서 돌아 실제 DB에 영향이 없습니다. OpenAI 호출은 가짜 응답으로 대체해 요청과 응답 처리를 검증합니다.

## 폴더 구조

```
app/
  page.tsx                  홈
  records/new/              경험 기록 쓰기
  records/[id]/             경험 기록 보기·작성자 관리·신고
  records/                  공개 기록(세부 주제·조건 필터, 집계, 현실 리포트)
  components/experience-chat.tsx  경험 질문 창
  suggest/                  제안하기
  api/                      HTTP API (아래 표)
lib/
  db.ts, schema.ts          Turso 접속, 표·시드, 칸 추가 마이그레이션
  records.ts                경험 기록 저장·조회·수정·삭제, 공개 기록 조건
  record-input.ts           요청 검사 (DB 없는 순수 함수)
  aggregate.ts              집계 계산 (순수 함수)
  statistics.ts             집계 대상 고르기 + 계산
  report.ts                 현실 리포트 생성기(OpenAI), 프롬프트, 캐시
  flags.ts, suggestions.ts  신고·제안 접수
  experience.ts             공용 타입·상수 (클라이언트에서도 사용)
tests/api/                  HTTP API 테스트
docs/operations.md          운영 메모 (Turso 대시보드 SQL)
```

## HTTP API

| 메서드 · 경로 | 설명 |
|---|---|
| `GET /api/catalog` | 경험 카테고리, 세부 주제, 공통 항목, 조건 태그 |
| `POST /api/records` | 경험 기록 작성 → `{ id, ownerKey }` (고유 주소 식별자, 소유 키) |
| `POST /api/records/[id]/open` | 소유 키로 열기 |
| `GET /api/records/[id]` | 공개 기록 보기 (비공개면 403) |
| `PATCH /api/records/[id]` | 사전 예상·현실·다시 한다면?·공개 여부 수정 (소유 키 필요) |
| `DELETE /api/records/[id]` | 삭제 (소유 키 필요) |
| `POST /api/records/[id]/flags` | 공개 기록 신고 |
| `GET /api/public-records?topicId=&tag=` | 동일 조건 공개 기록 목록 |
| `GET /api/aggregates?topicId=&tag=` | 동일 조건 집계 |
| `GET /api/reports?topicId=&tag=` | 현실 리포트 |
| `GET /api/other-records?categoryId=` | 카테고리별 공개 기록 목록 |
| `GET /api/category-reports?categoryId=` | 카테고리 리포트: AI가 비슷한 경험끼리 묶고 핵심 한 줄·좋았던 점·아쉬웠던 점, 비율은 서버가 계산 |
| `POST /api/suggestions` | 카테고리·세부 주제·조건 태그 제안 |
| `POST /api/experience-chat` | 공개 경험 검색 및 질문 답변 |
| `POST /api/category-recommendation` | 입력한 경험에 맞는 카테고리 추천 |

경험 질문은 최근 공개 기록을 최대 100건 조회하며, 관련 기록 중 최신 20건만 답변 생성에 사용합니다. 기록당 답변은 앞의 3개까지, 답변과 조언은 각각 앞의 500자까지 AI에 전달합니다. 따라서 검색 결과와 요약은 전체 공개 기록의 완전한 목록이 아닙니다.

작성자 확인은 **소유 키**로 합니다. 작성할 때 서버가 추측할 수 없는 무작위 값을 한 번만 돌려주고, 작성한 브라우저가 이를 localStorage에 보관합니다. 소유 키는 URL이나 헤더가 아니라 요청 본문으로만 보내며, 서버에는 SHA-256 해시로만 저장합니다. 브라우저 데이터를 지우면 그 기록은 더 이상 고칠 수 없습니다.

## 개발 방식

기획서와 용어집을 바탕으로 스펙([#1](https://github.com/yooyunwoo/vibe-finalterm-202502080/issues/1))을 쓰고, 화면부터 DB까지 한 번에 동작하는 단위의 티켓(#2~#8)으로 나눠 하나씩 구현했습니다. 코드와 테스트의 이름은 [GLOSSARY.md](./GLOSSARY.md)의 용어를 따릅니다.
