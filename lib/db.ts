// Turso(libSQL) 접속은 이 파일 한 곳에서만 한다 (ESLint no-restricted-imports로 강제).
// server-only: 클라이언트 컴포넌트에서 import하면 빌드가 실패한다.
import "server-only";
import { createClient, type Client } from "@libsql/client";
import { SCHEMA_STATEMENTS, SEED_STATEMENTS } from "./schema";

let client: Client | null = null;
let schemaReady: Promise<void> | null = null;

/** 원격 Turso 주소인지. 로컬 파일(file:)이나 메모리 DB(:memory:)에는 토큰이 필요 없다. */
function isRemote(url: string): boolean {
  return /^(libsql|https?|wss?):\/\//.test(url);
}

function createDbClient(): Client {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  // 빠진 변수의 "이름"만 알린다. 값은 절대 출력하지 않는다.
  const missing: string[] = [];
  if (!url) missing.push("TURSO_DATABASE_URL");
  if (url && isRemote(url) && !authToken) missing.push("TURSO_AUTH_TOKEN");
  if (missing.length > 0) {
    const message = `환경변수가 설정되지 않았습니다: ${missing.join(", ")}`;
    console.error(`[db] ${message}`);
    throw new Error(message);
  }

  return createClient({ url: url!, authToken: authToken || undefined });
}

async function migrate(db: Client): Promise<void> {
  // 표 만들기와 초기 카탈로그(시드)는 모두 "없을 때만" 실행되므로 여러 번 돌려도 안전하다.
  await db.batch([...SCHEMA_STATEMENTS, ...SEED_STATEMENTS], "write");
}

function ensureSchema(db: Client): Promise<void> {
  if (!schemaReady) {
    schemaReady = migrate(db).catch((error: unknown) => {
      // 실패하면 다음 요청에서 다시 시도한다.
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

/** 표와 초기 카탈로그가 준비된 DB 클라이언트를 돌려준다. */
export async function getDb(): Promise<Client> {
  if (!client) {
    client = createDbClient();
  }
  await ensureSchema(client);
  return client;
}

/** 로그용: 오류 메시지에 접속 주소가 섞일 수 있으므로 종류와 코드만 남긴다. */
export function describeDbError(error: unknown): string {
  if (error instanceof Error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? `${error.name} (${code})` : error.name;
  }
  return "Unknown error";
}
