import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "合唱団アプリ", template: "%s | 合唱団アプリ" },
  description: "合唱団の予定・出欠・AD管理",
  appleWebApp: { capable: true, title: "合唱団", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#3730a3",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
