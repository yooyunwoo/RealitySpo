// 라우트 핸들러가 함께 쓰는 응답 도우미. 서버에서만 사용.
import "server-only";
import { describeDbError } from "./db";

export function errorResponse(status: number, errors: string[]): Response {
  return Response.json({ errors }, { status });
}

/** 요청 본문을 JSON으로 읽는다. 형식이 틀리면 undefined. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/** 예상하지 못한 오류: 자세한 내용(접속 주소 등)은 숨기고 종류만 로그에 남긴다. */
export function serverError(where: string, error: unknown): Response {
  console.error(`[${where}] ${describeDbError(error)}`);
  return errorResponse(500, ["잠시 후 다시 시도해 주세요."]);
}

/** 요청 본문의 소유 키. 없거나 글자가 아니면 null. */
export function readOwnerKey(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const ownerKey = (body as { ownerKey?: unknown }).ownerKey;
  return typeof ownerKey === "string" ? ownerKey : null;
}

/** 소유 키가 맞지 않을 때의 안내 */
export const NOT_OWNER_MESSAGE = "이 기록을 작성한 브라우저에서만 고치거나 지울 수 있습니다.";
