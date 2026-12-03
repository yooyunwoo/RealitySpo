"use client";

import Link from "next/link";
import { useState } from "react";
import { ItemInputs, toDraft, toValues, type ItemDraft } from "@/app/components/item-inputs";
import { OtherChip, PublicRecordView, RecordComparison, TagChips } from "@/app/components/record-parts";
import {
  OTHER_TEXT_MAX_LENGTH,
  RETRY_ADVICE_MAX_LENGTH,
  WRITING_TYPE_INFO,
  formatDate,
  recordTitle,
  type OwnerRecord,
  type PublicRecord,
} from "@/lib/experience";
import { forgetRecord, rememberRecord } from "@/lib/recent-records";
import { FlagForm } from "./flag-form";

/**
 * 경험 기록 화면.
 * - 공개 기록이면 누구나 내용을 보고, 작성자는 아래에서 기록 비밀번호로 열어 관리한다.
 * - 공개 기록이 아니면 기록 비밀번호를 받아 연다.
 * 비밀번호는 서버에 본문으로만 보내고, 이 화면에 머무는 동안만 메모리에 둔다 (브라우저에 저장하지 않는다).
 */
export function RecordViewer({ id, publicRecord }: { id: string; publicRecord: PublicRecord | null }) {
  const [password, setPassword] = useState("");
  const [record, setRecord] = useState<OwnerRecord | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [ownerFormOpen, setOwnerFormOpen] = useState(!publicRecord);

  async function open(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/records/${encodeURIComponent(id)}/open`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.ok) {
        const opened: OwnerRecord = payload.record;
        setRecord(opened);
        rememberRecord({
          id: opened.id,
          topicName: recordTitle(opened),
          writingType: opened.writingType,
          createdAt: opened.createdAt,
        });
      } else {
        setError(payload.errors?.[0] ?? "기록을 열지 못했습니다.");
      }
    } catch {
      setError("네트워크 오류로 기록을 열지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }

  if (deleted) {
    return (
      <div className="mx-auto max-w-sm space-y-3 rounded-2xl border border-line bg-card p-4 sm:p-6 text-center">
        <h1 className="text-xl font-bold">경험 기록을 삭제했습니다</h1>
        <p className="text-sm text-muted">이 기록은 더 이상 어디에서도 볼 수 없습니다.</p>
        <Link href="/" className="inline-block rounded-full bg-ink px-5 py-2.5 font-medium text-paper">
          처음으로
        </Link>
      </div>
    );
  }

  if (record) {
    return (
      <RecordDetail
        record={record}
        password={password}
        onUpdated={setRecord}
        onDeleted={() => {
          forgetRecord(record.id);
          setDeleted(true);
        }}
      />
    );
  }

  const ownerForm = (
    <form onSubmit={open} className="mx-auto max-w-sm space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
      <div>
        <h1 className="text-xl font-bold">{publicRecord ? "작성자로 열기" : "비공개 경험 기록"}</h1>
        <p className="mt-1 text-sm text-muted">작성할 때 정한 기록 비밀번호를 입력해 주세요.</p>
      </div>
      <input
        type="password"
        value={password}
        required
        autoFocus
        autoComplete="current-password"
        aria-label="기록 비밀번호"
        onChange={(event) => setPassword(event.target.value)}
        className="w-full rounded-lg border border-line bg-paper px-3 py-2"
      />
      {error && (
        <p role="alert" className="text-sm text-accent">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-full bg-ink px-5 py-2.5 font-medium text-paper disabled:opacity-50"
      >
        {loading ? "여는 중…" : "열기"}
      </button>
    </form>
  );

  if (!publicRecord) return ownerForm;

  return (
    <div className="space-y-10">
      <PublicRecordView record={publicRecord} />
      <FlagForm recordId={id} />
      <div className="border-t border-line pt-6">
        {ownerFormOpen ? (
          ownerForm
        ) : (
          <button
            type="button"
            onClick={() => setOwnerFormOpen(true)}
            className="text-sm text-muted underline underline-offset-4 hover:text-ink"
          >
            작성자라면 기록 비밀번호로 열어 고치거나 공개를 거둘 수 있습니다
          </button>
        )}
      </div>
    </div>
  );
}

type EditMode = "expectation" | "reality" | null;

function RecordDetail({
  record,
  password,
  onUpdated,
  onDeleted,
}: {
  record: OwnerRecord;
  password: string;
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
        <p className="text-sm text-muted">{record.category.name}</p>
        <h1 className="text-2xl font-bold">{recordTitle(record)}</h1>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-ink px-3 py-1 text-paper">{WRITING_TYPE_INFO[record.writingType].label}</span>
          <span className="rounded-full border border-line px-3 py-1">{record.isPublic ? "공개" : "비공개"}</span>
          {inProgress && <span className="rounded-full bg-expect-soft px-3 py-1 text-expect">진행 중</span>}
          {record.other && <OtherChip />}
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

      <RecordComparison record={record} />

      {inProgress && (
        <p className="rounded-lg bg-expect-soft px-4 py-3 text-sm text-expect">
          아직 현실을 추가하지 않은 진행 중 기록입니다. 본인만 볼 수 있습니다. 경험을 마치면 현실을 추가해 예상과 비교해
          보세요.
        </p>
      )}

      {record.retryAdvice && mode !== "reality" && (
        <section className="rounded-2xl border border-line bg-card p-4 sm:p-6">
          <h2 className="mb-2 font-bold">다시 한다면?</h2>
          <p className="whitespace-pre-wrap">{record.retryAdvice}</p>
        </section>
      )}

      {mode === null && (
        <div className="flex flex-wrap gap-3">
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
              현실·다시 한다면? 고치기
            </button>
          )}
        </div>
      )}

      {mode === "expectation" && (
        <ExpectationEditor
          record={record}
          password={password}
          onCancel={() => setMode(null)}
          onSaved={(updated) => saved(updated, "사전 예상을 고쳤습니다.")}
        />
      )}
      {mode === "reality" && (
        <RealityEditor
          record={record}
          password={password}
          onCancel={() => setMode(null)}
          onSaved={(updated) =>
            saved(updated, inProgress ? "현실을 추가했습니다. 이제 사전 예상은 고칠 수 없습니다." : "현실을 고쳤습니다.")
          }
        />
      )}

      {mode === null && (
        <SharingPanel
          record={record}
          password={password}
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
  hint: string;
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
        <p className="mt-1 text-sm text-muted">{hint}</p>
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
function OtherTextInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={OTHER_TEXT_MAX_LENGTH}
        required
        rows={4}
        className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
      />
    </label>
  );
}

type EditorProps = {
  record: OwnerRecord;
  password: string;
  onCancel: () => void;
  onSaved: (record: OwnerRecord) => void;
};

function ExpectationEditor({ record, password, onCancel, onSaved }: EditorProps) {
  const items = record.topic?.items ?? [];
  const [draft, setDraft] = useState<ItemDraft>(() => toDraft(record.expectation));
  const [text, setText] = useState(record.other?.expectationText ?? "");
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    const change = record.other ? { expectationText: text } : { expectation: toValues(draft, items) };
    const result = await patchRecord(record.id, { password, ...change });
    setSaving(false);
    if (result.ok) onSaved(result.record);
    else setErrors(result.errors);
  }

  return (
    <EditorShell
      title="사전 예상 고치기"
      hint="현실을 추가하기 전까지만 고칠 수 있습니다. 고친 날짜가 기록에 함께 표시됩니다."
      errors={errors}
      saving={saving}
      submitLabel="사전 예상 저장"
      onSubmit={submit}
      onCancel={onCancel}
    >
      {record.other ? (
        <OtherTextInput label="예상했던 것" value={text} onChange={setText} />
      ) : (
        <ItemInputs name="edit-expectation" items={items} draft={draft} onChange={setDraft} tone="expect" />
      )}
    </EditorShell>
  );
}

function RealityEditor({ record, password, onCancel, onSaved }: EditorProps) {
  const items = record.topic?.items ?? [];
  const adding = !record.reality;
  const [draft, setDraft] = useState<ItemDraft>(() => toDraft(record.reality));
  const [text, setText] = useState(record.other?.realityText ?? "");
  const [retryAdvice, setRetryAdvice] = useState(record.retryAdvice ?? "");
  const [lockConfirmed, setLockConfirmed] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    const result = await patchRecord(record.id, {
      password,
      ...(record.other ? { realityText: text } : { reality: toValues(draft, items) }),
      retryAdvice: retryAdvice.trim() ? retryAdvice : null,
    });
    setSaving(false);
    if (result.ok) onSaved(result.record);
    else setErrors(result.errors);
  }

  return (
    <EditorShell
      title={adding ? "현실 추가하기" : "현실·다시 한다면? 고치기"}
      hint={adding ? "경험을 마친 뒤 실제로 어땠는지 적어 주세요." : "오타나 빠진 조언을 고칠 수 있습니다."}
      errors={errors}
      saving={saving}
      submitLabel={adding ? "현실 추가" : "저장"}
      onSubmit={submit}
      onCancel={onCancel}
    >
      {record.other ? (
        <OtherTextInput label="실제로 겪은 것" value={text} onChange={setText} />
      ) : (
        <ItemInputs name="edit-reality" items={items} draft={draft} onChange={setDraft} tone="accent" />
      )}
      <label className="block">
        <span className="text-sm font-medium">다시 한다면?</span>
        <span className="block text-xs text-muted">같은 경험을 할 다음 사람에게 남기는 조언 (선택)</span>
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
  password,
  onSaved,
  onDeleted,
}: {
  record: OwnerRecord;
  password: string;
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
    const result = await patchRecord(record.id, { password, isPublic: !record.isPublic });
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
        body: JSON.stringify({ password }),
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
    <section className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
      <div>
        <h2 className="font-bold">공개 설정</h2>
        <p className="mt-1 text-sm text-muted">
          {record.isHidden
            ? "운영자가 신고를 확인하고 이 기록을 숨겼습니다. 공개 설정과 상관없이 다른 사람에게 보이지 않고 집계에도 들어가지 않습니다. 삭제는 그대로 할 수 있습니다."
            : record.isPublic
            ? "지금 공개 중입니다. 누구나 고유 주소와 공개 기록 목록에서 볼 수 있습니다. 작성자는 표시되지 않습니다."
            : canPublish
              ? "지금은 나만 볼 수 있습니다. 공개하면 작성자 표시 없이 작성 유형, 작성 날짜, 조건 태그와 함께 보입니다."
              : "현실을 추가한 뒤에 공개할 수 있습니다."}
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
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="rounded-full px-5 py-2.5 font-medium text-accent hover:bg-accent-soft"
          >
            삭제하기
          </button>
        )}
      </div>
    </section>
  );
}
