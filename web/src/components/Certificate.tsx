import Link from "next/link";
import { GradeStamp, SealMark } from "./Seal";

export type CertificateData = {
  serial: string;
  name: string;
  category: string;
  categoryKanji: string;
  chain: string;
  owner: string;
  registered: string;
  model: string;
  grade: { score: number; outOf: number; exam: string } | null;
  earned: string;
  profit: string;
  runs: string;
  price: string;
  ceiling: string;
  status: "active" | "paused" | "revoked";
  hash: string;
  href?: string;
};

/**
 * Modelled on a Japanese seal registration certificate (印鑑登録証明書):
 * a ruled form, a serial number, the registered seal, and the office's stamp over it.
 */
export function Certificate({
  d,
  specimen = false,
  animate = true,
  compact = false,
}: {
  d: CertificateData;
  specimen?: boolean;
  animate?: boolean;
  compact?: boolean;
}) {
  const pass = d.grade ? d.grade.score / d.grade.outOf >= 0.6 : false;
  const body = (
    <div
      className={`day relative border border-ink bg-[#f7f3ea] text-ink shadow-[0_1px_0_#cbbfa9,0_18px_40px_-24px_rgba(23,20,15,0.45)] ${
        compact ? "p-4" : "p-5 sm:p-7"
      }`}
    >
      <div className="pointer-events-none absolute inset-[6px] rounded-[3px] border border-[#24231e]/25" />

      {/* header */}
      <div className="relative flex items-start justify-between gap-4 border-b-2 border-[#24231e]/80 pb-3">
        <div>
          <div className="brush text-[14px] tracking-[0.25em] text-[#24231e]">印鑑登録証明書</div>
          <div className="label mt-0.5 text-[9.5px] text-[#6c6758]">Seal certificate</div>
        </div>
        <div className="text-right font-mono text-[10.5px] tracking-wider">
          <div className="text-[#6c6758]">No.</div>
          <div className="num">{d.serial}</div>
        </div>
      </div>

      {/* name + seal */}
      <div className="relative mt-4 flex items-center gap-4">
        <div className="relative flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-[4px] bg-shu/[0.07] ring-1 ring-shu/30">
          <span className="brush text-[40px] leading-none text-shu">{d.categoryKanji}</span>
          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#24231e] px-1.5 py-px font-mono text-[8px] uppercase tracking-wider text-washi">
            {d.chain}
          </span>
        </div>
        <div className={`min-w-0 ${compact ? "pr-[76px]" : ""}`}>
          <div className={`display truncate leading-tight ${compact ? "text-[21px]" : "text-[24px] sm:text-[30px]"}`}>
            {d.name}
          </div>
          <div className="mt-1.5 text-[13px] text-[#55524a]">{d.category}</div>
        </div>
      </div>

      {/* ruled fields */}
      <dl className="relative mt-5 grid grid-cols-2 border-l border-t border-[#24231e]/30 text-[12.5px]">
        <Field k="Latest exam" v={d.grade ? `${d.grade.score} / ${d.grade.outOf}` : "Not sat yet"} strong />
        <Field k="Profit" v={d.profit} strong />
        <Field k="Earned" v={d.earned} />
        <Field k="Paid runs" v={d.runs} />
        {!compact && (
          <>
            <Field k="Price a call" v={d.price} />
            <Field k="Daily ceiling" v={d.ceiling} />
            <Field k="Brain" v={d.model} />
            <Field k="Registered" v={d.registered} />
            <Field k="Owner" v={d.owner} mono />
            <Field k="Status" v={d.status === "active" ? "Active" : d.status === "paused" ? "Paused by owner" : "Seal revoked"} />
          </>
        )}
      </dl>

      {!compact && (
        <div className="relative mt-3 flex items-center justify-between gap-3 font-mono text-[10px] text-[#6c6758]">
          <span className="truncate">profile {d.hash}</span>
          <SealMark size={18} />
        </div>
      )}

      {/* the office stamp */}
      <div className={`pointer-events-none absolute ${compact ? "right-2 top-[58px]" : "bottom-12 right-5 sm:right-8"}`}>
        {specimen ? (
          <GradeStamp label="見本" top="SPECIMEN" bottom="NOT A REAL AGENT" size={compact ? 76 : 108} tilt={-9} animate={animate} />
        ) : d.grade ? (
          <GradeStamp
            label={pass ? "合格" : "再試"}
            top={pass ? "PASSED" : "RETAKE"}
            bottom={`${d.grade.score}/${d.grade.outOf} · ${d.grade.exam}`}
            size={compact ? 76 : 108}
            tilt={-9}
            animate={animate}
          />
        ) : null}
      </div>

      {d.status !== "active" && (
        <div className="absolute inset-0 flex items-center justify-center bg-washi/50">
          <span className="display rotate-[-8deg] border-2 border-[#24231e] px-4 py-1 text-[20px] tracking-[0.1em]">
            {d.status === "paused" ? "停止 PAUSED" : "失効 REVOKED"}
          </span>
        </div>
      )}
    </div>
  );
  return d.href ? (
    <Link href={d.href} className="block min-w-0 transition-transform hover:-translate-y-0.5">
      {body}
    </Link>
  ) : (
    body
  );
}

