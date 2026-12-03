// 카탈로그(경험 카테고리, 세부 주제, 공통 항목, 조건 태그)를 읽는다. 쓰기는 운영자가 DB 대시보드에서 한다.
import "server-only";
import { getDb } from "./db";
import { isCommonItem, type Category, type Topic } from "./experience";

/** 모든 경험 카테고리를 정렬 순서대로 돌려준다. 세부 주제가 없는 카테고리에도 `기타`로 기록할 수 있다. */
export async function getCatalog(): Promise<Category[]> {
  const db = await getDb();
  const [categories, topics, groups, values] = await db.batch(
    [
      "SELECT id, name FROM categories ORDER BY sort_order, name",
      "SELECT id, category_id, name, items FROM topics ORDER BY sort_order, name",
      "SELECT id, topic_id, name FROM tag_groups ORDER BY sort_order, name",
      "SELECT id, tag_group_id, name FROM tag_values ORDER BY sort_order, name",
    ],
    "read",
  );

  const topicList: Topic[] = topics.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    categoryId: String(row.category_id),
    items: String(row.items)
      .split(",")
      .map((item) => item.trim())
      .filter(isCommonItem),
    tagGroups: groups.rows
      .filter((group) => group.topic_id === row.id)
      .map((group) => ({
        id: String(group.id),
        name: String(group.name),
        values: values.rows
          .filter((value) => value.tag_group_id === group.id)
          .map((value) => ({ id: String(value.id), name: String(value.name) })),
      })),
  }));

  return categories.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    topics: topicList.filter((topic) => topic.categoryId === row.id),
  }));
}

/** 세부 주제가 하나 이상 있는 카테고리만 (공개 기록 필터, 세부 주제 목록용) */
export function withTopics(categories: Category[]): Category[] {
  return categories.filter((category) => category.topics.length > 0);
}

export async function findCategory(categoryId: string): Promise<Category | null> {
  const catalog = await getCatalog();
  return catalog.find((category) => category.id === categoryId) ?? null;
}

export async function findTopic(topicId: string): Promise<Topic | null> {
  const catalog = await getCatalog();
  for (const category of catalog) {
    const topic = category.topics.find((candidate) => candidate.id === topicId);
    if (topic) return topic;
  }
  return null;
}
