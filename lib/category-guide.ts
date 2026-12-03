// 카테고리별 기록 안내. 화면과 서버가 함께 쓴다.
// 숫자 항목과 질문은 모든 카테고리에서 같다: 한 카테고리 안에서도 경험이 다양하므로(집 구하기, 인테리어…)
// 어떤 경험이든 답할 수 있는 말만 쓴다. 카테고리마다 다른 것은 입력칸의 예시와 리포트의 참고 사이트뿐이다.
import { COMMON_ITEM_INFO, type CommonItem } from "./experience";

export type GuideItem = { item: CommonItem; label: string; unit: string };
export type ReferenceLink = { name: string; url: string; description: string };
export type CategoryGuide = {
  items: GuideItem[];
  questions: string[];
  /** 경험 이름 칸의 예시 (카테고리 안의 서로 다른 경험을 섞어 보여 준다) */
  titleExample: string;
  /** 질문마다 입력칸에 보여 줄 예시 */
  answerExamples: string[];
  links: ReferenceLink[];
};

/** 모든 카테고리 공통 숫자 항목: 기간·비용은 비워 둘 수 있고, 난이도는 고른다. */
export const GUIDE_ITEMS: GuideItem[] = (["duration", "cost", "difficulty"] as const).map((item) => ({
  item,
  label: COMMON_ITEM_INFO[item].label,
  unit: COMMON_ITEM_INFO[item].unit,
}));

/** 모든 카테고리 공통 질문 (현실을 남길 때 답한다) */
export const GUIDE_QUESTIONS = ["예상과 가장 달랐던 점은 무엇이었나요?", "해 보니 가장 도움이 된 것은 무엇이었나요?"];

type Details = Pick<CategoryGuide, "titleExample" | "answerExamples" | "links">;

const CATEGORY_DETAILS: Record<string, Details> = {
  "study-career-work": {
    titleExample: "예: 첫 출근, 자격증 시험, 휴학 신청",
    answerExamples: ["예: 면접보다 서류 준비가 더 오래 걸렸다", "예: 선배에게 받은 피드백, 함께한 스터디"],
    links: [
      { name: "고용24", url: "https://www.work24.go.kr", description: "채용 정보, 직업훈련, 취업 지원 제도" },
      { name: "커리어넷", url: "https://www.career.go.kr", description: "진로 탐색, 직업·학과 정보" },
      { name: "온통청년", url: "https://www.youthcenter.go.kr", description: "청년 대상 정부 지원 정책" },
    ],
  },
  "dev-digital": {
    titleExample: "예: 첫 웹앱 만들기, 블로그 개설",
    answerExamples: ["예: 배포 단계에서 가장 오래 막혔다", "예: 공식 문서, AI 도구"],
    links: [{ name: "MDN Web Docs", url: "https://developer.mozilla.org/ko/", description: "웹 개발 기술 문서" }],
  },
  "housing-independence": {
    titleExample: "예: 첫 자취방 구하기, 자취방 셀프 인테리어",
    answerExamples: ["예: 이사비가 예상보다 많이 들었다 / 인테리어 재료비가 두 배였다", "예: 실거래가 확인, 중고 가구"],
    links: [
      { name: "국토교통부 실거래가 공개시스템", url: "https://rt.molit.go.kr", description: "동네별 실제 거래·전월세 가격" },
      { name: "마이홈포털", url: "https://www.myhome.go.kr", description: "공공임대, 주거 지원 제도" },
      { name: "인터넷등기소", url: "https://www.iros.go.kr", description: "계약 전 등기부등본 확인" },
      { name: "주택도시보증공사(HUG)", url: "https://www.khug.or.kr", description: "전세보증금 반환보증" },
    ],
  },
  "travel-transport": {
    titleExample: "예: 첫 해외여행, 운전면허 따기",
    answerExamples: ["예: 현지 교통비가 생각보다 비쌌다", "예: 교통 패스, 미리 예약한 숙소"],
    links: [
      { name: "대한민국 구석구석", url: "https://korean.visitkorea.or.kr", description: "국내 여행지와 축제 정보" },
      { name: "해외안전여행", url: "https://www.0404.go.kr", description: "나라별 안전 정보와 여행경보" },
    ],
  },
  "hobby-culture": {
    titleExample: "예: 기타 배우기, 첫 마라톤 대회 참가",
    answerExamples: ["예: 장비보다 연습 시간이 더 필요했다", "예: 동호회, 온라인 강의"],
    links: [{ name: "문화포털", url: "https://www.culture.go.kr", description: "공연·전시·문화 행사 정보" }],
  },
  "living-spending-finance": {
    titleExample: "예: 첫 적금 들기, 한 달 생활비 관리",
    answerExamples: ["예: 배달비가 가장 많이 나갔다", "예: 가계부 앱, 자동이체 저축"],
    links: [
      { name: "금융소비자 정보포털 파인", url: "https://fine.fss.or.kr", description: "금융상품 비교, 금융 정보" },
      { name: "서민금융진흥원", url: "https://www.kinfa.or.kr", description: "서민금융 상품, 금융 상담" },
    ],
  },
  "relationships-community": {
    titleExample: "예: 동아리 가입, 새 학교 적응",
    answerExamples: ["예: 처음 말을 거는 게 가장 어려웠다", "예: 정기 모임, 공통 관심사"],
    links: [
      { name: "1365 자원봉사포털", url: "https://www.1365.go.kr", description: "지역 봉사 활동 찾기" },
      { name: "국가정신건강정보포털", url: "https://www.mentalhealth.go.kr", description: "마음 건강 정보와 상담 안내" },
    ],
  },
  "health-fitness-wellbeing": {
    titleExample: "예: 헬스 3개월, 금연",
    answerExamples: ["예: 운동보다 식단이 더 어려웠다", "예: 운동 기록 앱, 함께하는 친구"],
    links: [
      { name: "국민체력100", url: "https://nfa.kspo.or.kr", description: "무료 체력 측정과 운동 처방" },
      { name: "국가건강정보포털", url: "https://health.kdca.go.kr", description: "질병관리청 건강 정보" },
    ],
  },
  "admin-services": {
    titleExample: "예: 여권 발급, 전입신고",
    answerExamples: ["예: 서류 하나 때문에 두 번 방문했다", "예: 정부24 온라인 발급, 미리 전화 문의"],
    links: [
      { name: "정부24", url: "https://www.gov.kr", description: "민원 신청, 서류 발급" },
      { name: "국민신문고", url: "https://www.epeople.go.kr", description: "민원·제안 접수" },
    ],
  },
};

const DEFAULT_DETAILS: Details = {
  titleExample: "예: 처음 해 본 경험",
  answerExamples: ["예: 생각보다 시간이 오래 걸렸다", "예: 먼저 해 본 사람의 조언"],
  links: [],
};

export function guideFor(categoryId: string): CategoryGuide {
  return { items: GUIDE_ITEMS, questions: GUIDE_QUESTIONS, ...(CATEGORY_DETAILS[categoryId] ?? DEFAULT_DETAILS) };
}

/** 항목 이름·단위 찾기 (화면 표시용) */
export function guideItemMap(categoryId: string): Partial<Record<CommonItem, GuideItem>> {
  return Object.fromEntries(guideFor(categoryId).items.map((entry) => [entry.item, entry]));
}
