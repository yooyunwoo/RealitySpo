"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ItemInputs, toValues, type ItemDraft } from "@/app/components/item-inputs";
import { guideFor, guideItemMap } from "@/lib/category-guide";
import { rememberRecord } from "@/lib/recent-records";
import { isSubcategory, subcategoriesFor } from "@/lib/subcategories";
import {
  ANSWER_MAX_LENGTH,
  OTHER_TEXT_MAX_LENGTH,
  OTHER_TITLE_MAX_LENGTH,
  RETRY_ADVICE_MAX_LENGTH,
  WRITING_TYPES,
  WRITING_TYPE_INFO,
  type Category,
  type WritingType,
} from "@/lib/experience";

const FIELD = "mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2";
const DRAFT_KEY = "realityspo.record-draft.v1";
type Draft = { categoryId: string; subcategory: string; writingType: WritingType; title: string; expectation: ItemDraft; reality: ItemDraft; expectationText: string; answers: string[]; retryAdvice: string };
const EMPTY_DRAFT: Draft = { categoryId: "", subcategory: "", writingType: "pre-record", title: "", expectation: {}, reality: {}, expectationText: "", answers: ["", ""], retryAdvice: "" };
const subscribeMounted = () => () => {};

function readDraft(categories: Category[]): Draft {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
    if (!raw || typeof raw !== "object") return EMPTY_DRAFT;
    const data = raw as Partial<Draft>;
    const itemDraft = (value: unknown): ItemDraft => {
      if (!value || typeof value !== "object" || Array.isArray(value)) return {};
      return Object.fromEntries(Object.entries(value).filter(([key, entry]) => ["duration", "cost", "difficulty", "count"].includes(key) && typeof entry === "string"));
    };
    return {
      categoryId: categories.some((category) => category.id === data.categoryId) ? data.categoryId! : "",
      subcategory: isSubcategory(data.categoryId ?? "", data.subcategory) ? data.subcategory : "",
      writingType: data.writingType === "retrospective" ? "retrospective" : "pre-record",
      title: typeof data.title === "string" ? data.title.slice(0, OTHER_TITLE_MAX_LENGTH) : "",
      expectation: itemDraft(data.expectation), reality: itemDraft(data.reality),
      expectationText: typeof data.expectationText === "string" ? data.expectationText.slice(0, OTHER_TEXT_MAX_LENGTH) : "",
      answers: [0, 1].map((index) => typeof data.answers?.[index] === "string" ? data.answers[index].slice(0, ANSWER_MAX_LENGTH) : ""),
      retryAdvice: typeof data.retryAdvice === "string" ? data.retryAdvice.slice(0, RETRY_ADVICE_MAX_LENGTH) : "",
    };
  } catch { return EMPTY_DRAFT; }
}

function Part({ title, tone, children }: { title: string; tone: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 border-t border-line pt-5">
      <h2 className={`font-bold ${tone}`}>{title}</h2>
      {children}
    </section>
  );
}

/** 경험 기록 쓰기: 카테고리를 고르고, 경험 이름과 사전 예상·현실을 글로 남긴다. */
export function RecordForm({ categories }: { categories: Category[] }) {
  const mounted = useSyncExternalStore(subscribeMounted, () => true, () => false);
  if (!mounted) return <p className="text-muted">작성 화면을 불러오는 중…</p>;
  return <RecordFormFields categories={categories} />;
}

