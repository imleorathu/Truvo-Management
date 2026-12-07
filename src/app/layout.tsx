import type { Metadata, Viewport } from "next";
import { Instrument_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import { PwaProvider } from "@/components/pwa/PwaProvider";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#FA3002",
};

export const metadata: Metadata = {
  title: "TRUVO Agency OS",
  description: "TRUVO Agency OS project and business management platform.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "TRUVO",
  },
  icons: {
    icon: [
      { url: "/brand/truvo-icon-orange.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/brand/truvo-icon-orange.svg",
    apple: "/icons/apple-touch-icon.png",
  },
};

const themeInitScript = `
  try {
    const saved = localStorage.getItem('truvo-theme');
    if (saved === 'dark') document.documentElement.classList.add('dark');
  } catch {}
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${instrumentSans.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="bg-canvas font-sans text-ink antialiased">
        <PwaProvider>{children}</PwaProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: "#080808",
              color: "#F4F4F2",
              border: "1px solid rgba(244, 244, 242, 0.12)",
              borderRadius: "10px",
              boxShadow: "0 8px 24px rgba(8, 8, 8, 0.2)",
            },
          }}
        />
      </body>
    </html>
  );
}
