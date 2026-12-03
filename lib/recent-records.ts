// "최근 내 기록": 이 브라우저에서 작성한 경험 기록 목록.
// 브라우저 저장소(localStorage)에만 둔다. 기록마다 소유 키를 함께 두어, 이 브라우저에서 그 기록을 고치고 지울 수 있게 한다.
// 기록 내용은 저장하지 않는다. 소유 키는 이 브라우저 밖으로는 고치기·삭제 요청 본문으로만 나간다.
import type { WritingType } from "./experience";

export type RecentRecord = {
  id: string;
  topicName: string;
  writingType: WritingType;
  createdAt: string;
  /** 소유 키. 예전에 저장된 항목에는 없을 수 있다. */
  ownerKey?: string;
};

const STORAGE_KEY = "realityspo:recent-records";
const MAX_RECENT = 20;
const CHANGE_EVENT = "realityspo:recent-records-change";

const EMPTY: RecentRecord[] = [];
let cachedText: string | null = null;
let cachedList: RecentRecord[] = EMPTY;

function isRecentRecord(value: unknown): value is RecentRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.topicName === "string" &&
    typeof record.writingType === "string" &&
    typeof record.createdAt === "string" &&
    (record.ownerKey === undefined || typeof record.ownerKey === "string")
  );
}

/** 저장된 목록. 같은 내용이면 같은 배열을 돌려준다 (useSyncExternalStore용). */
export function readRecentRecords(): RecentRecord[] {
  let text: string | null = null;
  try {
    text = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return EMPTY;
  }
  if (text === cachedText) return cachedList;
  cachedText = text;
  try {
    const parsed: unknown = text ? JSON.parse(text) : [];
    cachedList = Array.isArray(parsed) ? parsed.filter(isRecentRecord) : EMPTY;
  } catch {
    cachedList = EMPTY;
  }
  return cachedList;
}

/** 서버에서 그릴 때는 목록이 없다. */
export function readRecentRecordsOnServer(): RecentRecord[] {
  return EMPTY;
}

/** 이 브라우저가 가진 그 기록의 소유 키 */
export function ownerKeyOf(id: string): string | null {
  return readRecentRecords().find((item) => item.id === id)?.ownerKey ?? null;
}

/**
 * 맨 앞에 넣는다. 이미 있으면 앞으로 옮기고, 새 값에 소유 키가 없으면 있던 소유 키를 지킨다.
 * 소유 키가 있는 항목은 개수 제한으로 밀려나지 않게 한다 (밀려나면 그 기록을 다시는 고칠 수 없으므로).
 */
export function rememberRecord(record: RecentRecord): void {
  const existing = readRecentRecords();
  const ownerKey = record.ownerKey ?? existing.find((item) => item.id === record.id)?.ownerKey;
  const others = existing.filter((item) => item.id !== record.id);
  const owned = others.filter((item) => item.ownerKey);
  const rest = others.filter((item) => !item.ownerKey);
  const next = [{ ...record, ...(ownerKey ? { ownerKey } : {}) }, ...owned, ...rest.slice(0, Math.max(0, MAX_RECENT - 1 - owned.length))];
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // 저장소를 쓸 수 없는 브라우저(사생활 보호 모드 등)에서는 기억하지 않는다.
  }
}

export function forgetRecord(id: string): void {
  const next = readRecentRecords().filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // 무시
  }
}

/** 다른 탭에서 바뀌거나(storage) 이 탭에서 바뀌면(CHANGE_EVENT) 알린다. */
export function subscribeRecentRecords(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}
