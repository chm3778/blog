import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CONTENT_DIR = path.join(ROOT, "content", "articles");
const ALLOWED_EXT = new Set([".md", ".mdx"]);
const REQUIRED_FIELDS = ["title", "description", "date"];

function normalizeTag(tag) {
  return tag.trim().replace(/\s+/g, " ");
}

function dedupeTags(tags) {
  const seen = new Set();
  const normalized = [];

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

async function walkContent(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkContent(fullPath)));
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    if (ALLOWED_EXT.has(ext)) {
      files.push(fullPath);
    }
  }

  return files;
}

function parseFrontmatter(content, file) {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!match) {
    return { errors: [`${file}: 缺少 frontmatter`], data: "" };
  }

  return { errors: [], data: match[1] };
}

function hasField(frontmatter, field) {
  const fieldPattern = new RegExp(`^${field}:\\s*.+$`, "m");
  return fieldPattern.test(frontmatter);
}

function parseTags(frontmatter) {
  const lines = frontmatter.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const inline = line.match(/^tags:\s*(.+)\s*$/);
    if (!inline) continue;

    const value = inline[1].trim();
    if (value.startsWith("[") && value.endsWith("]")) {
      return value
        .slice(1, -1)
        .split(",")
        .map((tag) => tag.trim().replace(/^['"]|['"]$/g, ""))
        .filter(Boolean);
    }

    if (value.length > 0) {
      return [value.replace(/^['"]|['"]$/g, "")];
    }

    const block = [];
    for (let j = i + 1; j < lines.length; j += 1) {
      const blockLine = lines[j];
      const item = blockLine.match(/^\s*-\s*(.+)\s*$/);
      if (!item) break;
      block.push(item[1].trim().replace(/^['"]|['"]$/g, ""));
    }
    return block;
  }

  return [];
}

function validateSlug(slug) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

async function main() {
  const files = await walkContent(CONTENT_DIR);
  const errors = [];
  const slugMap = new Map();

  for (const file of files) {
    const relPath = path.relative(ROOT, file);
    const raw = await readFile(file, "utf8");
    const { errors: frontmatterErrors, data: frontmatter } = parseFrontmatter(raw, relPath);

    errors.push(...frontmatterErrors);
    if (!frontmatter) continue;

    const slug = path.basename(file).replace(/\.mdx?$/i, "");
    const slugKey = slug.toLocaleLowerCase("en-US");
    const existed = slugMap.get(slugKey);
    if (existed) {
      errors.push(`${relPath}: slug "${slug}" 与 ${existed} 冲突`);
    } else {
      slugMap.set(slugKey, relPath);
    }

    if (!validateSlug(slug)) {
      errors.push(`${relPath}: slug "${slug}" 不符合 kebab-case 规范`);
    }

    for (const field of REQUIRED_FIELDS) {
      if (!hasField(frontmatter, field)) {
        errors.push(`${relPath}: 缺少必填 frontmatter 字段 "${field}"`);
      }
    }

    const tags = parseTags(frontmatter);
    if (tags.length === 0) {
      errors.push(`${relPath}: tags 为空或缺失`);
      continue;
    }

    const deduped = dedupeTags(tags);
    if (deduped.length !== tags.filter(Boolean).length) {
      errors.push(`${relPath}: tags 包含重复项或大小写/空白冲突，请先规范化`);
    }
  }

  if (errors.length > 0) {
    console.error("内容校验失败：");
    for (const issue of errors) {
      console.error(`- ${issue}`);
    }
    process.exit(1);
  }

  console.log(`内容校验通过，共 ${files.length} 篇文章。`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