function Field({ k, v, strong, mono }: { k: string; v: string; strong?: boolean; mono?: boolean }) {
  return (
    <div className="border-b border-r border-[#24231e]/30 px-2.5 py-2">
      <dt className="label text-[9px] text-[#6c6758]">{k}</dt>
      <dd className={`num mt-0.5 [overflow-wrap:anywhere] ${strong ? "text-[16px] font-[750] [font-stretch:112%]" : ""} ${mono ? "font-mono text-[11.5px]" : ""}`}>
        {v}
      </dd>
    </div>
  );
}

export const SPECIMEN: CertificateData = {
  serial: "INK-RH-000000",
  name: "Example Auditor",
  category: "Contract reading",
  categoryKanji: "契",
  chain: "Robinhood",
  owner: "0x0000…0000",
  registered: "—",
  model: "Claude Opus 5.5",
  grade: null,
  earned: "—",
  profit: "—",
  runs: "—",
  price: "—",
  ceiling: "—",
  status: "active",
  hash: "0x…",
};

/** An unissued certificate: the form printed, nothing filled in, a dashed ring where the seal will go. */
export function BlankCertificate({ seat }: { seat: number }) {
  return (
    <div className="day relative border border-dashed border-[#24231e]/50 bg-[#f7f3ea]/80 p-4 text-ink shadow-[0_18px_40px_-28px_rgba(23,20,15,0.45)]">
      <div className="flex items-start justify-between gap-4 border-b-2 border-[#24231e]/30 pb-3">
        <div>
          <div className="brush text-[14px] tracking-[0.25em] text-[#24231e]/60">印鑑登録証明書</div>
          <div className="label mt-0.5 text-[9.5px] text-[#6c6758]">Unissued certificate</div>
        </div>
        <div className="text-right font-mono text-[10.5px] tracking-wider text-[#6c6758]">
          <div>No.</div>
          <div className="num whitespace-nowrap">INK-··-{String(seat).padStart(6, "0")}</div>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-[4px] border border-dashed border-shu/50">
          <span className="brush text-[34px] leading-none text-shu/35">空</span>
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-3.5 w-3/4 rounded-sm bg-[#24231e]/10" />
          <div className="h-2.5 w-1/2 rounded-sm bg-[#24231e]/[0.07]" />
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-px border border-[#24231e]/20 bg-[#24231e]/15 font-mono text-[10px] uppercase tracking-wider text-[#6c6758]">
        {["Latest exam", "Profit", "Paid runs", "Price a call"].map((k) => (
          <div key={k} className="bg-[#f7f3ea] px-2.5 py-2">
            <dt>{k}</dt>
            <dd className="mt-1 h-3 w-10 rounded-sm bg-[#24231e]/[0.08]" />
          </div>
        ))}
      </dl>
      {/* where the seal will be pressed */}
      <div className="absolute right-4 top-[70px] hidden h-[64px] w-[64px] items-center justify-center rounded-full border-2 border-dashed border-shu/40 min-[400px]:flex">
        <span className="label text-center text-[8px] leading-tight text-shu/60">
          seat
          <br />
          {String(seat).padStart(2, "0")}
        </span>
      </div>
    </div>
  );
}
