import { defineCollection, z } from "astro:content";
import { glob, file } from "astro/loaders";

function normalizeTagValue(tag: string): string {
  return tag.trim().replace(/\s+/g, " ");
}

function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const tag of tags) {
    const clean = normalizeTagValue(tag);
    if (!clean) continue;

    const key = clean.toLocaleLowerCase("zh-CN");
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(clean);
  }

  return normalized;
}

const blog = defineCollection({
  loader: glob({
    pattern: "**/*.{md,mdx}",
    base: "./content/articles",
    // Keep flat URLs: /articles/<filename>
    generateId: ({ entry }) => entry.split("/").pop()?.replace(/\.mdx?$/, "") ?? entry,
  }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    tags: z.array(z.string()).min(1).transform(normalizeTags).refine((tags) => tags.length > 0, {
      message: "至少提供一个有效标签",
    }),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
    heroImage: z.string().optional(),
  }),
});

const site = defineCollection({
  loader: file("./content/site.json", {
    parser: (text) => [{ id: "main", ...JSON.parse(text) }],
  }),
  schema: z.object({
    nav: z.array(
      z.object({
        href: z.string(),
        label: z.string(),
        labelEn: z.string(),
        key: z.string(),
      }),
    ),
    brand: z.record(
      z.object({
        mark: z.string().optional(),
        title: z.string(),
        subtitle: z.string().optional(),
      }),
    ),
    footer: z.object({
      brandName: z.string(),
      slogan: z.string(),
      navTitle: z.string(),
      tagTitle: z.string(),
      copyright: z.string(),
      builtWith: z.string(),
    }),
    defaultDescription: z.string(),
    titleSuffix: z.string(),
    article: z.object({
      tocTitle: z.string(),
      authorInitial: z.string(),
      authorName: z.string(),
      authorBio: z.string(),
      copyright: z.string(),
      slogan: z.string(),
    }),
    projectsPage: z.object({
      heading: z.string(),
      subtitle: z.string(),
    }),
  }),
});

const about = defineCollection({
  loader: file("./content/about.json", {
    parser: (text) => [{ id: "main", ...JSON.parse(text) }],
  }),
  schema: z.object({
    pageTitle: z.string(),
    pageSubtitle: z.string(),
    avatar: z.string(),
    bio: z.array(z.string()),
    techSectionTitle: z.string(),
    techItems: z.array(z.object({ label: z.string(), value: z.string() })),
    infoItems: z.array(z.object({ icon: z.string(), title: z.string(), value: z.string() })),
    authorName: z.string(),
    authorNameEn: z.string(),
    copyright: z.string(),
  }),
});

const projects = defineCollection({
  loader: file("./content/projects.json"),
  schema: z.object({
    icon: z.string(),
    version: z.string(),
    title: z.string(),
    description: z.string(),
    tags: z.array(z.string()),
  }),
});

const indexPage = defineCollection({
  loader: file("./content/index.json", {
    parser: (text) => [{ id: "main", ...JSON.parse(text) }],
  }),
  schema: z.object({
    hero: z.object({
      label: z.string(),
      titleLine1: z.string(),
      titleHighlight: z.string(),
      subtitle: z.string(),
      cta: z.string(),
    }),
    recentPosts: z.object({
      title: z.string(),
      allLink: z.string(),
      readMore: z.string(),
    }),
    announcement: z.object({
      title: z.string(),
      content: z.string(),
    }),
    decorativeText: z.string(),
    projectsSection: z.object({
      title: z.string(),
      readMore: z.string(),
    }),
    copyright: z.string(),
    domain: z.string(),
  }),
});

const archivePage = defineCollection({
  loader: file("./content/archive.json", {
    parser: (text) => [{ id: "main", ...JSON.parse(text) }],
  }),
  schema: z.object({
    pageTitle: z.array(z.string()),
    pageSubtitle: z.string(),
    allTagLabel: z.string(),
    allTagChar: z.string(),
    contextLabel: z.string(),
    defaultContext: z.string(),
    dirLabel: z.string(),
    indexLabel: z.string(),
    statsArticleSuffix: z.string(),
    statsTagSuffix: z.string(),
    decorativeChar: z.string(),
    footerTitle: z.string(),
    copyright: z.string(),
  }),
});

export const collections = { blog, site, about, projects, indexPage, archivePage };
