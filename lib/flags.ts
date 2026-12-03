// 신고 접수. 접수만 하고 기록은 숨기지 않는다 (신고된 기록은 계속 공개되고 집계에 들어간다).
// 숨김·삭제는 운영자가 DB 대시보드에서 확인한 뒤 한다. 서버에서만 사용.
import "server-only";
import { getDb } from "./db";
import { FLAG_DETAIL_MAX_LENGTH, isFlagReason, type FlagReason } from "./experience";
import { IS_PUBLIC_RECORD } from "./records";

export type FlagInput = { reason: FlagReason; detail: string | null };

export function parseFlag(body: unknown): { ok: true; flag: FlagInput } | { ok: false; errors: string[] } {
  if (typeof body !== "object" || body === null) return { ok: false, errors: ["신고 내용을 보내 주세요."] };
  const { reason, detail } = body as { reason?: unknown; detail?: unknown };

  const errors: string[] = [];
  if (!isFlagReason(reason)) errors.push("신고 사유를 골라 주세요.");
  let text: string | null = null;
  if (detail !== undefined && detail !== null) {
    if (typeof detail !== "string") errors.push("자세한 내용은 글로 적어 주세요.");
    else {
      text = detail.trim() || null;
      if (text && text.length > FLAG_DETAIL_MAX_LENGTH) {
        errors.push(`자세한 내용은 ${FLAG_DETAIL_MAX_LENGTH}자까지 쓸 수 있습니다.`);
      }
    }
  }
  if (errors.length > 0 || !isFlagReason(reason)) return { ok: false, errors };
  return { ok: true, flag: { reason, detail: text } };
}

export type FlagResult = { kind: "flagged" } | { kind: "not-found" } | { kind: "not-public" };

/** 공개 기록에만 신고를 접수한다. */
export async function flagRecord(recordId: string, flag: FlagInput): Promise<FlagResult> {
  const db = await getDb();
  const inserted = await db.execute({
    sql: `INSERT INTO flags (record_id, reason, detail, status, created_at)
          SELECT r.id, ?, ?, 'pending', ? FROM records r WHERE r.id = ? AND ${IS_PUBLIC_RECORD}`,
    args: [flag.reason, flag.detail, new Date().toISOString(), recordId],
  });
  if (inserted.rowsAffected > 0) return { kind: "flagged" };

  const exists = await db.execute({ sql: "SELECT 1 FROM records WHERE id = ?", args: [recordId] });
  return exists.rows.length > 0 ? { kind: "not-public" } : { kind: "not-found" };
}
