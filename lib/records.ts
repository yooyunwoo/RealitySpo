// 경험 기록을 저장하고 읽고 바꾼다. 소유 키 확인과 사전 예상 잠금도 여기서 한다. 서버에서만 사용.
import "server-only";
import { randomBytes } from "node:crypto";
import type { Client, Row } from "@libsql/client";
import { getDb } from "./db";
import {
  daysBetween,
  isCommonItem,
  isWritingType,
  toKoreanDate,
  type CommonItem,
  type ItemValues,
  type RecordSort,
  type OtherContent,
  type OwnerRecord,
  type PublicRecord,
  type WritingType,
} from "./experience";
import { guideFor } from "./category-guide";
import { hashOwnerKey, newOwnerKey, verifyOwnerKey } from "./owner-key";
import { parseRecordPatch, type NewRecord } from "./record-input";

/** 고유 주소에 쓰는 추측할 수 없는 식별자 (128비트 무작위) */
function newRecordId(): string {
  return randomBytes(16).toString("base64url");
}

function nullableNumber(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value);
}

/**
 * 새 경험 기록을 저장하고 고유 주소 식별자와 소유 키를 돌려준다. 기본은 비공개다.
 * 소유 키는 이때 한 번만 돌려주고 서버에는 해시만 남는다.
 */
export async function createRecord(record: NewRecord): Promise<{ id: string; ownerKey: string }> {
  const db = await getDb();
  const id = newRecordId();
  const now = new Date().toISOString();
  const ownerKey = newOwnerKey();
  const { expectation, reality } = record;

  await db.batch(
    [
      {
        sql: `INSERT INTO records (
                id, category_id, topic_id, writing_type,
                expectation_duration, expectation_cost, expectation_difficulty, expectation_count,
                reality_duration, reality_cost, reality_difficulty, reality_count,
                retry_advice, other_title, expectation_text, reality_text, reality_answers,
                is_public, is_hidden, password_hash, owner_key_hash,
                created_at, expectation_updated_at, reality_added_at, subcategory
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, '', ?, ?, ?, ?, ?)`,
        args: [
          id,
          record.categoryId,
          record.topic?.id ?? null,
          record.writingType,
          expectation.duration ?? null,
          expectation.cost ?? null,
          expectation.difficulty ?? null,
          expectation.count ?? null,
          reality?.duration ?? null,
          reality?.cost ?? null,
          reality?.difficulty ?? null,
          reality?.count ?? null,
          record.retryAdvice,
          record.other?.title ?? null,
          record.other?.expectationText ?? null,
          record.other?.realityText ?? null,
          record.other && record.other.answers.length > 0 ? JSON.stringify(record.other.answers) : null,
          hashOwnerKey(ownerKey),
          now,
          now,
          reality ? now : null,
          record.subcategory,
        ],
      },
      ...record.tagValueIds.map((tagValueId) => ({
        sql: "INSERT INTO record_tags (record_id, tag_value_id) VALUES (?, ?)",
        args: [id, tagValueId],
      })),
    ],
    "write",
  );
  return { id, ownerKey };
}

type Access = { kind: "ok"; row: Row } | { kind: "not-found" } | { kind: "not-owner" };

const RECORD_SELECT = `SELECT r.*, c.name AS category_name, t.name AS topic_name, t.items AS topic_items
  FROM records r
  JOIN categories c ON c.id = r.category_id
  LEFT JOIN topics t ON t.id = r.topic_id`;

/** 공개 기록의 조건 (records 테이블 별칭 r): 작성자가 공개했고, 현실이 있고, 운영자가 숨기지 않았다. */
export const IS_PUBLIC_RECORD = "r.is_public = 1 AND r.reality_added_at IS NOT NULL AND r.is_hidden = 0";

async function loadRow(db: Client, id: string): Promise<Row | undefined> {
  const result = await db.execute({
    sql: `${RECORD_SELECT} WHERE r.id = ?`,
    args: [id],
  });
  return result.rows[0];
}

/** 소유 키가 맞을 때만 기록 행을 돌려준다. */
async function accessRecord(db: Client, id: string, ownerKey: string | null): Promise<Access> {
  const row = await loadRow(db, id);
  if (!row) return { kind: "not-found" };
  if (!ownerKey || !verifyOwnerKey(ownerKey, row.owner_key_hash ? String(row.owner_key_hash) : null)) {
    return { kind: "not-owner" };
  }
  return { kind: "ok", row };
}

