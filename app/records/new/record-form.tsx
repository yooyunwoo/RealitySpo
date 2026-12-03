"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ItemInputs, toValues, type ItemDraft } from "@/app/components/item-inputs";
import { rememberRecord } from "@/lib/recent-records";
import {
  OTHER_TEXT_MAX_LENGTH,
  OTHER_TITLE_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  RETRY_ADVICE_MAX_LENGTH,
  WRITING_TYPES,
  WRITING_TYPE_INFO,
  type Category,
  type Topic,
  type WritingType,
} from "@/lib/experience";

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
      <div>
        <h2 className="font-bold">{title}</h2>
        {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** 세부 주제 선택 값: 세부 주제 id, 또는 카테고리의 `기타`이면 "other:카테고리 id" */
const OTHER_PREFIX = "other:";

export function RecordForm({ categories }: { categories: Category[] }) {
  const topics = useMemo(() => categories.flatMap((category) => category.topics), [categories]);
  const [topicId, setTopicId] = useState(topics[0]?.id ?? (categories[0] ? `${OTHER_PREFIX}${categories[0].id}` : ""));
  const [otherTitle, setOtherTitle] = useState("");
  const [expectationText, setExpectationText] = useState("");
  const [realityText, setRealityText] = useState("");
  const [writingType, setWritingType] = useState<WritingType>("pre-record");
  const [expectation, setExpectation] = useState<ItemDraft>({});
  const [reality, setReality] = useState<ItemDraft>({});
  const [tags, setTags] = useState<Record<string, string>>({});
  const [retryAdvice, setRetryAdvice] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);

  const topic: Topic | undefined = topics.find((candidate) => candidate.id === topicId);
  const otherCategory = topicId.startsWith(OTHER_PREFIX)
    ? categories.find((category) => category.id === topicId.slice(OTHER_PREFIX.length))
    : undefined;

  if (createdId) return <Created id={createdId} />;
  if (!topic && !otherCategory) return <p className="text-muted">아직 기록할 수 있는 경험 카테고리가 없습니다.</p>;

  /** 섹션 번호: 조건 태그 섹션(2)은 세부 주제가 있을 때만 있다. n은 조건 태그 섹션이 없을 때의 번호. */
  const step = (n: number) => (topic ? n + 1 : n);

  function requestBody() {
    const retrospective = writingType === "retrospective";
    if (topic) {
      return {
        topicId: topic.id,
        writingType,
        expectation: toValues(expectation, topic.items),
        reality: retrospective ? toValues(reality, topic.items) : undefined,
        retryAdvice: retrospective ? retryAdvice : undefined,
        tagValueIds: Object.values(tags),
        password,
      };
    }
    return {
      categoryId: otherCategory?.id,
      writingType,
      title: otherTitle,
      expectationText,
      realityText: retrospective ? realityText : undefined,
      retryAdvice: retrospective ? retryAdvice : undefined,
      password,
    };
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (password !== passwordConfirm) {
      setErrors(["기록 비밀번호 확인이 일치하지 않습니다."]);
      return;
    }
    setSubmitting(true);
    setErrors([]);
    try {
      const response = await fetch("/api/records", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(requestBody()),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.ok) {
        rememberRecord({
          id: payload.id,
          topicName: topic?.name ?? otherTitle.trim(),
          writingType,
          createdAt: new Date().toISOString(),
        });
        setCreatedId(payload.id);
        window.scrollTo({ top: 0 });
      } else {
        setErrors(payload.errors ?? ["저장하지 못했습니다. 잠시 후 다시 시도해 주세요."]);
      }
    } catch {
      setErrors(["네트워크 오류로 저장하지 못했습니다."]);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Section title="1. 어떤 경험인가요?">
        <label className="block">
          <span className="text-sm font-medium">세부 주제</span>
          <select
            value={topicId}
            onChange={(event) => {
              setTopicId(event.target.value);
              setTags({});
            }}
            className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
          >
            {categories.map((category) => (
              <optgroup key={category.id} label={category.name}>
                {category.topics.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name}
                  </option>
                ))}
                <option value={`${OTHER_PREFIX}${category.id}`}>{category.name} › 기타 (목록에 없는 경험)</option>
              </optgroup>
            ))}
          </select>
          <span className="mt-1 block text-xs text-muted">
            목록에 없으면 카테고리의 기타로 쓰거나{" "}
            <Link href="/suggest" className="underline underline-offset-2 hover:text-ink">
              새 주제를 제안
            </Link>
            해 주세요.
          </span>
        </label>

        {otherCategory && (
          <div className="space-y-2">
            <p className="rounded-lg bg-paper px-3 py-2 text-sm text-muted">
              기타 기록은 세부 주제가 없어서 공통 항목(기간·비용·난이도)과 조건 태그 없이 글로 남기며, 집계와 현실 리포트에는
              들어가지 않습니다. 고유 주소와 공개 규칙은 다른 기록과 같습니다.
            </p>
            <label className="block">
              <span className="text-sm font-medium">어떤 경험인가요?</span>
              <input
                value={otherTitle}
                onChange={(event) => setOtherTitle(event.target.value)}
                maxLength={OTHER_TITLE_MAX_LENGTH}
                required
                placeholder="예: 첫 자취방 구하기"
                className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
              />
              <span className="mt-1 block text-xs text-muted">작성한 뒤에는 바꿀 수 없습니다.</span>
            </label>
          </div>
        )}

        <fieldset>
          <legend className="text-sm font-medium">작성 유형</legend>
          <p className="text-xs text-muted">작성한 뒤에는 바꿀 수 없습니다.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {WRITING_TYPES.map((type) => {
              const checked = writingType === type;
              return (
                <label
                  key={type}
                  className={`cursor-pointer rounded-lg border p-3 ${checked ? "border-ink bg-paper" : "border-line"}`}
                >
                  <input
                    type="radio"
                    name="writing-type"
                    checked={checked}
                    onChange={() => setWritingType(type)}
                    className="sr-only"
                  />
                  <span className="block font-bold">{WRITING_TYPE_INFO[type].label}</span>
                  <span className="block text-sm text-muted">{WRITING_TYPE_INFO[type].description}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </Section>

      {topic && (
      <Section title="2. 나의 조건" hint="비슷한 조건의 경험끼리 비교하는 데 쓰입니다. 그룹마다 하나씩 골라 주세요.">
        {topic.tagGroups.map((group) => (
          <fieldset key={group.id}>
            <legend className="text-sm font-medium">{group.name}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {group.values.map((value) => {
                const checked = tags[group.id] === value.id;
                return (
                  <label
                    key={value.id}
                    className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${checked ? "border-ink bg-ink text-paper" : "border-line"}`}
                  >
                    <input
                      type="radio"
                      name={`tag-${group.id}`}
                      checked={checked}
                      required
                      onChange={() => setTags({ ...tags, [group.id]: value.id })}
                      className="sr-only"
                    />
                    {value.name}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </Section>
      )}

      <Section
        title={`${step(2)}. 사전 예상`}
        hint={
          writingType === "pre-record"
            ? "경험하기 전, 지금 예상하는 것을 적어 주세요. 현실을 추가하면 사전 예상은 더 이상 고칠 수 없습니다."
            : "경험하기 전에 예상했던 것을 떠올려 적어 주세요."
        }
      >
        {topic ? (
          <ItemInputs name="expectation" items={topic.items} draft={expectation} onChange={setExpectation} tone="expect" />
        ) : (
          <TextArea
            label="예상했던 것"
            hint="기간, 비용, 난이도 등 무엇이든 자유롭게"
            value={expectationText}
            onChange={setExpectationText}
          />
        )}
      </Section>

      {writingType === "retrospective" && (
        <Section title={`${step(3)}. 현실`} hint="경험을 마친 뒤 실제로 어땠는지 적어 주세요.">
          {topic ? (
            <ItemInputs name="reality" items={topic.items} draft={reality} onChange={setReality} tone="accent" />
          ) : (
            <TextArea label="실제로 겪은 것" value={realityText} onChange={setRealityText} />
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
        </Section>
      )}

      <Section
        title={`${step(writingType === "retrospective" ? 4 : 3)}. 기록 비밀번호`}
        hint="이 기록을 다시 열고 고칠 때 필요합니다."
      >
        <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent">
          계정이 없어서 비밀번호를 잊으면 되찾을 수 없습니다. 꼭 따로 적어 두세요.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium">비밀번호 ({PASSWORD_MIN_LENGTH}자 이상)</span>
            <input
              type="password"
              value={password}
              minLength={PASSWORD_MIN_LENGTH}
              required
              autoComplete="new-password"
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium">비밀번호 확인</span>
            <input
              type="password"
              value={passwordConfirm}
              required
              autoComplete="new-password"
              onChange={(event) => setPasswordConfirm(event.target.value)}
              className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2"
            />
          </label>
        </div>
      </Section>

      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-lg border border-accent bg-accent-soft px-4 py-3 text-sm text-accent">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-full bg-accent px-5 py-3 font-medium text-white hover:opacity-90 disabled:opacity-50"
      >
        {submitting ? "저장하는 중…" : "비공개로 저장하기"}
      </button>
    </form>
  );
}

function TextArea({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {hint && <span className="block text-xs text-muted">{hint}</span>}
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

function Created({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const address = `${window.location.origin}/records/${id}`;

  async function copy() {
    await navigator.clipboard.writeText(address);
    setCopied(true);
  }

  return (
    <div className="space-y-5 rounded-2xl border border-line bg-card p-4 sm:p-6">
      <h2 className="text-xl font-bold">경험 기록을 저장했습니다</h2>
      <p className="text-muted">
        아래 <strong className="text-ink">고유 주소</strong>로 이 기록을 다시 열 수 있습니다. 북마크하거나 복사해 두세요.
        고유 주소와 기록 비밀번호를 모두 잃어버리면 이 기록을 다시 찾을 수 없습니다.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          value={address}
          aria-label="고유 주소"
          onFocus={(event) => event.target.select()}
          className="flex-1 rounded-lg border border-line bg-paper px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={copy}
          className="rounded-lg border border-ink px-4 py-2 text-sm font-medium hover:bg-ink hover:text-paper"
        >
          {copied ? "복사했어요" : "주소 복사"}
        </button>
      </div>
      <Link href={`/records/${id}`} className="inline-block rounded-full bg-ink px-5 py-2.5 font-medium text-paper">
        내 기록 열기
      </Link>
    </div>
  );
}
