import type { MetadataRoute } from "next";
import { floor } from "@/lib/record";
import { listExams } from "@/lib/exam/engine";

export const revalidate = 3600;

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const ms = (t: number) => new Date(t < 1e12 ? t * 1000 : t);

/** Every public page: the fixed ones, each sealed agent's record and each exam. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const fixed: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE}/floor`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE}/exams`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE}/register`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/how`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/terms`, changeFrequency: "yearly", priority: 0.2 },
  ];
  // a chain or the database being slow must not break the sitemap: fall back to the fixed pages
  const [agents, exams] = await Promise.all([
    floor()
      .then((f) =>
        f.records
          .filter((r) => r.chain !== "local")
          .map((r) => ({ url: `${SITE}/a/${r.chain}/${r.agentId}`, lastModified: ms(r.registeredAt), changeFrequency: "weekly" as const, priority: 0.7 })),
      )
      .catch(() => []),
    listExams()
      .then((list) => list.map((e) => ({ url: `${SITE}/exams/${e.id}`, lastModified: ms(e.gradedAt ?? e.opensAt), changeFrequency: "weekly" as const, priority: 0.5 })))
      .catch(() => []),
  ]);
  // the token page is listed only once it exists (its address is set at launch)
  const token: MetadataRoute.Sitemap = /^0x[0-9a-fA-F]{40}$/.test((process.env.NEXT_PUBLIC_TOKEN_CA || "").trim())
    ? [{ url: `${SITE}/token`, changeFrequency: "weekly", priority: 0.6 }]
    : [];
  return [...fixed, ...token, ...agents, ...exams];
}