/** `기타` 기록(세부 주제 없음)의 서술형 내용. 세부 주제가 있는 기록이면 null. */
function otherContent(row: Row): OtherContent | null {
  if (row.topic_id) return null;
  return {
    title: row.other_title ? String(row.other_title) : "기타",
    expectationText: row.expectation_text ? String(row.expectation_text) : "",
    realityText: row.reality_added_at && row.reality_text ? String(row.reality_text) : null,
    answers: row.reality_added_at ? parseAnswers(row.reality_answers) : [],
  };
}

function parseAnswers(raw: unknown): OtherContent["answers"] {
  if (typeof raw !== "string") return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is { question: string; answer: string } =>
        typeof entry?.question === "string" && typeof entry?.answer === "string",
    );
  } catch {
    return [];
  }
}

function topicItems(row: Row): CommonItem[] {
  return row.topic_items
    ? String(row.topic_items).split(",").map((item) => item.trim()).filter(isCommonItem)
    : [];
}

/** 기록에서 읽을 공통 항목: 세부 주제 기록은 그 주제의 항목, 카테고리 기록은 기간·비용·난이도 전부(비어 있을 수 있음) */
function recordItems(row: Row): CommonItem[] {
  return row.topic_id ? topicItems(row) : guideFor(String(row.category_id)).items.map((entry) => entry.item);
}

type RecordTag = OwnerRecord["tags"][number];

/** 여러 경험 기록의 조건 태그를 한 번에 읽는다. */
async function loadTags(db: Client, ids: string[]): Promise<Map<string, RecordTag[]>> {
  const byRecord = new Map<string, RecordTag[]>();
  if (ids.length === 0) return byRecord;
  const result = await db.execute({
    sql: `SELECT rt.record_id, g.id AS group_id, g.name AS group_name, v.id AS value_id, v.name AS value_name
          FROM record_tags rt
          JOIN tag_values v ON v.id = rt.tag_value_id
          JOIN tag_groups g ON g.id = v.tag_group_id
          WHERE rt.record_id IN (${ids.map(() => "?").join(", ")})
          ORDER BY g.sort_order, g.name`,
    args: ids,
  });
  for (const tag of result.rows) {
    const recordId = String(tag.record_id);
    const list = byRecord.get(recordId) ?? [];
    list.push({
      groupId: String(tag.group_id),
      groupName: String(tag.group_name),
      valueId: String(tag.value_id),
      valueName: String(tag.value_name),
    });
    byRecord.set(recordId, list);
  }
  return byRecord;
}

async function toOwnerRecord(db: Client, row: Row): Promise<OwnerRecord> {
  const id = String(row.id);
  const tags = (await loadTags(db, [id])).get(id) ?? [];

  const items = recordItems(row);
  const pick = (prefix: "expectation" | "reality"): ItemValues => {
    const values: ItemValues = {};
    for (const item of items) {
      const value = nullableNumber(row[`${prefix}_${item}`]);
      if (value !== null) values[item] = value;
    }
    return values;
  };
  const writingType = String(row.writing_type);
  if (!isWritingType(writingType)) throw new Error("알 수 없는 작성 유형");

  const realityAddedAt = row.reality_added_at ? String(row.reality_added_at) : null;

  return {
    id,
    category: { id: String(row.category_id), name: String(row.category_name) },
    subcategory: row.subcategory ? String(row.subcategory) : null,
    topic: row.topic_id ? { id: String(row.topic_id), name: String(row.topic_name), items } : null,
    writingType,
    expectation: pick("expectation"),
    reality: realityAddedAt ? pick("reality") : null,
    retryAdvice: row.retry_advice ? String(row.retry_advice) : null,
    tags,
    other: otherContent(row),
    isPublic: Number(row.is_public) === 1,
    isHidden: Number(row.is_hidden) === 1,
    createdAt: String(row.created_at),
    expectationUpdatedAt: String(row.expectation_updated_at),
    realityAddedAt,
  };
}

export type OpenResult =
  | { kind: "found"; record: OwnerRecord }
  | { kind: "not-found" }
  | { kind: "not-owner" };

/** 소유 키로 경험 기록을 연다. 키가 맞지 않으면 내용을 하나도 돌려주지 않는다. */
export async function openRecord(id: string, ownerKey: string | null): Promise<OpenResult> {
  const db = await getDb();
  const access = await accessRecord(db, id, ownerKey);
  if (access.kind !== "ok") return access;
  return { kind: "found", record: await toOwnerRecord(db, access.row) };
}

