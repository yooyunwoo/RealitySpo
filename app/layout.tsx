import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "현실스포",
  description: "하기 전에는 몰랐고, 해보고 나서야 알게 된 것들. 당신이 겪은 현실이 누군가의 준비가 됩니다.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="border-b border-line">
          <nav className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
            <Link href="/" className="text-lg font-bold tracking-tight">
              현실<span className="text-accent">스포</span>
            </Link>
            <div className="flex items-center gap-4">
              <Link href="/records" className="text-sm font-medium hover:underline">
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
        <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10">{children}</main>
        <footer className="border-t border-line py-6 text-center text-xs text-muted">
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
