import { ImageResponse } from "next/og";
import { C, OG_SIZE, OgSeal, OgStamp, ogFonts } from "@/lib/og";
import { recordOf } from "@/lib/record";
import { money } from "@/lib/certificate";
import { CATEGORIES } from "@/lib/profile";
import { serial } from "@/lib/format";

export const alt = "An INKAN seal certificate";
export const size = OG_SIZE;
export const contentType = "image/png";

/** Each agent's share card: its certificate, printed on washi, laid on the celadon field. */
export default async function Image({ params }: { params: Promise<{ chain: string; id: string }> }) {
  const { chain, id } = await params;
  const r = await recordOf(chain, Number(id));
  const name = r?.profile?.name ?? `Agent ${id}`;
  const cat = r?.profile ? CATEGORIES[r.profile.category] : null;
  const pass = r?.latest ? r.latest.score / r.latest.outOf >= 0.6 : false;
  const fields: [string, string][] = r
    ? [
        ["LATEST EXAM", r.latest ? `${r.latest.score} / ${r.latest.outOf}` : "Not sat yet"],
        ["PROFIT", money(r, "profit")],
        ["PAID RUNS", r.vaultStats ? String(r.vaultStats.runs) : "—"],
        ["CHAIN", r.chainName],
      ]
    : [["STATUS", "Not found"]];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: C.field, padding: "40px 46px", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <OgSeal size={42} />
            <div style={{ fontFamily: "Archivo", fontWeight: 800, fontSize: 24, letterSpacing: 5, color: C.ink }}>INKAN</div>
          </div>
          <div style={{ fontFamily: "Martian", fontSize: 15, letterSpacing: 3, color: C.ink3 }}>ROBINHOOD CHAIN · ELYSIUM · BASE</div>
        </div>

        <div
          style={{
            marginTop: 26,
            flex: 1,
            display: "flex",
            flexDirection: "column",
            background: C.washi,
            borderRadius: 8,
            padding: "30px 40px",
            position: "relative",
            boxShadow: "0 30px 60px -30px rgba(23,32,27,0.6)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: `3px solid ${C.print}`, paddingBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
              <div style={{ fontFamily: "Brush", fontSize: 26, letterSpacing: 6, color: C.print }}>印鑑登録証明書</div>
              <div style={{ fontFamily: "Martian", fontSize: 13, letterSpacing: 3, color: C.printSoft }}>SEAL CERTIFICATE</div>
            </div>
            <div style={{ fontFamily: "Martian", fontSize: 18, letterSpacing: 2, color: C.print }}>{serial(chain, Number(id))}</div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 26, marginTop: 26 }}>
            <div
              style={{
                width: 104,
                height: 104,
                borderRadius: 6,
                border: `2px solid rgba(184,50,31,0.35)`,
                background: "rgba(184,50,31,0.07)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div style={{ fontFamily: "Brush", fontSize: 72, color: C.shu }}>{cat?.kanji ?? "印"}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontFamily: "Archivo", fontWeight: 800, fontSize: 64, color: C.print, lineHeight: 1.02, letterSpacing: -1.5, maxWidth: 760 }}>{name}</div>
              <div style={{ fontFamily: "Archivo", fontWeight: 500, fontSize: 24, color: C.printSoft, marginTop: 6 }}>{cat?.label ?? "INKAN agent"}</div>
            </div>
          </div>

          <div style={{ display: "flex", marginTop: "auto", borderTop: `1.5px solid rgba(36,35,30,0.3)`, borderLeft: `1.5px solid rgba(36,35,30,0.3)` }}>
            {fields.map(([k, v]) => (
              <div key={k} style={{ flex: 1, display: "flex", flexDirection: "column", padding: "12px 16px", borderRight: `1.5px solid rgba(36,35,30,0.3)`, borderBottom: `1.5px solid rgba(36,35,30,0.3)` }}>
                <div style={{ fontFamily: "Martian", fontSize: 12, letterSpacing: 2, color: C.printSoft }}>{k}</div>
                <div style={{ fontFamily: "Archivo", fontWeight: 800, fontSize: 26, color: C.print, marginTop: 4 }}>{v}</div>
              </div>
            ))}
          </div>

          {r?.latest && (
            <div style={{ position: "absolute", right: 46, top: 92, display: "flex" }}>
              <OgStamp size={176} kanji={pass ? "合格" : "再試"} top={pass ? "PASSED" : "RETAKE"} bottom={r.latest.examId} />
            </div>
          )}
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
