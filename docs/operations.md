# 운영 메모: 신고 처리

관리자 화면은 없다. 운영자는 Turso 대시보드(데이터베이스 → SQL 콘솔)에서 아래 SQL을 실행해 신고를 처리한다.

- 신고는 `flags` 테이블에 쌓인다. 신고만으로는 기록이 숨겨지지 않는다 (**신고된 기록**은 계속 공개되고 집계에 들어간다).
- 기록을 숨기려면 `records.is_hidden`을 1로 바꾼다 (**숨긴 기록**). 바로 공개 기록 목록, 고유 주소 조회, 집계, 현실 리포트에서 빠진다. 작성자는 기록 비밀번호로 열면 숨겨졌다는 안내를 본다.
- `flags.status`는 처리 결과를 남기는 메모다: `pending`(확인 전), `kept`(유지), `hidden`(숨김), `deleted`(삭제). 화면 동작에는 영향이 없다.

## 1. 확인 전 신고 보기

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

## 2. 처리하기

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

## 3. 숨긴 기록 보기

```sql
SELECT id, writing_type, created_at, retry_advice FROM records WHERE is_hidden = 1;
```