export type UpdateResult =
  | OpenResult
  | { kind: "invalid"; errors: string[] }
  | { kind: "conflict"; errors: string[] };

const EXPECTATION_LOCKED = "현실이 추가된 경험 기록의 사전 예상은 고칠 수 없습니다.";

/**
 * 소유 키로 경험 기록을 고친다.
 * - 사전 예상: 현실이 추가되기 전까지만 고칠 수 있다 (같은 요청에서 현실을 함께 추가할 수도 없다).
 * - 현실: 처음 추가하면 현실 추가 시각이 남고 사전 예상이 잠긴다. 그 뒤에도 값은 고칠 수 있다.
 * - 다시 한다면?: 현실이 있을 때(또는 이번에 추가할 때) 쓰고 고칠 수 있다.
 */
export async function updateRecord(
  id: string,
  ownerKey: string | null,
  body: unknown,
): Promise<UpdateResult> {
  const db = await getDb();
  const access = await accessRecord(db, id, ownerKey);
  if (access.kind !== "ok") return access;
  const { row } = access;

  const parsed = parseRecordPatch(body, {
    items: recordItems(row),
    isOther: !row.topic_id,
    questions: guideFor(String(row.category_id)).questions,
  });
  if (!parsed.ok) return { kind: "invalid", errors: parsed.errors };
  const { patch } = parsed;

  const hasReality = row.reality_added_at !== null;
  const changesExpectation = patch.expectation !== undefined || patch.expectationText !== undefined;
  const addsReality = patch.reality !== undefined || patch.realityText !== undefined || patch.answers !== undefined;
  if (!row.topic_id && !hasReality && addsReality && !patch.answers) {
    return { kind: "invalid", errors: ["현실을 추가하려면 질문에 답해 주세요."] };
  }
  if (changesExpectation && (hasReality || addsReality)) {
    return { kind: "conflict", errors: [EXPECTATION_LOCKED] };
  }
  if (patch.retryAdvice !== undefined && !hasReality && !addsReality) {
    return { kind: "conflict", errors: ["다시 한다면?은 현실을 추가할 때 함께 남길 수 있습니다."] };
  }
  if (patch.isPublic && !hasReality && !addsReality) {
    return { kind: "conflict", errors: ["현실을 추가한 뒤에 공개할 수 있습니다. 진행 중 기록은 본인만 볼 수 있습니다."] };
  }

  const now = new Date().toISOString();
  const statements = [];
  if (patch.expectation) {
    const values = patch.expectation;
    // 현실이 없는 경우에만 바뀌도록 조건을 걸어, 동시에 현실이 추가되어도 잠금이 깨지지 않게 한다.
    statements.push({
      sql: `UPDATE records SET expectation_duration = ?, expectation_cost = ?, expectation_difficulty = ?,
              expectation_count = ?, expectation_updated_at = ?
            WHERE id = ? AND reality_added_at IS NULL`,
      args: [values.duration ?? null, values.cost ?? null, values.difficulty ?? null, values.count ?? null, now, id],
    });
  }
  if (patch.expectationText !== undefined) {
    statements.push({
      sql: `UPDATE records SET expectation_text = ?, expectation_updated_at = ?
            WHERE id = ? AND reality_added_at IS NULL`,
      args: [patch.expectationText, now, id],
    });
  }
  if (patch.realityText !== undefined) {
    statements.push({
      sql: "UPDATE records SET reality_text = ?, reality_added_at = COALESCE(reality_added_at, ?) WHERE id = ?",
      args: [patch.realityText, now, id],
    });
  }
  if (patch.reality) {
    const values = patch.reality;
    statements.push({
      sql: `UPDATE records SET reality_duration = ?, reality_cost = ?, reality_difficulty = ?, reality_count = ?,
              reality_added_at = COALESCE(reality_added_at, ?)
            WHERE id = ?`,
      args: [values.duration ?? null, values.cost ?? null, values.difficulty ?? null, values.count ?? null, now, id],
    });
  }
  if (patch.answers !== undefined) {
    statements.push({
      sql: "UPDATE records SET reality_answers = ?, reality_added_at = COALESCE(reality_added_at, ?) WHERE id = ?",
      args: [JSON.stringify(patch.answers), now, id],
    });
  }
  if (patch.retryAdvice !== undefined) {
    statements.push({
      sql: "UPDATE records SET retry_advice = ? WHERE id = ?",
      args: [patch.retryAdvice, id],
    });
  }
  if (patch.isPublic !== undefined) {
    statements.push({
      sql: "UPDATE records SET is_public = ? WHERE id = ?",
      args: [patch.isPublic ? 1 : 0, id],
    });
  }
  const results = await db.batch(statements, "write");
  if (changesExpectation && results[0].rowsAffected === 0) {
    return { kind: "conflict", errors: [EXPECTATION_LOCKED] };
  }

  const reloaded = await loadRow(db, id);
  if (!reloaded) return { kind: "not-found" };
  return { kind: "found", record: await toOwnerRecord(db, reloaded) };
}

