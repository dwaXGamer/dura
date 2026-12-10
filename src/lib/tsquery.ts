/**
 * Builds a Postgres tsquery from what the buyer typed: each word becomes a prefix match, all words must match.
 * Only letters and digits get through, so nothing typed can break the query syntax.
 */
export function toTsQuery(q: string): string {
  const words = q.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 0).slice(0, 6);
  return words.map((w) => `${w}:*`).join(" & ");
}
