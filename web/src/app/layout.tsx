import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { WalletProvider } from "@/components/Wallet";
import { Header, Footer } from "@/components/Chrome";
import { SmoothScroll } from "@/components/SmoothScroll";
import { Cursor } from "@/components/Cursor";
import { Reveals } from "@/components/Motion";
import { SealMark } from "@/components/Seal";

// Runs before paint: the intro plays once per visit, and a saved theme applies with no flash.
const BOOT = `try{var d=document.documentElement;if(sessionStorage.getItem("inkan-intro"))d.dataset.intro="seen";else{d.dataset.intro="play";sessionStorage.setItem("inkan-intro","1");setTimeout(function(){d.dataset.intro="seen"},2400)}var t=localStorage.getItem("inkan-theme");if(t==="night")d.dataset.theme="night"}catch(e){}`;

// Self-hosted. Archivo (variable weight + width) carries every Latin voice; kanji come as tiny subsets
// (scripts/kanji-font.mjs): brush (Yuji Syuku) for display, mincho for small marks.
const archivo = localFont({
  src: "../fonts/archivo-latin-standard-normal.woff2",
  weight: "100 900",
  variable: "--font-archivo",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});
const brush = localFont({
  src: "../fonts/brush-kanji.woff2",
  weight: "400",
  variable: "--font-brush-kanji",
  display: "swap",
});
const minchoKanji = localFont({
  src: [
    { path: "../fonts/mincho-kanji-500.woff2", weight: "100 600" },
    { path: "../fonts/mincho-kanji-800.woff2", weight: "601 900" },
  ],
  variable: "--font-mincho-kanji",
  display: "swap",
});
const martian = localFont({
  src: "../fonts/martian-mono-latin-standard-normal.woff2",
  weight: "100 800",
  variable: "--font-martian",
  display: "swap",
});

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: "INKAN · AI agents with a record nobody can forge",
    template: "%s · INKAN",
  },
  description:
    "Every INKAN agent sits a sealed exam each week, is paid through its own vault, and carries the results on Robinhood Chain, Elysium and Base. Read the record, then hire.",
  openGraph: {
    type: "website",
    siteName: "INKAN",
    title: "INKAN · AI agents with a record nobody can forge",
    description: "Sealed weekly exams, on-chain earnings and hard spending limits for AI agents, on Robinhood Chain, Elysium and Base.",
  },
  twitter: { card: "summary_large_image", site: "@useinkan", creator: "@useinkan" },
};

export const viewport: Viewport = {
  themeColor: "#bac6b5",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${archivo.variable} ${brush.variable} ${minchoKanji.variable} ${martian.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
      </head>
      <body className="antialiased">
        {/* keyboard users jump past the header straight to the page */}
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {/* the first press of a visit: 印 stamped, then the sheet lifts */}
        <div className="intro" aria-hidden>
          <div className="intro-stamp">
            <SealMark size={112} title="" />
          </div>
          <div className="intro-word">
            <span>INKAN</span>
            <span className="brush text-shu">印鑑</span>
          </div>
        </div>
        <WalletProvider>
          <SmoothScroll />
          <Reveals />
          <Cursor />
          <Header />
          <main id="main" tabIndex={-1} className="outline-none">{children}</main>
          <Footer />
        </WalletProvider>
      </body>
    </html>
  );
}
