# 운영 메모

신고 처리, `기타` 기록 모아 보기, 제안 검토 방법.

관리자 화면은 없다. 운영자는 Turso 대시보드(데이터베이스 → SQL 콘솔)에서 아래 SQL을 실행한다.

# 신고 처리

- 신고는 `flags` 테이블에 쌓인다. 신고만으로는 기록이 숨겨지지 않는다 (**신고된 기록**은 계속 공개되고 집계에 들어간다).
- 기록을 숨기려면 `records.is_hidden`을 1로 바꾼다 (**숨긴 기록**). 바로 공개 기록 목록, 고유 주소 조회, 집계, 현실 리포트에서 빠진다. 작성자는 작성한 브라우저에서 열면 숨겨졌다는 안내를 본다.
- `flags.status`는 처리 결과를 남기는 메모다: `pending`(확인 전), `kept`(유지), `hidden`(숨김), `deleted`(삭제). 화면 동작에는 영향이 없다.

## 확인 전 신고 보기

```sql
SELECT f.record_id, COUNT(*) AS flags,
       GROUP_CONCAT(f.reason) AS reasons,
       GROUP_CONCAT(f.detail, ' / ') AS details,
       MIN(f.created_at) AS first_flagged_at,
       r.retry_advice
FROM flags f JOIN records r ON r.id = f.record_id
WHERE f.status = 'pending'
GROUP BY f.record_id
ORDER BY flags DESC, first_flagged_at;
```

사유 코드: `personal-info` 개인정보 노출, `spam` 광고·홍보, `abuse` 욕설·비방, `false-record` 장난·거짓으로 보이는 기록, `other` 기타.
기록 내용은 `https://<배포 주소>/records/<record_id>`에서 볼 수 있다.

## 처리하기

`<record_id>` 자리에 위에서 확인한 값을 넣는다.

**유지** (문제 없음)

```sql
UPDATE flags SET status = 'kept' WHERE record_id = '<record_id>' AND status = 'pending';
```

**숨기기**

```sql
UPDATE records SET is_hidden = 1 WHERE id = '<record_id>';
UPDATE flags SET status = 'hidden' WHERE record_id = '<record_id>' AND status = 'pending';
```

숨김을 풀려면 `UPDATE records SET is_hidden = 0 WHERE id = '<record_id>';`

**삭제** (되돌릴 수 없다. 기록과 조건 태그, 신고가 함께 지워진다)

```sql
DELETE FROM record_tags WHERE record_id = '<record_id>';
DELETE FROM flags WHERE record_id = '<record_id>';
DELETE FROM records WHERE id = '<record_id>';
```

## 숨긴 기록 보기

```sql
SELECT id, writing_type, created_at, retry_advice FROM records WHERE is_hidden = 1;
```

# `기타` 기록 모아 보기

`기타` 기록은 세부 주제(`topic_id`)가 비어 있는 경험 기록이다. 어떤 세부 주제를 새로 만들지 판단하는 자료로만 쓰고, 새 주제를 만들어도 그 주제로 옮기지 않는다.
비공개 기록의 내용도 보이므로, 판단에 필요한 만큼만 보고 밖으로 옮기지 않는다.

카테고리별로 경험 이름 모아 보기 (같은 이름이 많으면 새 세부 주제 후보):

```sql
SELECT c.name AS category, r.other_title AS title, COUNT(*) AS records,
       SUM(r.reality_added_at IS NOT NULL) AS with_reality
FROM records r JOIN categories c ON c.id = r.category_id
WHERE r.topic_id IS NULL
GROUP BY c.name, r.other_title
ORDER BY records DESC, category;
```

내용까지 보기:

```sql
SELECT c.name AS category, r.other_title, r.writing_type, r.expectation_text, r.reality_text, r.created_at
FROM records r JOIN categories c ON c.id = r.category_id
WHERE r.topic_id IS NULL
ORDER BY r.created_at DESC;
```

# 제안 검토

제안은 `suggestions` 테이블에 쌓인다. 종류(`kind`): `category` 경험 카테고리, `topic` 세부 주제, `tag` 조건 태그.
`status`: `pending`(검토 전), `accepted`(받아들임), `rejected`(거절).

검토 전 제안 보기:

```sql
SELECT id, kind, content, created_at FROM suggestions WHERE status = 'pending' ORDER BY created_at;
```

받아들이거나 거절하기 (`<id>`는 위에서 확인한 값):

```sql
UPDATE suggestions SET status = 'accepted' WHERE id = <id>;
UPDATE suggestions SET status = 'rejected' WHERE id = <id>;
```

받아들인 제안은 카탈로그 표에 직접 더한다. 예: 세부 주제와 조건 태그 그룹 하나 더하기

```sql
INSERT INTO topics (id, category_id, name, items, sort_order)
VALUES ('first-studio-apartment', 'housing-independence', '첫 자취방 구하기', 'duration,cost,difficulty', 0);
INSERT INTO tag_groups (id, topic_id, name, sort_order) VALUES ('housing-region', 'first-studio-apartment', '지역', 0);
INSERT INTO tag_values (id, tag_group_id, name, sort_order) VALUES
  ('housing-region-capital', 'housing-region', '수도권', 0),
  ('housing-region-other', 'housing-region', '비수도권', 1);
```

- `items`는 공통 항목(`duration` 기간, `cost` 비용, `difficulty` 난이도) 중 쓸 것을 쉼표로 적는다.
- 동일 조건 비교를 위해 작성자는 태그 그룹마다 값을 하나씩 고른다. 이미 기록이 있는 세부 주제에 태그 그룹을 더하면, 그 전 기록에는 새 그룹의 값이 없어 그 그룹으로 거를 때 빠진다.
- 새 경험 카테고리: `INSERT INTO categories (id, name, sort_order) VALUES ('<id>', '<이름>', <순서>);`