function toPublicRecord(row: Row, tags: RecordTag[]): PublicRecord {
  const items = recordItems(row);
  const pick = (prefix: "expectation" | "reality"): ItemValues => {
    const values: ItemValues = {};
    for (const item of items) {
      const value = nullableNumber(row[`${prefix}_${item}`]);
      if (value !== null) values[item] = value;
    }
    return values;
  };
  const writingType = String(row.writing_type);
  if (!isWritingType(writingType)) throw new Error("알 수 없는 작성 유형");
  const realityAddedAt = String(row.reality_added_at);

  // 작성자를 알 수 있는 정보(소유 키 해시, 정확한 시각, 공개·숨김 상태)는 담지 않는다.
  return {
    id: String(row.id),
    category: { id: String(row.category_id), name: String(row.category_name) },
    subcategory: row.subcategory ? String(row.subcategory) : null,
    topic: row.topic_id ? { id: String(row.topic_id), name: String(row.topic_name), items } : null,
    writingType,
    expectation: pick("expectation"),
    reality: pick("reality"),
    retryAdvice: row.retry_advice ? String(row.retry_advice) : null,
    tags,
    other: otherContent(row),
    createdDate: toKoreanDate(String(row.created_at)),
    daysFromExpectationToReality:
      writingType === "pre-record" ? daysBetween(String(row.expectation_updated_at), realityAddedAt) : null,
  };
}

export type PublicLookup =
  | { kind: "found"; record: PublicRecord }
  | { kind: "not-found" }
  | { kind: "not-public" };

/** 누구나 고유 주소로 공개 기록을 본다. 공개 기록이 아니면 내용을 돌려주지 않는다. */
export async function getPublicRecord(id: string): Promise<PublicLookup> {
  const db = await getDb();
  const result = await db.execute({ sql: `${RECORD_SELECT} WHERE r.id = ? AND ${IS_PUBLIC_RECORD}`, args: [id] });
  const row = result.rows[0];
  if (!row) {
    const exists = await db.execute({ sql: "SELECT 1 FROM records WHERE id = ?", args: [id] });
    return exists.rows.length > 0 ? { kind: "not-public" } : { kind: "not-found" };
  }
  const tags = (await loadTags(db, [id])).get(id) ?? [];
  return { kind: "found", record: toPublicRecord(row, tags) };
}

export const PUBLIC_LIST_LIMIT = 100;

export type PublicFilter = { topicId: string | null; tagValueIds: string[] };

/** 동일 조건의 공개 기록을 고르는 WHERE 절: 고른 조건 태그를 모두 가진 기록만. 고르지 않은 그룹은 상관없다. */
function publicFilterWhere(filter: PublicFilter): { where: string; args: (string | number | null)[] } {
  const tagIds = [...new Set(filter.tagValueIds)];
  const tagCondition = tagIds.length
    ? `AND (SELECT COUNT(*) FROM record_tags rt WHERE rt.record_id = r.id
              AND rt.tag_value_id IN (${tagIds.map(() => "?").join(", ")})) = ?`
    : "";
  return {
    where: `WHERE ${IS_PUBLIC_RECORD} AND (? IS NULL OR r.topic_id = ?) ${tagCondition}`,
    args: [filter.topicId, filter.topicId, ...(tagIds.length ? [...tagIds, tagIds.length] : [])],
  };
}

/** 동일 조건의 공개 기록 목록 (최근에 현실이 추가된 순, 최대 PUBLIC_LIST_LIMIT건). */
export async function listPublicRecords(filter: PublicFilter): Promise<PublicRecord[]> {
  const db = await getDb();
  const { where, args } = publicFilterWhere(filter);
  const result = await db.execute({
    sql: `${RECORD_SELECT} ${where} ORDER BY r.reality_added_at DESC, r.id LIMIT ${PUBLIC_LIST_LIMIT}`,
    args,
  });
  const tags = await loadTags(db, result.rows.map((row) => String(row.id)));
  return result.rows.map((row) => toPublicRecord(row, tags.get(String(row.id)) ?? []));
}

