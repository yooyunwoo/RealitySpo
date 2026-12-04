// 세부 분류는 기존 세부 주제(topic)와 별개이며, 기록의 서술형 질문은 바꾸지 않는다.
const choices: Record<string, string[]> = {
  'study-career-work': ['팀플', '과제·시험', '자격증', '취업 준비', '면접', '첫 출근·업무', '회의'],
  'dev-digital': ['코딩 공부', '개인 프로젝트', '팀 프로젝트', '웹·앱 제작', '배포·운영', '디지털 도구'],
  'housing-independence': ['방 구하기·계약', '이사', '자취 생활', '집 꾸미기', '수리·관리'],
  'travel-transport': ['여행 준비', '국내여행', '해외여행', '교통·이동', '숙소'],
  'hobby-culture': ['운동·취미 시작', '공연·전시', '독서·창작', '게임', '모임·클래스'],
  'living-spending-finance': ['예산 관리', '구매·소비', '저축·금융', '식생활', '생활 서비스'],
  'relationships-community': ['친구·관계', '가족', '동아리·모임', '봉사·커뮤니티', '갈등·소통'],
  'health-fitness-wellbeing': ['운동', '건강 관리', '병원 이용', '마음 돌보기', '생활 습관'],
  'admin-services': ['서류·증명서', '공공 서비스', '신청·접수', '학교 행정', '민원'],
  other: [],
};

export function subcategoriesFor(categoryId: string): string[] {
  return [...(choices[categoryId] ?? []), '기타'];
}

export function isSubcategory(categoryId: string, value: unknown): value is string {
  return typeof value === 'string' && subcategoriesFor(categoryId).includes(value);
}

export function allSubcategories() { return Object.fromEntries(Object.keys(choices).map((id) => [id, subcategoriesFor(id)])); }
