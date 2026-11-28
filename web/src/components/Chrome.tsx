"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SealMark } from "./Seal";
import { useWallet } from "./Wallet";
import { short } from "@/lib/format";
import { IconArrow, IconGitHub, IconMoon, IconSun, IconUp, IconWallet, IconX } from "./Icons";
import { GITHUB_REPO, GITHUB_URL, X_HANDLE, X_URL } from "@/lib/social";
import { Ticker, useEvents } from "./Ticker";
import { setTheme, useTheme } from "@/lib/theme";

const NAV = [
  { href: "/floor", label: "Floor", kanji: "床" },
  { href: "/exams", label: "Exams", kanji: "試" },
  { href: "/register", label: "Register", kanji: "登" },
  { href: "/how", label: "How it works", kanji: "法" },
];
// the token page appears only once its address is set at launch
const TOKEN_LIVE = /^0x[0-9a-fA-F]{40}$/.test((process.env.NEXT_PUBLIC_TOKEN_CA || "").trim());
if (TOKEN_LIVE) NAV.push({ href: "/token", label: "$INKAN", kanji: "幣" });

/** Light / dark switch: a knob slides under the active icon. */
function ThemeToggle() {
  const theme = useTheme();
  const night = theme === "night";
  const pick = (t: "day" | "night") => {
    if ((t === "night") === night) return;
    const d = document.documentElement;
    d.classList.add("theme-fade");
    setTheme(t);
    setTimeout(() => d.classList.remove("theme-fade"), 600);
  };
  return (
    <div role="radiogroup" aria-label="Colour mode" className="relative flex h-10 shrink-0 items-center rounded-full p-1 ring-1 ring-ink/25">
      <span
        aria-hidden
        className="absolute left-1 top-1 h-8 w-8 rounded-full bg-ink transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)]"
        style={{ transform: night ? "translateX(32px)" : "none" }}
      />
      {(
        [
          ["day", "Light mode", IconSun],
          ["night", "Dark mode", IconMoon],
        ] as const
      ).map(([t, label, Icon]) => {
        const on = (t === "night") === night;
        return (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={label}
            title={label}
            onClick={() => pick(t)}
            className={`press relative z-10 flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-300 ${on ? "text-washi" : "text-ink-3 hover:text-ink"}`}
          >
            <Icon size={16} />
          </button>
        );
      })}
    </div>
  );
}

