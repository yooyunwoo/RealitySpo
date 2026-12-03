// HTTP API 테스트 도우미: 화면이 보내는 것과 같은 요청을 라우트 핸들러에 보낸다.
import { GET as getCatalogRoute } from "@/app/api/catalog/route";
import { POST as createRecordRoute } from "@/app/api/records/route";
import { POST as openRecordRoute } from "@/app/api/records/[id]/open/route";
import { POST as flagRecordRoute } from "@/app/api/records/[id]/flags/route";
import {
  DELETE as deleteRecordRoute,
  GET as getPublicRecordRoute,
  PATCH as updateRecordRoute,
} from "@/app/api/records/[id]/route";
import { GET as listPublicRecordsRoute } from "@/app/api/public-records/route";
import { GET as aggregatesRoute } from "@/app/api/aggregates/route";
import { GET as reportsRoute } from "@/app/api/reports/route";
import { POST as suggestionsRoute } from "@/app/api/suggestions/route";
import { GET as otherRecordsRoute } from "@/app/api/other-records/route";

const BASE = "http://localhost";

function jsonRequest(path: string, body: unknown): Request {
  return new Request(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

export async function getCatalog() {
  return getCatalogRoute(new Request(`${BASE}/api/catalog`));
}

export async function createRecord(body: unknown) {
  return createRecordRoute(jsonRequest("/api/records", body));
}

export async function openRecord(id: string, body: unknown) {
  return openRecordRoute(jsonRequest(`/api/records/${id}/open`, body), {
    params: Promise.resolve({ id }),
  });
}

export async function updateRecord(id: string, body: unknown) {
  const request = new Request(`${BASE}/api/records/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return updateRecordRoute(request, { params: Promise.resolve({ id }) });
}

export async function flagRecord(id: string, body: unknown) {
  return flagRecordRoute(jsonRequest(`/api/records/${id}/flags`, body), {
    params: Promise.resolve({ id }),
  });
}

export async function deleteRecord(id: string, body: unknown) {
  const request = new Request(`${BASE}/api/records/${id}`, {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return deleteRecordRoute(request, { params: Promise.resolve({ id }) });
}

export async function getPublicRecord(id: string) {
  return getPublicRecordRoute(new Request(`${BASE}/api/records/${id}`), { params: Promise.resolve({ id }) });
}

export async function listPublicRecords(query: { topicId?: string; tags?: string[] } = {}) {
  const params = new URLSearchParams();
  if (query.topicId) params.set("topicId", query.topicId);
  for (const tag of query.tags ?? []) params.append("tag", tag);
  return listPublicRecordsRoute(new Request(`${BASE}/api/public-records?${params}`));
}

export async function listOtherRecords(query: { categoryId?: string } = {}) {
  const params = new URLSearchParams();
  if (query.categoryId) params.set("categoryId", query.categoryId);
  return otherRecordsRoute(new Request(`${BASE}/api/other-records?${params}`));
}

export async function getAggregates(query: { topicId?: string; tags?: string[] } = {}) {
  const params = new URLSearchParams();
  if (query.topicId) params.set("topicId", query.topicId);
  for (const tag of query.tags ?? []) params.append("tag", tag);
  return aggregatesRoute(new Request(`${BASE}/api/aggregates?${params}`));
}

export async function getReports(query: { topicId?: string; tags?: string[] } = {}) {
  const params = new URLSearchParams();
  if (query.topicId) params.set("topicId", query.topicId);
  for (const tag of query.tags ?? []) params.append("tag", tag);
  return reportsRoute(new Request(`${BASE}/api/reports?${params}`));
}

/** 첫 세부 주제의 조건 태그를 그룹마다 하나씩 고른 값 */
export const FIRST_TOPIC_ID = "first-vibe-coding-webapp";
export const FIRST_TOPIC_TAGS = [
  "major-no",
  "dev-experience-none",
  "tool-cost-free",
  "team-mode-solo",
];

export function retrospectiveBody(overrides: Record<string, unknown> = {}) {
  return {
    topicId: FIRST_TOPIC_ID,
    writingType: "retrospective",
    expectation: { duration: 3, cost: 0, difficulty: 2 },
    reality: { duration: 14, cost: 22000, difficulty: 4 },
    retryAdvice: "핵심 기능부터 만들겠다.",
    tagValueIds: FIRST_TOPIC_TAGS,
    password: "비밀1234",
    ...overrides,
  };
}

export function preRecordBody(overrides: Record<string, unknown> = {}) {
  return {
    topicId: FIRST_TOPIC_ID,
    writingType: "pre-record",
    expectation: { duration: 3, cost: 0, difficulty: 2 },
    tagValueIds: FIRST_TOPIC_TAGS,
    password: "pass1234",
    ...overrides,
  };
}

export async function createSuggestion(body: unknown) {
  return suggestionsRoute(jsonRequest("/api/suggestions", body));
}

/** 세부 주제가 없는 카테고리의 `기타` 회고 작성형 기록 */
export const OTHER_CATEGORY_ID = "housing-independence";
export function otherBody(overrides: Record<string, unknown> = {}) {
  return {
    categoryId: OTHER_CATEGORY_ID,
    writingType: "retrospective",
    title: "첫 자취방 구하기",
    expectationText: "2주면 마음에 드는 방을 찾을 줄 알았다.",
    realityText: "6주 동안 방 12곳을 보고 나서야 계약했다.",
    retryAdvice: "부동산 앱 알림부터 켜 두겠다.",
    password: "비밀1234",
    ...overrides,
  };
}