function RecordFormFields({ categories }: { categories: Category[] }) {
  const [draft] = useState(() => readDraft(categories));
  const [categoryId, setCategoryId] = useState(draft.categoryId);
  const [subcategory, setSubcategory] = useState(draft.subcategory);
  const [recommendation, setRecommendation] = useState("");
  const [recommending, setRecommending] = useState(false);
  const recommendationRequest = useRef(0);
  const [writingType, setWritingType] = useState<WritingType>(draft.writingType);
  const [title, setTitle] = useState(draft.title);
  const [expectation, setExpectation] = useState<ItemDraft>(draft.expectation);
  const [reality, setReality] = useState<ItemDraft>(draft.reality);
  const [expectationText, setExpectationText] = useState(draft.expectationText);
  const [answers, setAnswers] = useState<string[]>(draft.answers);
  const [retryAdvice, setRetryAdvice] = useState(draft.retryAdvice);
  const [errors, setErrors] = useState<string[]>([]);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [createdOwnerKey, setCreatedOwnerKey] = useState("");
  const [draftAvailable, setDraftAvailable] = useState(true);

  useEffect(() => {
    if (createdId) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ categoryId, subcategory, writingType, title, expectation, reality, expectationText, answers, retryAdvice }));
    } catch {
      // 저장 공간이나 브라우저 설정 때문에 임시 저장이 불가능할 수 있다.
      queueMicrotask(() => setDraftAvailable(false));
    }
  }, [categoryId, subcategory, writingType, title, expectation, reality, expectationText, answers, retryAdvice, createdId]);

  if (createdId) return <Created id={createdId} ownerKey={createdOwnerKey} retrospective={writingType === "retrospective"} />;
  if (categories.length === 0) return <p className="text-muted">아직 카테고리가 없습니다.</p>;

  const retrospective = writingType === "retrospective";
  const guide = guideFor(categoryId);
  const items = guide.items.map((entry) => entry.item);
  const labels = guideItemMap(categoryId);

  async function recommendCategory() {
    const requestId = ++recommendationRequest.current;
    setRecommending(true);
    setRecommendation("");
    try {
      const response = await fetch("/api/category-recommendation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: title.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error("추천 실패");
      if (requestId !== recommendationRequest.current) return;
      const category = categories.find((item) => item.id === result.categoryId);
      if (!category) throw new Error("추천 실패");
      setCategoryId(category.id);
      setSubcategory(isSubcategory(category.id, result.subcategory) ? result.subcategory : "");
      setRecommendation(`AI가 '${category.name}'${result.subcategory ? ` · '${result.subcategory}'` : ""}을 추천했어요. 직접 바꿀 수 있어요.`);
    } catch {
      if (requestId === recommendationRequest.current) setRecommendation("추천을 받지 못했어요. 아래에서 직접 골라 주세요.");
    } finally {
      if (requestId === recommendationRequest.current) setRecommending(false);
    }
  }

  function invalidateRecommendation() {
    recommendationRequest.current += 1;
    setRecommending(false);
    setRecommendation("");
  }

  function chooseCategory(id: string) {
    setCategoryId(id);
    setSubcategory("");
    invalidateRecommendation();
    setExpectation({});
    setReality({});
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    const missing = !title.trim() || !categoryId || !(retrospective ? reality.difficulty : expectation.difficulty)
      || (retrospective ? guide.questions.some((_, index) => !answers[index]?.trim()) : !expectationText.trim());
    if (missing) {
      setErrors(["필수 항목을 확인해 주세요."]);
      return;
    }
    if (!event.currentTarget.checkValidity()) {
      setErrors(["기간·비용을 펼쳐 입력한 숫자의 범위와 형식을 확인해 주세요."]);
      return;
    }
    setSubmitting(true);
    setErrors([]);
    try {
      const response = await fetch("/api/records", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          categoryId,
          subcategory: subcategory || undefined,
          writingType,
          title,
          expectation: retrospective ? undefined : toValues(expectation, items),
          expectationText: retrospective ? undefined : expectationText,
          reality: retrospective ? toValues(reality, items) : undefined,
          answers: retrospective ? answers : undefined,
          retryAdvice: retrospective ? retryAdvice : undefined,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.ok) {
        try { localStorage.removeItem(DRAFT_KEY); } catch { /* 이미 저장한 기록은 유지한다. */ }
        rememberRecord({
          id: payload.id,
          topicName: title.trim(),
          writingType,
          createdAt: new Date().toISOString(),
          ownerKey: payload.ownerKey,
        });
        setCreatedOwnerKey(payload.ownerKey);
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
    <form noValidate onSubmit={submit} className="space-y-6 rounded-2xl border border-line bg-card p-4 sm:p-6">
      <p className="text-xs text-muted" role="status">{draftAvailable ? "작성 중인 내용은 이 브라우저에 임시 저장됩니다." : "이 브라우저에서는 임시 저장을 사용할 수 없어요."}</p>
      <div className="space-y-2">
        <label className="block">
          <span className="text-sm font-medium">경험 이름</span>
          <input
            value={title}
            onChange={(event) => { setTitle(event.target.value); invalidateRecommendation(); }}
            maxLength={OTHER_TITLE_MAX_LENGTH}
            required
            aria-invalid={attempted && !title.trim()}
            placeholder="예: 첫 자취방 구하기, 혼자 해외여행"
            className={FIELD}
          />
        </label>
        {attempted && !title.trim() && <p role="alert" className="text-sm text-red-700">경험 이름을 입력해 주세요!</p>}
        <button type="button" onClick={recommendCategory} disabled={!title.trim() || recommending} className="rounded-full border border-ink px-4 py-2 text-sm font-medium hover:bg-ink hover:text-paper disabled:opacity-50">
          {recommending ? "추천하는 중…" : "AI로 카테고리와 세부 분류 추천받기"}
        </button>
        {recommendation && <p role="status" className="text-sm text-muted">{recommendation}</p>}
      </div>

      <fieldset>
        <legend className="text-sm font-medium">카테고리</legend>
        {attempted && !categoryId && <p role="alert" className="mt-1 text-sm text-red-700">카테고리를 선택해 주세요!</p>}
        <select
          aria-label="카테고리"
          aria-invalid={attempted && !categoryId}
          value={categoryId}
          onChange={(event) => chooseCategory(event.target.value)}
          className="mt-2 w-full rounded-lg border border-line bg-paper px-3 py-3 text-sm sm:hidden"
        >
          <option value="" disabled>카테고리를 선택해 주세요</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
        <div className="mt-2 hidden flex-wrap gap-2 sm:flex">
          {categories.map((category) => {
            const checked = categoryId === category.id;
            return (
              <label
                key={category.id}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${checked ? "border-ink bg-ink text-paper" : "border-line hover:border-ink"}`}
              >
                <input
                  type="radio"
                  name="category"
                  checked={checked}
                  required
                  onChange={() => chooseCategory(category.id)}
                  className="sr-only"
                />
                {category.name}
              </label>
            );
          })}
        </div>
      </fieldset>

      {categoryId && <label className="block">
        <span className="text-sm font-medium">세부 카테고리 <span className="font-normal text-muted">(선택)</span></span>
        <select value={subcategory} onChange={(event) => { setSubcategory(event.target.value); invalidateRecommendation(); }} className="mt-2 w-full rounded-lg border border-line bg-paper px-3 py-3 text-sm">
          <option value="">선택하지 않음</option>
          {subcategoriesFor(categoryId).map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>}

      <fieldset>
        <legend className="text-sm font-medium">언제 쓰나요?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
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

      {!retrospective && <Part title="예상" tone="text-expect">
        <ItemInputs
          name="expectation"
          items={items}
          labels={labels}
          draft={expectation}
          onChange={setExpectation}
          tone="expect"
          optionalNumbers
          collapseOptionalNumbers
          showRequiredError={attempted}
        />
        <TextArea label="어떨 거라 예상했나요?" value={expectationText} onChange={setExpectationText} placeholder="예: 일주일이면 끝날 것 같아요." showError={attempted} />
      </Part>}
      {retrospective && (
        <Part title="현실" tone="text-accent">
          <ItemInputs
            name="reality"
            items={items}
            labels={labels}
            draft={reality}
            onChange={setReality}
            tone="accent"
            optionalNumbers
            collapseOptionalNumbers
            showRequiredError={attempted}
          />
          {guide.questions.map((question, index) => (
            <TextArea
              key={`${categoryId}-${index}`}
              label={question}
              value={answers[index] ?? ""}
              max={ANSWER_MAX_LENGTH}
              rows={2}
              placeholder={guide.answerExamples[index]}
              showError={attempted}
              onChange={(value) => setAnswers(answers.map((answer, i) => (i === index ? value : answer)))}
            />
          ))}
          <label className="block">
            <span className="text-sm font-medium">다시 한다면? (선택)</span>
            <textarea
              value={retryAdvice}
              onChange={(event) => setRetryAdvice(event.target.value)}
              maxLength={RETRY_ADVICE_MAX_LENGTH}
              rows={3}
              className={FIELD}
            />
          </label>
        </Part>
      )}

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
        {submitting ? "저장하는 중…" : "저장하기"}
      </button>
    </form>
  );
}

function TextArea({
  label,
  value,
  onChange,
  max = OTHER_TEXT_MAX_LENGTH,
  rows = 4,
  placeholder,
  showError = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  max?: number;
  rows?: number;
  placeholder?: string;
  showError?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={max}
        required
        aria-invalid={showError && !value.trim()}
        rows={rows}
        placeholder={placeholder}
        className={FIELD}
      />
      {showError && !value.trim() && <span role="alert" className="mt-1 block text-sm text-red-700">입력해 주세요!</span>}
    </label>
  );
}

function Created({ id, ownerKey, retrospective }: { id: string; ownerKey: string; retrospective: boolean }) {
  const [isPublic, setIsPublic] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");

  async function publish() {
    if (publishing || isPublic) return;
    setPublishing(true);
    setError("");
    try {
      const response = await fetch(`/api/records/${encodeURIComponent(id)}`, {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ownerKey, isPublic: true }),
      });
      if (!response.ok) throw new Error("공개 실패");
      setIsPublic(true);
    } catch {
      setError("공개하지 못했어요. 다시 시도하거나 내 기록에서 공개해 주세요.");
    } finally { setPublishing(false); }
  }

  return (
    <div className="space-y-5 rounded-2xl border border-line bg-card p-4 text-center sm:p-6">
      <h2 className="text-xl font-bold">저장했습니다</h2>
      <p className="text-sm text-muted">{isPublic ? "공개했어요. 다른 사람들이 공개 기록에서 볼 수 있어요." : retrospective ? "지금은 나만 볼 수 있어요. 다른 사람과 공유할까요?" : "나만 볼 수 있어요. 경험을 마치고 현실을 추가하면 공개할 수 있어요."}</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap justify-center gap-3">
        {retrospective && !isPublic && <button type="button" onClick={publish} disabled={publishing} className="rounded-full bg-ink px-5 py-2.5 font-medium text-paper disabled:opacity-50">{publishing ? "공개하는 중…" : "공개하기"}</button>}
        <Link href={`/records/${id}`} className={`${retrospective && !isPublic ? "border border-ink hover:bg-ink hover:text-paper" : "bg-ink text-paper"} rounded-full px-5 py-2.5 font-medium`}>
          {retrospective && !isPublic ? "나만 보기" : "내 기록 보기"}
        </Link>
        <Link href="/" className="rounded-full border border-ink px-5 py-2.5 font-medium hover:bg-ink hover:text-paper">
          처음으로
        </Link>
        {/* 저장 완료 후에는 새 작성 화면으로 다시 연다. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/records/new" className="rounded-full border border-ink px-5 py-2.5 font-medium hover:bg-ink hover:text-paper">
          새 기록 쓰기
        </a>
      </div>
    </div>
  );
}
