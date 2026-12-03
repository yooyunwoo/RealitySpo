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
