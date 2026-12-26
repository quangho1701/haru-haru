import type { Metadata, Viewport } from "next"
import "./globals.css"
export const metadata: Metadata = {
  title: "Haru · Everyday Korean",
  description: "Practice real Korean conversations, one ten-minute lesson at a time.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Haru", statusBarStyle: "default" },
  icons: { icon: "/art/haru-64.png", apple: "/art/haru-180.png" },
}
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
  viewportFit: "cover",
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
