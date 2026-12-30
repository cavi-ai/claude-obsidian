// Duplicate notes in one scan: repeat clips and Obsidian's " 2" / " 3" copies.
// Pure; the vault reads, review and trash are wired in duplicateReview.ts.

export interface DuplicateCandidate {
  path: string;
  body: string;
  createdAt: number;
  title?: string;
  url?: string;
}

export type DuplicateReason = "same source" | "same title" | "same content";

export interface DuplicateGroup {
  keep: string;
  duplicates: string[];
  reason: DuplicateReason;
}

const COPY_SUFFIX = / ([1-9]\d?)$/;
const SIMILAR_CONTENT = 0.8;
const MIN_HASHED_BODY = 80;

const basenameOf = (path: string): string => (path.split("/").pop() ?? path).replace(/\.md$/i, "");
const folderOf = (path: string): string => (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "");
const collapse = (text: string): string => text.toLowerCase().replace(/\s+/g, " ").trim();

/** A basename without the " 2" … " 99" suffix Obsidian adds to a name collision. */
export function stripCopySuffix(basename: string): string {
  return basename.replace(COPY_SUFFIX, "");
}

/** The clean name a kept "X 3" takes once its copies are gone, when that path is free. */
export function keeperRename(keep: string, exists: (path: string) => boolean): string | undefined {
  const basename = basenameOf(keep);
  const stem = stripCopySuffix(basename);
  if (stem === basename) return undefined;
  const folder = folderOf(keep);
  const target = `${folder ? `${folder}/` : ""}${stem}.md`;
  return exists(target) ? undefined : target;
}

function normalizeUrl(url: string): string {
  return url.trim().replace(/#.*$/, "").replace(/\/+$/, "").toLowerCase();
}

function shingles(body: string): Set<string> {
  const words = body.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.length < 3) return new Set(words.length > 0 ? [words.join(" ")] : []);
  const out = new Set<string>();
  for (let i = 0; i + 3 <= words.length; i++) out.add(words.slice(i, i + 3).join(" "));
  return out;
}

function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const s of a) if (b.has(s)) shared++;
  return shared / (a.size + b.size - shared);
}

/** The copy worth keeping: the fullest body, then the name without a copy suffix, then the oldest. */
function better(a: DuplicateCandidate, b: DuplicateCandidate): DuplicateCandidate {
  const lengthA = collapse(a.body).length;
  const lengthB = collapse(b.body).length;
  if (Math.abs(lengthA - lengthB) > 0.02 * Math.max(lengthA, lengthB)) return lengthA > lengthB ? a : b;
  const suffixA = COPY_SUFFIX.test(basenameOf(a.path));
  const suffixB = COPY_SUFFIX.test(basenameOf(b.path));
  if (suffixA !== suffixB) return suffixA ? b : a;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? a : b;
  return a.path <= b.path ? a : b;
}

const REASON_RANK: Record<DuplicateReason, number> = { "same source": 0, "same title": 1, "same content": 2 };

/**
 * Group notes that are copies of one another: the same source URL, the same
 * content, or one name plus a copy suffix in the same folder with the same
 * title or nearly the same content.
 */
export function findDuplicateGroups(candidates: DuplicateCandidate[]): DuplicateGroup[] {
  const parent = candidates.map((_, i) => i);
  const reason = new Map<number, DuplicateReason>();
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  const union = (a: number, b: number, why: DuplicateReason): void => {
    const ra = find(a);
    const rb = find(b);
    const kept = Math.min(ra, rb);
    const best = [reason.get(ra), reason.get(rb), why]
      .filter((r): r is DuplicateReason => r !== undefined)
      .sort((x, y) => REASON_RANK[x] - REASON_RANK[y])[0]!;
    parent[Math.max(ra, rb)] = kept;
    reason.set(kept, best);
  };
  const bucket = (key: (c: DuplicateCandidate) => string | undefined, why: DuplicateReason): void => {
    const first = new Map<string, number>();
    candidates.forEach((c, i) => {
      const k = key(c);
      if (!k) return;
      const seen = first.get(k);
      if (seen === undefined) first.set(k, i);
      else union(seen, i, why);
    });
  };

  bucket((c) => (c.url ? normalizeUrl(c.url) : undefined), "same source");
  bucket((c) => {
    const body = collapse(c.body);
    return body.length >= MIN_HASHED_BODY ? body : undefined;
  }, "same content");

  const byStem = new Map<string, number[]>();
  candidates.forEach((c, i) => {
    const stem = `${folderOf(c.path)}/${collapse(stripCopySuffix(basenameOf(c.path)))}`;
    byStem.set(stem, [...(byStem.get(stem) ?? []), i]);
  });
  const shingled = new Map<number, Set<string>>();
  const shinglesOf = (i: number): Set<string> => {
    let s = shingled.get(i);
    if (!s) shingled.set(i, (s = shingles(candidates[i]!.body)));
    return s;
  };
  for (const members of byStem.values()) {
    for (let x = 0; x < members.length; x++) {
      for (let y = x + 1; y < members.length; y++) {
        const a = members[x]!;
        const b = members[y]!;
        const titleA = candidates[a]!.title;
        const titleB = candidates[b]!.title;
        if (titleA && titleB && collapse(titleA) === collapse(titleB)) union(a, b, "same title");
        else if (similarity(shinglesOf(a), shinglesOf(b)) >= SIMILAR_CONTENT) union(a, b, "same content");
      }
    }
  }

  const groups = new Map<number, DuplicateCandidate[]>();
  candidates.forEach((c, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), c]);
  });
  const out: DuplicateGroup[] = [];
  for (const [root, members] of groups) {
    if (members.length < 2) continue;
    const keep = members.reduce(better);
    out.push({
      keep: keep.path,
      duplicates: members.filter((m) => m !== keep).map((m) => m.path).sort(),
      reason: reason.get(root) ?? "same content",
    });
  }
  return out.sort((a, b) => a.keep.localeCompare(b.keep));
}
