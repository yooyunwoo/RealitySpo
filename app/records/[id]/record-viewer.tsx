"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ItemInputs, toDraft, toValues, type ItemDraft } from "@/app/components/item-inputs";
import { CategoryReportLink, PublicRecordView, RecordComparison, TagChips } from "@/app/components/record-parts";
import {
  ANSWER_MAX_LENGTH,
  OTHER_TEXT_MAX_LENGTH,
  RETRY_ADVICE_MAX_LENGTH,
  WRITING_TYPE_INFO,
  formatDate,
  recordTitle,
  type OwnerRecord,
  type PublicRecord,
} from "@/lib/experience";
import { guideFor, guideItemMap } from "@/lib/category-guide";
import { forgetRecord, ownerKeyOf, subscribeRecentRecords } from "@/lib/recent-records";
import { FlagForm } from "./flag-form";

/**
 * 경험 기록 화면.
 * - 이 브라우저가 그 기록의 소유 키를 가지고 있으면(작성한 브라우저) 바로 열어 고치기·공개 설정·삭제를 보여 준다.
 * - 아니면 공개 기록일 때만 내용을 보여 준다. 공개되지 않은 기록은 작성한 브라우저에서만 열 수 있다.
 * 소유 키는 서버에 본문으로만 보낸다.
 */
export function RecordViewer({ id, publicRecord }: { id: string; publicRecord: PublicRecord | null }) {
  const ownerKey = useSyncExternalStore(
    subscribeRecentRecords,
    () => ownerKeyOf(id),
    () => null,
  );
  const [opened, setOpened] = useState<{ key: string; record: OwnerRecord | null } | null>(null);
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    if (!ownerKey) return;
    let cancelled = false;
    fetch(`/api/records/${encodeURIComponent(id)}/open`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ownerKey }),
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!cancelled) setOpened({ key: ownerKey, record: response.ok ? payload.record : null });
      })
      .catch(() => {
        if (!cancelled) setOpened({ key: ownerKey, record: null });
      });
    return () => {
      cancelled = true;
    };
  }, [id, ownerKey]);

  if (deleted) {
    return (
      <div className="mx-auto max-w-sm space-y-3 rounded-2xl border border-line bg-card p-4 sm:p-6 text-center">
        <h1 className="text-xl font-bold">경험 기록을 삭제했습니다</h1>
                <Link href="/" className="inline-block rounded-full bg-ink px-5 py-2.5 font-medium text-paper">
          처음으로
        </Link>
      </div>
    );
  }

  const record = opened && opened.key === ownerKey ? opened.record : null;
  if (ownerKey && record) {
    return (
      <RecordDetail
        record={record}
        ownerKey={ownerKey}
        onUpdated={(updated) => setOpened({ key: ownerKey, record: updated })}
        onDeleted={() => {
          forgetRecord(record.id);
          setDeleted(true);
        }}
      />
    );
  }

  // 소유 키로 여는 중
  if (ownerKey && (!opened || opened.key !== ownerKey)) {
    return <p className="text-muted">내 기록을 여는 중…</p>;
  }

  if (!publicRecord) {
    return (
      <div className="mx-auto max-w-sm space-y-3 rounded-2xl border border-line bg-card p-4 sm:p-6 text-center">
        <h1 className="text-xl font-bold">공개되지 않은 경험 기록입니다</h1>
        <Link href="/" className="inline-block rounded-full bg-ink px-5 py-2.5 font-medium text-paper">
          처음으로
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <PublicRecordView record={publicRecord} />
      <FlagForm recordId={id} />
    </div>
  );
}

type EditMode = "expectation" | "reality" | null;

