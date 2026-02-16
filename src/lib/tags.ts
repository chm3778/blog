import type { AppIconName } from "./icons";
import tagIconData from "../../content/tag-icons.json";

export interface TagStat {
  tag: string;
  count: number;
}

const TAG_ICON_RULES = tagIconData.rules as Array<{ icon: AppIconName; keywords: string[] }>;

export function normalizeTag(tag: string): string {
  return tag.trim().replace(/\s+/g, " ");
}

export function dedupeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const tag of tags) {
    const clean = normalizeTag(tag);
    if (!clean) continue;

    const key = clean.toLocaleLowerCase("zh-CN");
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(clean);
  }

  return normalized;
}

export function getPrimaryTag(tags: string[]): string {
  const normalized = dedupeTags(tags);
  return normalized[0] ?? tagIconData.defaultTag;
}

export function resolveTagIcon(tag: string): AppIconName {
  const normalized = normalizeTag(tag).toLowerCase();
  for (const rule of TAG_ICON_RULES) {
    if (rule.keywords.some((keyword) => normalized.includes(keyword.toLowerCase()))) {
      return rule.icon;
    }
  }
  return tagIconData.defaultIcon as AppIconName;
}

export function buildTagStats(tagsList: string[][]): TagStat[] {
  const counts = new Map<string, number>();
  for (const tags of tagsList) {
    for (const tag of dedupeTags(tags)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.tag.localeCompare(b.tag, "zh-CN");
    });
}

export function matchByTagQuery(query: string, tags: string[]): boolean {
  const normalizedQuery = query.toLowerCase();
  return dedupeTags(tags).some((tag) => tag.toLowerCase().includes(normalizedQuery));
}