/** 정렬별 ORDER BY 절. 숫자 항목은 현실 값이 없는 기록을 뒤로 보내고, 같으면 최신순이다. */
const ORDER_BY: Record<RecordSort, string> = {
  latest: "r.reality_added_at DESC, r.id",
  oldest: "r.reality_added_at ASC, r.id",
  cost: "r.reality_cost IS NULL, r.reality_cost DESC, r.reality_added_at DESC, r.id",
  duration: "r.reality_duration IS NULL, r.reality_duration DESC, r.reality_added_at DESC, r.id",
  difficulty: "r.reality_difficulty IS NULL, r.reality_difficulty DESC, r.reality_added_at DESC, r.id",
};

/** 공개된 `기타` 기록 목록 (기본은 최근에 현실이 추가된 순, 최대 PUBLIC_LIST_LIMIT건). categoryId가 null이면 모든 카테고리. */
export async function listPublicOtherRecords(categoryId: string | null, sort: RecordSort = "latest", subcategory: string | null = null, search = ""): Promise<PublicRecord[]> {
  const db = await getDb();
  const keyword = search.trim().slice(0, 100);
  const result = await db.execute({
    sql: `${RECORD_SELECT}
          WHERE ${IS_PUBLIC_RECORD} AND r.topic_id IS NULL AND (? IS NULL OR r.category_id = ?) AND (? IS NULL OR r.subcategory = ?)
          AND (? = '' OR instr(lower(coalesce(r.other_title, '')), lower(?)) > 0
            OR instr(lower(coalesce(r.expectation_text, '')), lower(?)) > 0
            OR instr(lower(coalesce(r.reality_text, '')), lower(?)) > 0
            OR instr(lower(coalesce(r.retry_advice, '')), lower(?)) > 0
            OR EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(r.reality_answers) THEN r.reality_answers ELSE '[]' END) answer
                       WHERE instr(lower(coalesce(json_extract(answer.value, '$.answer'), '')), lower(?)) > 0))
          ORDER BY ${ORDER_BY[sort]} LIMIT ${PUBLIC_LIST_LIMIT}`,
    args: [categoryId, categoryId, subcategory, subcategory, keyword, keyword, keyword, keyword, keyword, keyword],
  });
  // `기타` 기록에는 조건 태그가 없다.
  return result.rows.map((row) => toPublicRecord(row, []));
}

/** 카테고리별 공개된 `기타` 기록 수 */
export async function countPublicOtherRecords(): Promise<Map<string, number>> {
  const db = await getDb();
  const result = await db.execute(
    `SELECT r.category_id, COUNT(*) AS count FROM records r
     WHERE ${IS_PUBLIC_RECORD} AND r.topic_id IS NULL GROUP BY r.category_id`,
  );
  return new Map(result.rows.map((row) => [String(row.category_id), Number(row.count)]));
}

/** 집계용: 동일 조건의 모든 공개 기록의 작성 유형과 사전 예상·현실 값 (건수 제한 없음). */
export async function listPublicRecordValues(
  filter: PublicFilter,
): Promise<{ writingType: WritingType; expectation: ItemValues; reality: ItemValues }[]> {
  const db = await getDb();
  const { where, args } = publicFilterWhere(filter);
  const result = await db.execute({ sql: `${RECORD_SELECT} ${where}`, args });
  return result.rows.map((row) => {
    const record = toPublicRecord(row, []);
    return { writingType: record.writingType, expectation: record.expectation, reality: record.reality };
  });
}

export type DeleteResult = { kind: "deleted" } | { kind: "not-found" } | { kind: "not-owner" };

/** 소유 키로 경험 기록을 지운다. 되돌릴 수 없다. */
export async function deleteRecord(id: string, ownerKey: string | null): Promise<DeleteResult> {
  const db = await getDb();
  const access = await accessRecord(db, id, ownerKey);
  if (access.kind !== "ok") return access;
  await db.batch(
    [
      { sql: "DELETE FROM record_tags WHERE record_id = ?", args: [id] },
      { sql: "DELETE FROM flags WHERE record_id = ?", args: [id] },
      { sql: "DELETE FROM records WHERE id = ?", args: [id] },
    ],
    "write",
  );
  return { kind: "deleted" };
}
