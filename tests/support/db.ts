// 테스트용 DB 도우미. 테스트 파일마다 메모리 DB가 따로 있지만, 같은 파일의 테스트끼리는 공유하므로 필요하면 비운다.
import { getDb } from "@/lib/db";

/** 경험 기록을 모두 지운다 (카탈로그는 그대로 둔다). */
export async function clearRecords(): Promise<void> {
  const db = await getDb();
  await db.batch(["DELETE FROM record_tags", "DELETE FROM records"], "write");
}