function RecordDetail({
  record,
  ownerKey,
  onUpdated,
  onDeleted,
}: {
  record: OwnerRecord;
  ownerKey: string;
  onUpdated: (record: OwnerRecord) => void;
  onDeleted: () => void;
}) {
  const [mode, setMode] = useState<EditMode>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inProgress = !record.reality;

  function saved(updated: OwnerRecord, message: string) {
    onUpdated(updated);
    setMode(null);
    setNotice(message);
  }

  return (
    <article className="space-y-6">
      <header className="space-y-3">
        <p className="text-sm text-muted">{record.category.name}{record.subcategory && ` · ${record.subcategory}`}</p>
        <h1 className="text-2xl font-bold">{recordTitle(record)}</h1>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-ink px-3 py-1 text-paper">{WRITING_TYPE_INFO[record.writingType].label}</span>
          <span className="rounded-full border border-line px-3 py-1">{record.isPublic ? "공개" : "비공개"}</span>
          {inProgress && <span className="rounded-full bg-expect-soft px-3 py-1 text-expect">진행 중</span>}
          <TagChips tags={record.tags} />
        </div>
        <p className="text-xs text-muted">
          작성일 {formatDate(record.createdAt)}
          {record.expectationUpdatedAt !== record.createdAt &&
            ` · 사전 예상 수정일 ${formatDate(record.expectationUpdatedAt)}`}
          {record.realityAddedAt && ` · 현실 추가일 ${formatDate(record.realityAddedAt)}`}
        </p>
      </header>

      {notice && (
        <p role="status" className="rounded-lg border border-line bg-card px-4 py-3 text-sm">
          {notice}
        </p>
      )}

      <section className="space-y-5 rounded-2xl border border-line bg-card p-5 sm:p-6">
        <h2 className="text-lg font-bold">내 경험</h2>
        <RecordComparison record={record} embedded />
        {record.retryAdvice && mode !== "reality" && (
          <section className="border-t border-line pt-5">
            <h3 className="mb-2 text-sm font-bold">다시 한다면?</h3>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{record.retryAdvice}</p>
          </section>
        )}

      {mode === null && (
        <div className="flex flex-wrap gap-3 border-t border-line pt-5">
          {inProgress ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setMode("reality");
                  setNotice(null);
                }}
                className="rounded-full bg-accent px-5 py-2.5 font-medium text-white hover:opacity-90"
              >
                현실 추가하기
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("expectation");
                  setNotice(null);
                }}
                className="rounded-full border border-ink px-5 py-2.5 font-medium hover:bg-ink hover:text-paper"
              >
                사전 예상 고치기
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode("reality");
                setNotice(null);
              }}
              className="rounded-full border border-ink px-5 py-2.5 font-medium hover:bg-ink hover:text-paper"
            >
              기록 수정하기
            </button>
          )}
        </div>
      )}
      </section>

      {mode === "expectation" && (
        <ExpectationEditor
          record={record}
          ownerKey={ownerKey}
          onCancel={() => setMode(null)}
          onSaved={(updated) => saved(updated, "사전 예상을 고쳤습니다.")}
        />
      )}
      {mode === "reality" && (
        <RealityEditor
          record={record}
          ownerKey={ownerKey}
          onCancel={() => setMode(null)}
          onSaved={(updated) =>
            saved(updated, inProgress ? "현실을 추가했습니다. 이제 사전 예상은 고칠 수 없습니다." : "현실을 고쳤습니다.")
          }
        />
      )}

      {mode === null && (
        <SharingPanel
          record={record}
          ownerKey={ownerKey}
          onSaved={(updated) =>
            saved(
              updated,
              updated.isPublic
                ? "공개했습니다. 이제 누구나 고유 주소와 공개 기록 목록에서 볼 수 있습니다."
                : "비공개로 바꿨습니다. 공개 기록 목록에서 바로 빠졌습니다.",
            )
          }
          onDeleted={onDeleted}
        />
      )}
      {record.other && <CategoryReportLink category={record.category} />}
    </article>
  );
}