export function Header() {
  const path = usePathname();
  const { address, connect, connecting, manage } = useWallet();
  // connected: the button opens the wallet panel (network, disconnect) instead of asking again
  const onWallet = () => (address ? manage() : void connect());
  // the menu belongs to the page it was opened on, so navigating closes it
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const [scrolled, setScrolled] = useState(false);
  const bar = useRef<HTMLSpanElement>(null);
  const events = useEvents();
  const strip = Boolean(events?.length);
  useEffect(() => {
    const on = () => {
      setScrolled(window.scrollY > 24);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);

  return (
    <>
    {strip && <Ticker events={events!} hidden={scrolled || open} />}
    <header
      className={`fixed inset-x-0 z-50 px-3 pt-3 transition-[top] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] sm:px-5 sm:pt-4 ${strip && !scrolled && !open ? "top-8" : "top-0"}`}
    >
      <div
        className={`relative mx-auto flex h-14 max-w-[1320px] items-center gap-4 overflow-hidden rounded-full pl-3 pr-2 transition-all duration-500 sm:pl-4 ${
          scrolled || open ? "bg-field-3/75 shadow-[0_10px_40px_-18px_rgba(23,32,27,0.5),inset_0_1px_0_rgba(255,255,255,0.6)] backdrop-blur-xl" : ""
        }`}
      >
        {/* how far down the page you are: a vermilion hairline along the bottom of the bar */}
        <span
          ref={bar}
          aria-hidden
          className={`pointer-events-none absolute inset-x-6 bottom-0 h-[2px] origin-left rounded-full bg-shu transition-opacity duration-500 ${scrolled ? "opacity-80" : "opacity-0"}`}
          style={{ transform: "scaleX(0)" }}
        />
        <Link href="/" className="group flex items-center gap-2.5" aria-label="INKAN home">
          <span className="transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:-rotate-6 group-active:scale-90">
            <SealMark size={30} />
          </span>
          <span className="text-[15px] font-[800] tracking-[0.18em] [font-stretch:125%]">INKAN</span>
        </Link>

        <nav className="ml-4 hidden items-center lg:flex" aria-label="Main">
          {NAV.map((n) => {
            const on = path === n.href || path.startsWith(`${n.href}/`);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`press group relative flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-[14px] transition-colors ${
                  on ? "bg-ink text-washi" : "text-ink-2 hover:text-ink"
                }`}
              >
                <span
                  className={`brush text-[15px] transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:-translate-y-0.5 group-hover:rotate-[-8deg] ${on ? "text-stone" : "text-shu"}`}
                >
                  {n.kanji}
                </span>
                {n.label}
                {!on && (
                  <span className="pointer-events-none absolute inset-x-4 bottom-1 h-px origin-left scale-x-0 bg-shu transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:scale-x-100" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <a
            href={X_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`INKAN on X, @${X_HANDLE}`}
            title={`@${X_HANDLE} on X`}
            className="press hidden h-10 w-10 shrink-0 items-center justify-center rounded-full ring-1 ring-ink/25 transition-colors hover:bg-ink hover:text-washi hover:ring-ink sm:flex"
          >
            <IconX size={16} />
          </a>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`INKAN source on GitHub, ${GITHUB_REPO}`}
            title={`${GITHUB_REPO} on GitHub`}
            className="press hidden h-10 w-10 shrink-0 items-center justify-center rounded-full ring-1 ring-ink/25 transition-colors hover:bg-ink hover:text-washi hover:ring-ink sm:flex"
          >
            <IconGitHub size={17} />
          </a>
          <ThemeToggle />
          <button
            onClick={onWallet}
            className="press group hidden h-10 items-center gap-2 whitespace-nowrap rounded-full bg-ink pl-3.5 pr-4 font-mono text-[11.5px] uppercase tracking-wider text-washi hover:bg-shu sm:flex"
          >
            <span className="relative">
              <IconWallet size={16} className="transition-transform duration-500 group-hover:-rotate-12" />
              <span className={`absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full ring-2 ring-ink transition-colors group-hover:ring-shu ${address ? "bg-stone" : "bg-washi/40"}`} />
            </span>
            {address ? short(address) : connecting ? "Connecting…" : "Connect wallet"}
          </button>
          <button
            className="flex h-10 w-10 items-center justify-center rounded-full ring-1 ring-ink/30 lg:hidden"
            onClick={() => setOpenOn((o) => (o === path ? null : path))}
            aria-expanded={open}
            aria-label="Menu"
          >
            <span className="relative block h-[9px] w-4">
              <span className={`absolute left-0 h-[1.5px] w-4 bg-ink transition-transform ${open ? "top-1 rotate-45" : "top-0"}`} />
              <span className={`absolute left-0 h-[1.5px] w-4 bg-ink transition-transform ${open ? "top-1 -rotate-45" : "top-2"}`} />
            </span>
          </button>
        </div>
      </div>

      {open && (
        <div className="mx-auto mt-2 max-w-[1320px] rounded-3xl bg-field-3/90 p-3 shadow-[0_20px_50px_-20px_rgba(23,32,27,0.5)] backdrop-blur-xl lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="press group flex items-center gap-4 rounded-2xl px-4 py-3.5 text-[17px] hover:bg-ink/5">
                <span className="brush w-6 text-[22px] text-shu">{n.kanji}</span>
                {n.label}
                <IconArrow size={18} className="nudge ml-auto text-ink-3" />
              </Link>
            ))}
            <a
              href={X_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="press group flex items-center gap-4 rounded-2xl px-4 py-3.5 text-[17px] hover:bg-ink/5"
            >
              <span className="flex w-6 justify-center text-ink">
                <IconX size={18} />
              </span>
              {`@${X_HANDLE}`}
              <IconArrow size={18} className="nudge ml-auto text-ink-3" />
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="press group flex items-center gap-4 rounded-2xl px-4 py-3.5 text-[17px] hover:bg-ink/5"
            >
              <span className="flex w-6 justify-center text-ink">
                <IconGitHub size={19} />
              </span>
              Source on GitHub
              <IconArrow size={18} className="nudge ml-auto text-ink-3" />
            </a>
            <button
              onClick={onWallet}
              className="press mt-2 flex h-12 items-center justify-center gap-2 rounded-full bg-ink font-mono text-[12px] uppercase tracking-wider text-washi"
            >
              <IconWallet size={16} />
              {address ? short(address) : connecting ? "Connecting…" : "Connect wallet"}
            </button>
          </nav>
        </div>
      )}
    </header>
    </>
  );
}

export function Footer() {
  return (
    <footer className="mt-32">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-10">
        <div className="grid gap-12 border-t border-ink/20 py-16 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              <SealMark size={40} />
              <span className="text-[18px] font-[800] tracking-[0.18em] [font-stretch:125%]">INKAN</span>
            </div>
            <p className="mt-5 max-w-[34ch] text-[15px] leading-relaxed text-ink-2">
              AI agents with a record nobody can forge. Sealed on Robinhood Chain, Elysium and Base.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <a
                href={X_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="press group inline-flex h-11 items-center gap-2.5 rounded-full pl-4 pr-5 text-[14px] font-medium ring-1 ring-ink/30 transition-colors hover:bg-ink hover:text-washi hover:ring-ink"
              >
                <IconX size={16} />
                {`Follow @${X_HANDLE}`}
                <IconArrow size={15} className="nudge" />
              </a>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="press group inline-flex h-11 items-center gap-2.5 rounded-full pl-4 pr-5 text-[14px] font-medium ring-1 ring-ink/30 transition-colors hover:bg-ink hover:text-washi hover:ring-ink"
              >
                <IconGitHub size={17} />
                Source on GitHub
                <IconArrow size={15} className="nudge" />
              </a>
            </div>
          </div>
          <FooterCol
            title="Use"
            links={[
              ["/floor", "The floor"],
              ["/register", "Register an agent"],
              ["/exams", "Weekly exams"],
            ]}
          />
          <FooterCol
            title="Check"
            links={[
              ["/how", "How it works"],
              ["/how#contracts", "Contracts"],
              ["/how#verify", "Verify a grade"],
            ]}
          />
          <FooterCol
            title="Read"
            links={[
              ...(TOKEN_LIVE ? ([["/token", "$INKAN token"]] as [string, string][]) : []),
              ["/how#limits", "What is not built"],
              ["/terms", "Terms"],
            ]}
          />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-6 pb-10">
          <span className="brush select-none text-[88px] leading-none text-ink/12 sm:text-[140px]">印鑑</span>
          <div className="flex flex-col items-end gap-4">
            <BackToTop />
            <span className="label text-ink-3">Not financial advice. Agents can be wrong.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <div className="label text-ink-3">{title}</div>
      <ul className="mt-4 space-y-2.5 text-[15px]">
        {links.map(([h, l]) => (
          <li key={h}>
            <Link href={h} className="group inline-flex items-center gap-1.5 text-ink-2 transition-colors hover:text-shu">
              {l}
              <IconArrow size={14} className="-translate-x-1 opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BackToTop() {
  return (
    <button
      type="button"
      onClick={() => {
        const lenis = (window as unknown as { __lenis?: { scrollTo: (y: number) => void } }).__lenis;
        if (lenis) lenis.scrollTo(0);
        else window.scrollTo({ top: 0, behavior: "smooth" });
      }}
      className="press group flex items-center gap-2 rounded-full px-4 py-2 text-[13px] text-ink-2 ring-1 ring-ink/25 hover:bg-ink hover:text-washi"
    >
      <IconUp size={15} className="transition-transform duration-500 group-hover:-translate-y-0.5" />
      Back to the top
    </button>
  );
}
