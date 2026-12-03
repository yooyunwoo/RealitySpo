// 소유 키: 경험 기록을 작성한 브라우저에만 저장되는 무작위 비밀 값. 서버에서만 사용.
// 작성자는 아무것도 입력하지 않는다. 기록을 만들 때 서버가 발급해 브라우저에 한 번 돌려주고,
// 서버에는 해시만 남긴다. 고치기·공개 전환·삭제는 이 키를 가진 브라우저만 할 수 있다.
import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** 256비트 무작위 값. 추측할 수 없으므로 느린 해시(scrypt 등) 대신 SHA-256으로 충분하다. */
export function newOwnerKey(): string {
  return randomBytes(32).toString("base64url");
}

export function hashOwnerKey(ownerKey: string): string {
  return createHash("sha256").update(ownerKey).digest("base64url");
}

export function verifyOwnerKey(ownerKey: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const expected = Buffer.from(storedHash);
  const actual = Buffer.from(hashOwnerKey(ownerKey));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
