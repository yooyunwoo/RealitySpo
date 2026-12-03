// 경험 기록을 저장하고 읽는다. 기록 비밀번호 확인도 여기서 한다. 서버에서만 사용.
import "server-only";
import { randomBytes } from "node:crypto";
import { getDb } from "./db";
import { isCommonItem, isWritingType, type ItemValues, type OwnerRecord } from "./experience";
import { hashPassword, verifyPassword } from "./password";
import type { NewRecord } from "./record-input";

/** 고유 주소에 쓰는 추측할 수 없는 식별자 (128비트 무작위) */
function newRecordId(): string {
  return randomBytes(16).toString("base64url");
}

function nullableNumber(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value);
}

/** 새 경험 기록을 저장하고 고유 주소 식별자를 돌려준다. 기본은 비공개다. */
export async function createRecord(record: NewRecord): Promise<string> {
  const db = await getDb();
  const id = newRecordId();
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(record.password);
  const { expectation, reality } = record;

  await db.batch(
    [
      {
        sql: `INSERT INTO records (
                id, category_id, topic_id, writing_type,
                expectation_duration, expectation_cost, expectation_difficulty,
                reality_duration, reality_cost, reality_difficulty,
                retry_advice, is_public, is_hidden, password_hash,
                created_at, expectation_updated_at, reality_added_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?)`,
        args: [
          id,
          record.topic.categoryId,
          record.topic.id,
          record.writingType,
          expectation.duration ?? null,
          expectation.cost ?? null,
          expectation.difficulty ?? null,
          reality?.duration ?? null,
          reality?.cost ?? null,
          reality?.difficulty ?? null,
          record.retryAdvice,
          passwordHash,
          now,
          now,
          reality ? now : null,
        ],
      },
      ...record.tagValueIds.map((tagValueId) => ({
        sql: "INSERT INTO record_tags (record_id, tag_value_id) VALUES (?, ?)",
        args: [id, tagValueId],
      })),
    ],
    "write",
  );
  return id;
}

export type OpenResult =
  | { kind: "found"; record: OwnerRecord }
  | { kind: "not-found" }
  | { kind: "wrong-password" };

/** 기록 비밀번호로 경험 기록을 연다. 비밀번호가 틀리면 내용을 하나도 돌려주지 않는다. */
export async function openRecord(id: string, password: string | null): Promise<OpenResult> {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT r.*, c.name AS category_name, t.name AS topic_name, t.items AS topic_items
          FROM records r
          JOIN categories c ON c.id = r.category_id
          LEFT JOIN topics t ON t.id = r.topic_id
          WHERE r.id = ?`,
    args: [id],
  });
  const row = result.rows[0];
  if (!row) return { kind: "not-found" };

  if (!password || !(await verifyPassword(password, String(row.password_hash)))) {
    return { kind: "wrong-password" };
  }

  const tags = await db.execute({
    sql: `SELECT g.id AS group_id, g.name AS group_name, v.id AS value_id, v.name AS value_name
          FROM record_tags rt
          JOIN tag_values v ON v.id = rt.tag_value_id
          JOIN tag_groups g ON g.id = v.tag_group_id
          WHERE rt.record_id = ?
          ORDER BY g.sort_order, g.name`,
    args: [id],
  });

  const items = row.topic_items
    ? String(row.topic_items).split(",").map((item) => item.trim()).filter(isCommonItem)
    : [];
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
    kind: "found",
    record: {
      id: String(row.id),
      category: { id: String(row.category_id), name: String(row.category_name) },
      topic: row.topic_id
        ? { id: String(row.topic_id), name: String(row.topic_name), items }
        : null,
      writingType,
      expectation: pick("expectation"),
      reality: realityAddedAt ? pick("reality") : null,
      retryAdvice: row.retry_advice ? String(row.retry_advice) : null,
      tags: tags.rows.map((tag) => ({
        groupId: String(tag.group_id),
        groupName: String(tag.group_name),
        valueId: String(tag.value_id),
        valueName: String(tag.value_name),
      })),
      isPublic: Number(row.is_public) === 1,
      createdAt: String(row.created_at),
      expectationUpdatedAt: String(row.expectation_updated_at),
      realityAddedAt,
    },
  };
}
