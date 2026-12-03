import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "현실스포",
  description: "하기 전에는 몰랐고, 해보고 나서야 알게 된 것들. 당신이 겪은 현실이 누군가의 준비가 됩니다.",
};

/** 모바일 브라우저 주소창 색을 배경색에 맞춘다. 화면 폭에 맞춰 보이는 설정(width=device-width)은 Next.js가 기본으로 넣는다. */
export const viewport: Viewport = {
  themeColor: "#fbfaf7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="border-b border-line">
          <nav className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-4">
            <Link href="/" className="text-lg font-bold tracking-tight">
              현실<span className="text-accent">스포</span>
            </Link>
            <div className="flex shrink-0 items-center gap-3 sm:gap-4">
              <Link href="/records" className="py-2 text-sm font-medium hover:underline">
                공개 기록
              </Link>
              <Link
                href="/records/new"
                className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper hover:opacity-90"
              >
                경험 기록 쓰기
              </Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-5 sm:py-10">{children}</main>
        <footer className="border-t border-line px-4 py-6 text-center text-xs text-muted">
          <p>당신이 겪은 현실이 누군가의 준비가 됩니다.</p>
          <p className="mt-2">
            찾는 경험이 없나요?{" "}
            <Link href="/suggest" className="underline underline-offset-2 hover:text-ink">
              카테고리·주제·조건 태그 제안하기
            </Link>
          </p>
        </footer>
      </body>
    </html>
  );
}
