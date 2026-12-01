import type { Metadata } from "next";
import Script from "next/script";
import { Zen_Kaku_Gothic_New, Zen_Old_Mincho } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/hud/AppShell";
import { ThemeFromColorProvider } from "@/components/theme/ThemeFromColorProvider";
import { THEME_INIT_SCRIPT } from "@/lib/theme/theme-mode";
// 本文・ラベルはこのゴシック(400/700)。見出し・題名札・ロゴは下の明朝(油彩、DESIGN.md §2)。
// 本文・ラベル・数値以外の文字はこのゴシック(400/700)。見出し・題名札・ロゴは下の明朝(油彩、DESIGN.md §2)。
const zenKakuGothicNew = Zen_Kaku_Gothic_New({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-display-raw",
});

// 油彩の見出し・題名札・ロゴの明朝(SKIN_OIL_H22_DESIGN_2026-12-01)。本文は上のゴシックのまま。
const zenOldMincho = Zen_Old_Mincho({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-serif-raw",
});

export const metadata: Metadata = {
  title: "色彩図鑑 | ColorEncyclopedia",
  description:
    "色彩・図形理論を数値データ化し、カタログ・詳細・可視化の3層で見せるインタラクティブ図鑑。色彩検定対策と配色理論の学習を、選択した色に応じて変化するテーマとともに提供する。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // data-theme は描画前の初期化スクリプトが付けるため、サーバー出力との属性差はsuppressHydrationWarningで許容する
    <html lang="ja" className={`${zenKakuGothicNew.variable} ${zenOldMincho.variable}`} suppressHydrationWarning>
      <body>
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_INIT_SCRIPT}
        </Script>
        <ThemeFromColorProvider>
          <AppShell>{children}</AppShell>
        </ThemeFromColorProvider>
      </body>
    </html>
  );
}
