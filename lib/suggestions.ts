// 제안 접수: 목록에 없는 경험 카테고리·세부 주제·조건 태그를 추가해 달라는 요청을 저장만 한다.
// 받아들이거나 거절하는 것은 운영자가 DB 대시보드에서 한다. 서버에서만 사용.
import "server-only";
import { getDb } from "./db";
import { SUGGESTION_MAX_LENGTH, isSuggestionKind, type SuggestionKind } from "./experience";

export type SuggestionInput = { kind: SuggestionKind; content: string };

export function parseSuggestion(
  body: unknown,
): { ok: true; suggestion: SuggestionInput } | { ok: false; errors: string[] } {
  if (typeof body !== "object" || body === null) return { ok: false, errors: ["제안 내용을 보내 주세요."] };
  const { kind, content } = body as { kind?: unknown; content?: unknown };

  const errors: string[] = [];
  if (!isSuggestionKind(kind)) errors.push("무엇을 제안하는지(경험 카테고리, 세부 주제, 조건 태그) 골라 주세요.");
  const text = typeof content === "string" ? content.trim() : "";
  if (!text) errors.push("제안 내용을 적어 주세요.");
  else if (text.length > SUGGESTION_MAX_LENGTH) errors.push(`제안 내용은 ${SUGGESTION_MAX_LENGTH}자까지 쓸 수 있습니다.`);

  if (errors.length > 0 || !isSuggestionKind(kind)) return { ok: false, errors };
  return { ok: true, suggestion: { kind, content: text } };
}

export async function createSuggestion(suggestion: SuggestionInput): Promise<void> {
  const db = await getDb();
  await db.execute({
    sql: "INSERT INTO suggestions (kind, content, status, created_at) VALUES (?, ?, 'pending', ?)",
    args: [suggestion.kind, suggestion.content, new Date().toISOString()],
  });
}
