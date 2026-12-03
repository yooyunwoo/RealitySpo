// 테스트용 DB 도우미. 테스트 파일마다 메모리 DB가 따로 있지만, 같은 파일의 테스트끼리는 공유하므로 필요하면 비운다.
import { getDb } from "@/lib/db";

/** 경험 기록을 모두 지운다 (카탈로그는 그대로 둔다). */
export async function clearRecords(): Promise<void> {
  const db = await getDb();
  await db.batch(["DELETE FROM flags", "DELETE FROM record_tags", "DELETE FROM records"], "write");
}

/** 운영자가 DB 대시보드에서 하는 숨김을 재현한다. */
export async function setHidden(recordId: string, hidden: boolean): Promise<void> {
  const db = await getDb();
  await db.execute({ sql: "UPDATE records SET is_hidden = ? WHERE id = ?", args: [hidden ? 1 : 0, recordId] });
}

/** 운영자가 DB 대시보드에서 보는 신고 목록 */
export async function listFlags(recordId: string) {
  const db = await getDb();
  const result = await db.execute({
    sql: "SELECT record_id, reason, detail, status FROM flags WHERE record_id = ? ORDER BY id",
    args: [recordId],
  });
  return result.rows.map((row) => ({ ...row }));
}
