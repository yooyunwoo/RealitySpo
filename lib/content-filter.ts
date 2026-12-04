// 명백한 욕설만 검사한다. 띄어쓰기나 기호로 나눈 표현도 확인한다.
const BLOCKED = ["씨발", "시발", "씨팔", "개새끼", "병신", "좆", "지랄", "fuck", "shit"];

export function containsProfanity(value: string): boolean {
  const normalized = value.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "")
    .replace(/시발점|시발역/g, "");
  return BLOCKED.some((word) => normalized.includes(word));
}
