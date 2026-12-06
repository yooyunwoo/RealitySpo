export type PreparationItem = { id: string; text: string; done: boolean; sourceId?: string; sourceTitle?: string; sourceLabel?: string };

const KEY = "realityspo:preparation-list";
const EVENT = "realityspo:preparation-list-change";
const EMPTY: PreparationItem[] = [];
let cachedText: string | null = null;
let cachedItems: PreparationItem[] = EMPTY;

export function readPreparationList(): PreparationItem[] {
  try {
    const text = window.localStorage.getItem(KEY);
    if (text === cachedText) return cachedItems;
    cachedText = text;
    const data: unknown = text ? JSON.parse(text) : [];
    cachedItems = Array.isArray(data) ? data.filter((item): item is PreparationItem =>
      item !== null && typeof item === "object" && typeof item.id === "string" &&
      typeof item.text === "string" && typeof item.done === "boolean" &&
      (item.sourceId === undefined || typeof item.sourceId === "string") &&
      (item.sourceTitle === undefined || typeof item.sourceTitle === "string") &&
      (item.sourceLabel === undefined || typeof item.sourceLabel === "string")) : EMPTY;
    return cachedItems;
  } catch {
    cachedText = null;
    cachedItems = EMPTY;
    return EMPTY;
  }
}

export function readPreparationListOnServer(): PreparationItem[] { return EMPTY; }

export function writePreparationList(items: PreparationItem[]): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch { return false; }
}

export function subscribePreparationList(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => { window.removeEventListener("storage", onChange); window.removeEventListener(EVENT, onChange); };
}
