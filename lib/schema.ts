// DB 표 구조와 초기 카탈로그(시드). 운영자는 이후 Turso 대시보드에서 카탈로그를 직접 추가한다.
import type { InStatement } from "@libsql/client";

export const SCHEMA_STATEMENTS: InStatement[] = [
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  // items: 이 세부 주제가 쓰는 공통 항목을 쉼표로 나열한다 (duration, cost, difficulty 중 일부 또는 전부).
  `CREATE TABLE IF NOT EXISTS topics (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL REFERENCES categories(id),
    name TEXT NOT NULL,
    items TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS tag_groups (
    id TEXT PRIMARY KEY,
    topic_id TEXT NOT NULL REFERENCES topics(id),
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS tag_values (
    id TEXT PRIMARY KEY,
    tag_group_id TEXT NOT NULL REFERENCES tag_groups(id),
    name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  // 경험 기록. id는 고유 주소에 쓰는 추측할 수 없는 무작위 토큰이다.
  // 시각은 모두 서버가 기록한 ISO 8601(UTC) 문자열이다.
  `CREATE TABLE IF NOT EXISTS records (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL REFERENCES categories(id),
    topic_id TEXT REFERENCES topics(id),
    writing_type TEXT NOT NULL CHECK (writing_type IN ('pre-record', 'retrospective')),
    expectation_duration INTEGER,
    expectation_cost INTEGER,
    expectation_difficulty INTEGER,
    reality_duration INTEGER,
    reality_cost INTEGER,
    reality_difficulty INTEGER,
    retry_advice TEXT,
    other_title TEXT,
    expectation_text TEXT,
    reality_text TEXT,
    is_public INTEGER NOT NULL DEFAULT 0,
    is_hidden INTEGER NOT NULL DEFAULT 0,
    -- 예전 기록 비밀번호 칸. 더 쓰지 않는다 (이미 만들어진 DB와 맞추려고 남겨 두고 빈 값을 넣는다).
    password_hash TEXT NOT NULL DEFAULT '',
    -- 소유 키의 해시. 기록을 작성한 브라우저만 이 기록을 고치거나 지울 수 있다.
    owner_key_hash TEXT,
    created_at TEXT NOT NULL,
    expectation_updated_at TEXT NOT NULL,
    reality_added_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS record_tags (
    record_id TEXT NOT NULL REFERENCES records(id) ON DELETE CASCADE,
    tag_value_id TEXT NOT NULL REFERENCES tag_values(id),
    PRIMARY KEY (record_id, tag_value_id)
  )`,
  // 신고. 접수만 하고 기록을 숨기지 않는다. 운영자가 DB 대시보드에서 확인해 status를 바꾸고,
  // 필요하면 records.is_hidden을 켜거나 기록을 삭제한다 (docs/operations.md).
  `CREATE TABLE IF NOT EXISTS flags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    record_id TEXT NOT NULL REFERENCES records(id) ON DELETE CASCADE,
    reason TEXT NOT NULL CHECK (reason IN ('personal-info', 'spam', 'abuse', 'false-record', 'other')),
    detail TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'kept', 'hidden', 'deleted')),
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS flags_status ON flags (status, created_at)`,
  // 제안: 목록에 없는 경험 카테고리·세부 주제·조건 태그를 추가해 달라는 요청. 운영자가 받아들여야 목록에 추가된다.
  `CREATE TABLE IF NOT EXISTS suggestions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL CHECK (kind IN ('category', 'topic', 'tag')),
    content TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS suggestions_status ON suggestions (status, created_at)`,
];

/**
 * 이미 만들어진 표에 나중에 더한 칸. CREATE TABLE IF NOT EXISTS는 있는 표를 바꾸지 않으므로,
 * 배포된 DB에 칸이 없으면 ALTER TABLE로 더한다.
 */
export const ADDED_COLUMNS: { table: string; column: string; definition: string }[] = [
  // `기타` 기록 (#8): 경험 이름과 서술형 사전 예상·현실
  { table: "records", column: "other_title", definition: "TEXT" },
  { table: "records", column: "expectation_text", definition: "TEXT" },
  { table: "records", column: "reality_text", definition: "TEXT" },
  // 기록 비밀번호 대신 작성한 브라우저의 소유 키로 관리 (기록 비밀번호 제거)
  { table: "records", column: "owner_key_hash", definition: "TEXT" },
  // 카테고리별 기록 안내: 횟수 항목과 카테고리 질문의 답(JSON 배열 [{question, answer}])
  { table: "records", column: "expectation_count", definition: "INTEGER" },
  { table: "records", column: "reality_count", definition: "INTEGER" },
  { table: "records", column: "reality_answers", definition: "TEXT" },
  { table: "records", column: "subcategory", definition: "TEXT" },
];

type Seed = {
  category: { id: string; name: string; sortOrder: number };
  topic: { id: string; name: string; items: string };
  tagGroups: { id: string; name: string; values: { id: string; name: string }[] }[];
};

const FIRST_TOPIC: Seed = {
  category: { id: "dev-digital", name: "개발·디지털", sortOrder: 20 },
  topic: {
    id: "first-vibe-coding-webapp",
    name: "첫 바이브 코딩 웹앱 프로젝트",
    items: "duration,cost,difficulty",
  },
  tagGroups: [
    {
      id: "major",
      name: "전공",
      values: [
        { id: "major-yes", name: "전공자" },
        { id: "major-no", name: "비전공자" },
      ],
    },
    {
      id: "dev-experience",
      name: "개발 경험",
      values: [
        { id: "dev-experience-none", name: "없음" },
        { id: "dev-experience-class", name: "수업 수준" },
        { id: "dev-experience-project", name: "프로젝트 경험 있음" },
      ],
    },
    {
      id: "tool-cost",
      name: "도구 비용",
      values: [
        { id: "tool-cost-free", name: "무료 도구만" },
        { id: "tool-cost-paid", name: "유료 도구 사용" },
      ],
    },
    {
      id: "team-mode",
      name: "진행 방식",
      values: [
        { id: "team-mode-solo", name: "개인" },
        { id: "team-mode-team", name: "팀" },
      ],
    },
  ],
};

function seedStatements(seed: Seed): InStatement[] {
  const statements: InStatement[] = [
    {
      sql: "INSERT OR IGNORE INTO categories (id, name, sort_order) VALUES (?, ?, ?)",
      args: [seed.category.id, seed.category.name, seed.category.sortOrder],
    },
    {
      sql: "INSERT OR IGNORE INTO topics (id, category_id, name, items, sort_order) VALUES (?, ?, ?, ?, 0)",
      args: [seed.topic.id, seed.category.id, seed.topic.name, seed.topic.items],
    },
  ];
  seed.tagGroups.forEach((group, groupIndex) => {
    statements.push({
      sql: "INSERT OR IGNORE INTO tag_groups (id, topic_id, name, sort_order) VALUES (?, ?, ?, ?)",
      args: [group.id, seed.topic.id, group.name, groupIndex],
    });
    group.values.forEach((value, valueIndex) => {
      statements.push({
        sql: "INSERT OR IGNORE INTO tag_values (id, tag_group_id, name, sort_order) VALUES (?, ?, ?, ?)",
        args: [value.id, group.id, value.name, valueIndex],
      });
    });
  });
  return statements;
}

/** 기획서의 나머지 경험 카테고리. 세부 주제는 아직 없어서 `기타`로만 기록할 수 있다. */
const CATEGORIES_WITHOUT_TOPICS: Seed["category"][] = [
  { id: "study-career-work", name: "학업·진로·직장", sortOrder: 10 },
  { id: "housing-independence", name: "주거·독립", sortOrder: 30 },
  { id: "travel-transport", name: "여행·이동", sortOrder: 40 },
  { id: "hobby-culture", name: "취미·문화", sortOrder: 50 },
  { id: "living-spending-finance", name: "생활·소비·재정", sortOrder: 60 },
  { id: "relationships-community", name: "관계·커뮤니티", sortOrder: 70 },
  { id: "health-fitness-wellbeing", name: "건강·운동·웰빙", sortOrder: 80 },
  { id: "admin-services", name: "행정·서비스 이용", sortOrder: 90 },
  { id: "other", name: "기타", sortOrder: 100 },
];

export const SEED_STATEMENTS: InStatement[] = [
  ...seedStatements(FIRST_TOPIC),
  {
    sql: "UPDATE categories SET name = ? WHERE id = ? AND name = ?",
    args: ["개발·디지털", "dev-digital", "개발·디지털 만들기"],
  },
  ...CATEGORIES_WITHOUT_TOPICS.map((category) => ({
    sql: "INSERT OR IGNORE INTO categories (id, name, sort_order) VALUES (?, ?, ?)",
    args: [category.id, category.name, category.sortOrder],
  })),
];
