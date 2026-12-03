// 카테고리별 기록 안내: 어떤 숫자 항목을 어떤 이름·단위로 받을지, 현실을 남길 때 답할 질문 2개,
// 리포트에 함께 보여 줄 참고 사이트. 화면과 서버가 함께 쓴다.
import { COMMON_ITEM_INFO, type CommonItem } from "./experience";

export type GuideItem = { item: CommonItem; label: string; unit: string };
export type ReferenceLink = { name: string; url: string; description: string };
export type CategoryGuide = { items: GuideItem[]; questions: string[]; links: ReferenceLink[] };

const item = (key: CommonItem, label: string, unit = COMMON_ITEM_INFO[key].unit): GuideItem => ({
  item: key,
  label,
  unit,
});
const difficulty = item("difficulty", "난이도");

export const CATEGORY_GUIDES: Record<string, CategoryGuide> = {
  "study-career-work": {
    items: [item("duration", "준비 기간"), item("cost", "들어간 비용"), item("count", "지원·시도 횟수"), difficulty],
    questions: ["가장 많이 준비한 것은 무엇이었나요?", "예상과 가장 달랐던 점은 무엇이었나요?"],
    links: [
      { name: "고용24", url: "https://www.work24.go.kr", description: "채용 정보, 직업훈련, 취업 지원 제도" },
      { name: "커리어넷", url: "https://www.career.go.kr", description: "진로 탐색, 직업·학과 정보" },
      { name: "온통청년", url: "https://www.youthcenter.go.kr", description: "청년 대상 정부 지원 정책" },
    ],
  },
  "dev-digital": {
    items: [item("duration", "완성까지 걸린 기간"), item("cost", "도구·구독 비용"), difficulty],
    questions: ["가장 막혔던 부분은 무엇이었나요?", "어떤 도구를 썼고, 왜 그 도구를 골랐나요?"],
    links: [{ name: "MDN Web Docs", url: "https://developer.mozilla.org/ko/", description: "웹 개발 기술 문서" }],
  },
  "housing-independence": {
    items: [item("duration", "구하는 데 걸린 기간"), item("cost", "초기 비용"), item("count", "본 집 수", "곳"), difficulty],
    questions: ["예상보다 돈이 더 든 곳은 어디였나요?", "집을 고를 때 가장 중요했던 것은 무엇이었나요?"],
    links: [
      { name: "국토교통부 실거래가 공개시스템", url: "https://rt.molit.go.kr", description: "동네별 실제 거래·전월세 가격" },
      { name: "마이홈포털", url: "https://www.myhome.go.kr", description: "공공임대, 주거 지원 제도" },
      { name: "인터넷등기소", url: "https://www.iros.go.kr", description: "계약 전 등기부등본 확인" },
      { name: "주택도시보증공사(HUG)", url: "https://www.khug.or.kr", description: "전세보증금 반환보증" },
    ],
  },
  "travel-transport": {
    items: [item("duration", "여행 기간"), item("cost", "총 비용"), difficulty],
    questions: ["가장 돈이 많이 든 항목은 무엇이었나요?", "다시 간다면 일정에서 무엇을 바꾸고 싶나요?"],
    links: [
      { name: "대한민국 구석구석", url: "https://korean.visitkorea.or.kr", description: "국내 여행지와 축제 정보" },
      { name: "해외안전여행", url: "https://www.0404.go.kr", description: "나라별 안전 정보와 여행경보" },
    ],
  },
  "hobby-culture": {
    items: [item("duration", "익숙해지기까지 걸린 기간"), item("cost", "들어간 비용"), difficulty],
    questions: ["시작할 때 꼭 필요했던 것은 무엇이었나요?", "그만두고 싶었던 순간이 있었다면 언제였나요?"],
    links: [{ name: "문화포털", url: "https://www.culture.go.kr", description: "공연·전시·문화 행사 정보" }],
  },
  "living-spending-finance": {
    items: [item("duration", "기간"), item("cost", "비용"), difficulty],
    questions: ["예상과 가장 달랐던 지출은 무엇이었나요?", "도움이 된 습관이나 방법은 무엇이었나요?"],
    links: [
      { name: "금융소비자 정보포털 파인", url: "https://fine.fss.or.kr", description: "금융상품 비교, 금융 정보" },
      { name: "서민금융진흥원", url: "https://www.kinfa.or.kr", description: "서민금융 상품, 금융 상담" },
    ],
  },
  "relationships-community": {
    items: [item("duration", "적응까지 걸린 기간"), item("count", "참여 횟수"), difficulty],
    questions: ["처음에 가장 어려웠던 점은 무엇이었나요?", "가까워진 계기는 무엇이었나요?"],
    links: [
      { name: "1365 자원봉사포털", url: "https://www.1365.go.kr", description: "지역 봉사 활동 찾기" },
      { name: "국가정신건강정보포털", url: "https://www.mentalhealth.go.kr", description: "마음 건강 정보와 상담 안내" },
    ],
  },
  "health-fitness-wellbeing": {
    items: [item("duration", "효과를 느끼기까지 걸린 기간"), item("cost", "들어간 비용"), difficulty],
    questions: ["꾸준히 하게 해 준 것은 무엇이었나요?", "예상과 달랐던 몸이나 마음의 변화는 무엇이었나요?"],
    links: [
      { name: "국민체력100", url: "https://nfa.kspo.or.kr", description: "무료 체력 측정과 운동 처방" },
      { name: "국가건강정보포털", url: "https://health.kdca.go.kr", description: "질병관리청 건강 정보" },
    ],
  },
  "admin-services": {
    items: [item("duration", "처리까지 걸린 기간"), item("count", "방문·연락 횟수"), difficulty],
    questions: ["가장 시간이 걸린 단계는 무엇이었나요?", "미리 알았으면 좋았을 서류나 정보는 무엇이었나요?"],
    links: [
      { name: "정부24", url: "https://www.gov.kr", description: "민원 신청, 서류 발급" },
      { name: "국민신문고", url: "https://www.epeople.go.kr", description: "민원·제안 접수" },
    ],
  },
};

const DEFAULT_GUIDE: CategoryGuide = {
  items: [item("duration", "기간"), item("cost", "비용"), difficulty],
  questions: ["예상과 가장 달랐던 점은 무엇이었나요?", "도움이 된 것은 무엇이었나요?"],
  links: [],
};

export function guideFor(categoryId: string): CategoryGuide {
  return CATEGORY_GUIDES[categoryId] ?? DEFAULT_GUIDE;
}

/** 항목 이름·단위 찾기 (화면 표시용) */
export function guideItemMap(categoryId: string): Partial<Record<CommonItem, GuideItem>> {
  return Object.fromEntries(guideFor(categoryId).items.map((entry) => [entry.item, entry]));
}