/** 경험 기록 고치기 요청. 실패하면 서버가 준 오류 문장을 돌려준다. */
async function patchRecord(
  id: string,
  body: Record<string, unknown>,
): Promise<{ ok: true; record: OwnerRecord } | { ok: false; errors: string[] }> {
  try {
    const response = await fetch(`/api/records/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { ok: true, record: payload.record };
    return { ok: false, errors: payload.errors ?? ["저장하지 못했습니다."] };
  } catch {
    return { ok: false, errors: ["네트워크 오류로 저장하지 못했습니다."] };
  }
}

function EditorShell({
  title,
  hint,
  errors,
  saving,
  submitLabel,
  onSubmit,
  onCancel,
  children,
}: {
  title: string;
  hint?: string;
  errors: string[];
  saving: boolean;
  submitLabel: string;
  onSubmit: () => void;
  onCancel: () => void;
  children: React.ReactNode;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="space-y-5 rounded-2xl border border-line bg-card p-4 sm:p-6"
    >
      <div>
        <h2 className="font-bold">{title}</h2>
        {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      </div>
      {children}
      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-lg border border-accent bg-accent-soft px-4 py-3 text-sm text-accent">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-accent px-5 py-2.5 font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "저장하는 중…" : submitLabel}
        </button>
        <button type="button" onClick={onCancel} className="rounded-full px-5 py-2.5 font-medium text-muted hover:bg-paper">
          취소
        </button>
      </div>
    </form>
  );
}

/** `기타` 기록의 서술형 사전 예상·현실 입력 */
function OtherTextInput({
  label,
  value,
  onChange,
  max = OTHER_TEXT_MAX_LENGTH,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  max?: number;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={max}
        required
        rows={max === OTHER_TEXT_MAX_LENGTH ? 4 : 2}
        placeholder={placeholder}
        className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
      />
    </label>
  );
}

type EditorProps = {
  record: OwnerRecord;
  ownerKey: string;
  onCancel: () => void;
  onSaved: (record: OwnerRecord) => void;
};

function ExpectationEditor({ record, ownerKey, onCancel, onSaved }: EditorProps) {
  const items = record.topic?.items ?? guideFor(record.category.id).items.map((entry) => entry.item);
  const labels = record.other ? guideItemMap(record.category.id) : undefined;
  const [draft, setDraft] = useState<ItemDraft>(() => toDraft(record.expectation));
  const [text, setText] = useState(record.other?.expectationText ?? "");
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    const change = record.other
      ? { expectationText: text, expectation: toValues(draft, items) }
      : { expectation: toValues(draft, items) };
    const result = await patchRecord(record.id, { ownerKey, ...change });
    setSaving(false);
    if (result.ok) onSaved(result.record);
    else setErrors(result.errors);
  }

  return (
    <EditorShell
      title="사전 예상 고치기"
      errors={errors}
      saving={saving}
      submitLabel="사전 예상 저장"
      onSubmit={submit}
      onCancel={onCancel}
    >
      {record.other ? (
        <>
          <ItemInputs
            name="edit-expectation"
            items={items}
            labels={labels}
            draft={draft}
            onChange={setDraft}
            tone="expect"
            optionalNumbers
          />
          <OtherTextInput label="어떨 거라 예상했나요?" value={text} onChange={setText} />
        </>
      ) : (
        <ItemInputs name="edit-expectation" items={items} draft={draft} onChange={setDraft} tone="expect" />
      )}
    </EditorShell>
  );
}

function RealityEditor({ record, ownerKey, onCancel, onSaved }: EditorProps) {
  const items = record.topic?.items ?? guideFor(record.category.id).items.map((entry) => entry.item);
  const labels = record.other ? guideItemMap(record.category.id) : undefined;
  const adding = !record.reality;
  const [draft, setDraft] = useState<ItemDraft>(() => toDraft(record.reality));
  const { questions, answerExamples } = guideFor(record.category.id);
  const [answers, setAnswers] = useState<string[]>(() =>
    questions.map((question) => record.other?.answers.find((entry) => entry.question === question)?.answer ?? ""),
  );
  const [retryAdvice, setRetryAdvice] = useState(record.retryAdvice ?? "");
  const [lockConfirmed, setLockConfirmed] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    const result = await patchRecord(record.id, {
      ownerKey,
      ...(record.other ? { answers, reality: toValues(draft, items) } : { reality: toValues(draft, items) }),
      retryAdvice: retryAdvice.trim() ? retryAdvice : null,
    });
    setSaving(false);
    if (result.ok) onSaved(result.record);
    else setErrors(result.errors);
  }

  return (
    <EditorShell
      title={adding ? "현실 추가하기" : "현실·다시 한다면? 고치기"}
      errors={errors}
      saving={saving}
      submitLabel={adding ? "현실 추가" : "저장"}
      onSubmit={submit}
      onCancel={onCancel}
    >
      {record.other ? (
        <>
          <ItemInputs
            name="edit-reality"
            items={items}
            labels={labels}
            draft={draft}
            onChange={setDraft}
            tone="accent"
            optionalNumbers
          />
          {questions.map((question, index) => (
            <OtherTextInput
              key={question}
              label={question}
              value={answers[index]}
              max={ANSWER_MAX_LENGTH}
              placeholder={answerExamples[index]}
              onChange={(value) => setAnswers(answers.map((answer, i) => (i === index ? value : answer)))}
            />
          ))}
        </>
      ) : (
        <ItemInputs name="edit-reality" items={items} draft={draft} onChange={setDraft} tone="accent" />
      )}
      <label className="block">
        <span className="text-sm font-medium">다시 한다면? (선택)</span>
        <textarea
          value={retryAdvice}
          onChange={(event) => setRetryAdvice(event.target.value)}
          maxLength={RETRY_ADVICE_MAX_LENGTH}
          rows={4}
          className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
        />
      </label>
      {adding && (
        <label className="flex items-start gap-2 rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">
          <input
            type="checkbox"
            checked={lockConfirmed}
            required
            onChange={(event) => setLockConfirmed(event.target.checked)}
            className="mt-1"
          />
          <span>현실을 추가하면 사전 예상은 더 이상 고칠 수 없다는 것을 확인했습니다.</span>
        </label>
      )}
    </EditorShell>
  );
}

/** 공개 여부 바꾸기와 삭제 */
function SharingPanel({
  record,
  ownerKey,
  onSaved,
  onDeleted,
}: {
  record: OwnerRecord;
  ownerKey: string;
  onSaved: (record: OwnerRecord) => void;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const canPublish = record.reality !== null;

  async function togglePublic() {
    setBusy(true);
    setErrors([]);
    const result = await patchRecord(record.id, { ownerKey, isPublic: !record.isPublic });
    setBusy(false);
    if (result.ok) onSaved(result.record);
    else setErrors(result.errors);
  }

  async function remove() {
    setBusy(true);
    setErrors([]);
    try {
      const response = await fetch(`/api/records/${encodeURIComponent(record.id)}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ownerKey }),
      });
      if (response.ok) {
        onDeleted();
        return;
      }
      const payload = await response.json().catch(() => ({}));
      setErrors(payload.errors ?? ["삭제하지 못했습니다."]);
    } catch {
      setErrors(["네트워크 오류로 삭제하지 못했습니다."]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 border-t border-line pt-5">
      <div>
        <h2 className="text-sm font-bold">공개 설정</h2>
        <p className="mt-1 text-sm text-muted">
          {record.isHidden
            ? "운영자가 숨긴 기록입니다."
            : record.isPublic
            ? "공개 중"
            : canPublish
              ? "나만 보기"
              : "현실을 추가하면 공개할 수 있습니다."}
        </p>
      </div>
      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-lg border border-accent bg-accent-soft px-4 py-3 text-sm text-accent">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={togglePublic}
          disabled={busy || (!record.isPublic && !canPublish)}
          className="rounded-full border border-ink px-5 py-2.5 font-medium hover:bg-ink hover:text-paper disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink"
        >
          {record.isPublic ? "비공개로 바꾸기" : "공개하기"}
        </button>
        {confirmingDelete ? (
          <span className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-accent">삭제하면 되돌릴 수 없습니다.</span>
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className="rounded-full bg-accent px-4 py-2 font-medium text-white disabled:opacity-50"
            >
              정말 삭제
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              className="rounded-full px-4 py-2 text-muted hover:bg-paper"
            >
              취소
            </button>
          </span>
        ) : (
          <details className="text-sm text-muted">
            <summary className="cursor-pointer px-2 py-2 underline underline-offset-4">기록 관리</summary>
            <button type="button" onClick={() => setConfirmingDelete(true)} className="mt-2 rounded-full px-4 py-2 font-medium text-accent hover:bg-accent-soft">삭제하기</button>
          </details>
        )}
      </div>
    </section>
  );
}
