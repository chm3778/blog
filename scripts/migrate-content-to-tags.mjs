import { access, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const SOURCE_DIR = path.join(ROOT, "src", "content", "blog");
const TARGET_DIR = path.join(ROOT, "content", "articles");

const CATEGORY_TO_TAGS = {
  arch: ["架构"],
  algo: ["算法"],
  front: ["前端"],
  back: ["后端"],
};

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

function parseFrontmatter(content) {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!match) return null;

  return {
    block: match[1],
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  };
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
      const item = lines[j].match(/^\s*-\s*(.+)\s*$/);
      if (!item) break;
      block.push(item[1].trim().replace(/^['"]|['"]$/g, ""));
    }
    return block;
  }

  return [];
}

function parseCategory(frontmatter) {
  const matched = frontmatter.match(/^category:\s*(.+)\s*$/m);
  if (!matched) return null;
  return matched[1].trim().replace(/^['"]|['"]$/g, "");
}

function rewriteFrontmatter(frontmatter, tags) {
  const lines = frontmatter.split(/\r?\n/);
  const rewritten = [];
  let hasTags = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (/^category:\s*/.test(line)) {
      continue;
    }

    if (/^tags:\s*/.test(line)) {
      rewritten.push(`tags: [${tags.map((tag) => `"${tag}"`).join(", ")}]`);
      hasTags = true;

      for (let j = i + 1; j < lines.length; j += 1) {
        if (!/^\s*-\s*/.test(lines[j])) {
          i = j - 1;
          break;
        }
        if (j === lines.length - 1) {
          i = j;
        }
      }
      continue;
    }

    rewritten.push(line);
  }

  if (!hasTags) {
    const dateIdx = rewritten.findIndex((line) => /^date:\s*/.test(line));
    const tagLine = `tags: [${tags.map((tag) => `"${tag}"`).join(", ")}]`;
    if (dateIdx >= 0) {
      rewritten.splice(dateIdx + 1, 0, tagLine);
    } else {
      rewritten.push(tagLine);
    }
  }

  return rewritten.join("\n");
}

async function getSourceFiles() {
  try {
    await access(SOURCE_DIR);
  } catch {
    return [];
  }

  const entries = await readdir(SOURCE_DIR, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && /\.mdx?$/i.test(entry.name))
    .map((entry) => path.join(SOURCE_DIR, entry.name));
}

async function main() {
  await mkdir(TARGET_DIR, { recursive: true });

  const files = await getSourceFiles();
  if (files.length === 0) {
    console.log("未发现可迁移的旧内容目录（src/content/blog），已跳过。");
    return;
  }

  let changed = 0;

  for (const sourceFile of files) {
    const raw = await readFile(sourceFile, "utf8");
    const parsed = parseFrontmatter(raw);
    if (!parsed) continue;

    const category = parseCategory(parsed.block);
    const categoryTags = category ? CATEGORY_TO_TAGS[category] ?? [category] : [];
    const currentTags = parseTags(parsed.block);
    const nextTags = dedupeTags([...currentTags, ...categoryTags]);

    const nextFrontmatter = rewriteFrontmatter(parsed.block, nextTags);
    const nextContent = `---\n${nextFrontmatter}\n---\n${raw.slice(parsed.end)}`;
    const targetFile = path.join(TARGET_DIR, path.basename(sourceFile));

    await writeFile(targetFile, nextContent, "utf8");
    changed += 1;
  }

  console.log(`迁移完成：${changed} 篇文章已写入 content/articles。`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
