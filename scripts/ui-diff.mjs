import { chromium } from 'playwright';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { COMPONENT_TARGETS, PAGE_TARGETS } from './ui-diff.config.mjs';

const ROOT = process.cwd();
const OUTPUT_ROOT = path.join(ROOT, 'output', 'ui-diff');
const BASELINE_DIR = path.join(OUTPUT_ROOT, 'baseline');
const ACTUAL_DIR = path.join(OUTPUT_ROOT, 'actual');
const DIFF_DIR = path.join(OUTPUT_ROOT, 'diff');
const SUMMARY_PATH = path.join(OUTPUT_ROOT, 'summary.json');

const BASE_URL = process.env.UI_BASE_URL ?? 'http://127.0.0.1:4321';
const MODE = (process.env.UI_DIFF_MODE ?? 'page').toLowerCase();
const THRESHOLD_PERCENT = Number(process.env.UI_DIFF_THRESHOLD ?? '2');
const THRESHOLD_MODE = (process.env.UI_DIFF_THRESHOLD_MODE ?? 'structure').toLowerCase();
const BASELINE_WIDTH = Number(process.env.UI_BASELINE_WIDTH ?? '2560');
const STRUCTURE_MATCH_THRESHOLD = Number(process.env.UI_DIFF_STRUCTURE_MATCH_THRESHOLD ?? '0.82');

function isValidMode(mode) {
  return mode === 'page' || mode === 'component' || mode === 'all';
}

function isValidThresholdMode(mode) {
  return mode === 'raw' || mode === 'structure';
}

if (!isValidMode(MODE)) {
  console.error(`UI_DIFF_MODE 无效: ${MODE}，可选值: page | component | all`);
  process.exit(1);
}

if (!isValidThresholdMode(THRESHOLD_MODE)) {
  console.error(`UI_DIFF_THRESHOLD_MODE 无效: ${THRESHOLD_MODE}，可选值: raw | structure`);
  process.exit(1);
}

function resolveTargets() {
  const taggedPages = PAGE_TARGETS.map((target) => ({ ...target, mode: 'page' }));
  const taggedComponents = COMPONENT_TARGETS.map((target) => ({ ...target, mode: 'component' }));

  if (MODE === 'page') return taggedPages;
  if (MODE === 'component') return taggedComponents;
  return [...taggedPages, ...taggedComponents];
}

const targets = resolveTargets();

async function ensureDir(dir) {
  await mkdir(dir, { recursive: true });
}

async function fileExists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

function toHighResUrl(url) {
  if (!url) return url;
  if (url.includes('=w')) return url;
  return `${url}=w${BASELINE_WIDTH}`;
}

async function fetchWithRetry(url, attempts = 3) {
  let lastError;

  for (let i = 0; i < attempts; i += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);

    try {
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response;
    } catch (error) {
      clearTimeout(timer);
      lastError = error;
      if (i < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, (i + 1) * 1000));
      }
    }
  }

  throw lastError;
}

async function ensureBaseline(target) {
  if (target.baselinePath) {
    const localPath = path.isAbsolute(target.baselinePath)
      ? target.baselinePath
      : path.join(ROOT, target.baselinePath);

    if (!(await fileExists(localPath))) {
      throw new Error(`基线文件不存在: ${localPath}`);
    }

    return { baselinePath: localPath, status: 'local_baseline' };
  }

  const baselinePath = path.join(BASELINE_DIR, `${target.id}.png`);
  if (await fileExists(baselinePath)) {
    return { baselinePath, status: 'cached_baseline' };
  }

  if (!target.baselineUrl) {
    return { baselinePath, status: 'missing_baseline', skipped: true };
  }

  const highResUrl = toHighResUrl(target.baselineUrl);
  const response = await fetchWithRetry(highResUrl);
  const bytes = Buffer.from(await response.arrayBuffer());
  await writeFile(baselinePath, bytes);

  return { baselinePath, status: 'downloaded_baseline' };
}

function cropPng(png, crop, label) {
  if (!crop) return png;

  const x = Math.max(0, Math.floor(crop.x));
  const y = Math.max(0, Math.floor(crop.y));
  const width = Math.max(1, Math.floor(crop.width));
  const height = Math.max(1, Math.floor(crop.height));

  if (x + width > png.width || y + height > png.height) {
    throw new Error(
      `${label} 裁剪区域越界: x=${x}, y=${y}, width=${width}, height=${height}, source=${png.width}x${png.height}`,
    );
  }

  const cropped = new PNG({ width, height });
  PNG.bitblt(png, cropped, x, y, width, height, 0, 0);
  return cropped;
}

function cropToCommon(a, b) {
  const width = Math.min(a.width, b.width);
  const height = Math.min(a.height, b.height);

  const aCrop = new PNG({ width, height });
  const bCrop = new PNG({ width, height });
  PNG.bitblt(a, aCrop, 0, 0, width, height, 0, 0);
  PNG.bitblt(b, bCrop, 0, 0, width, height, 0, 0);

  return { width, height, aCrop, bCrop };
}

function toGrayscale(png) {
  const gray = new PNG({ width: png.width, height: png.height });

  for (let i = 0; i < png.data.length; i += 4) {
    const r = png.data[i];
    const g = png.data[i + 1];
    const b = png.data[i + 2];
    const a = png.data[i + 3];
    const luma = Math.round(0.299 * r + 0.587 * g + 0.114 * b);

    gray.data[i] = luma;
    gray.data[i + 1] = luma;
    gray.data[i + 2] = luma;
    gray.data[i + 3] = a;
  }

  return gray;
}

function downsamplePng(png, factor = 4) {
  if (factor <= 1) return png;

  const width = Math.max(1, Math.floor(png.width / factor));
  const height = Math.max(1, Math.floor(png.height / factor));
  const resized = new PNG({ width, height });

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const startX = x * factor;
      const startY = y * factor;
      const endX = Math.min(startX + factor, png.width);
      const endY = Math.min(startY + factor, png.height);

      let total = 0;
      let count = 0;
      for (let yy = startY; yy < endY; yy += 1) {
        for (let xx = startX; xx < endX; xx += 1) {
          const idx = (yy * png.width + xx) * 4;
          total += png.data[idx];
          count += 1;
        }
      }

      const value = Math.round(total / count);
      const outIdx = (y * width + x) * 4;
      resized.data[outIdx] = value;
      resized.data[outIdx + 1] = value;
      resized.data[outIdx + 2] = value;
      resized.data[outIdx + 3] = 255;
    }
  }

  return resized;
}

function roundPercent(value) {
  return Number(value.toFixed(4));
}

async function captureActual(browser, target) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1440 },
    deviceScaleFactor: 2,
  });

  if (target.theme) {
    await context.addInitScript((theme) => {
      try {
        localStorage.setItem('theme', theme);
      } catch {
        // ignore
      }

      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }, target.theme);
  }

  const page = await context.newPage();
  await page.goto(`${BASE_URL}${target.path}`, { waitUntil: 'networkidle' });

  if (target.theme === 'dark') {
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
    });
  }

  await page.addStyleTag({
    content:
      '*{animation:none !important; transition:none !important;} html{scroll-behavior:auto !important;}',
  });

  await page.waitForTimeout(220);

  const actualPath = path.join(ACTUAL_DIR, `${target.id}.png`);

  if (target.selector) {
    await page.waitForSelector(target.selector, { state: 'visible', timeout: 10000 });
    const element = page.locator(target.selector).first();
    await element.screenshot({ path: actualPath });
  } else {
    await page.screenshot({ path: actualPath, fullPage: true });
  }

  await context.close();
  return actualPath;
}

async function compareTarget(browser, target) {
  const baseline = await ensureBaseline(target);

  if (baseline.skipped) {
    return {
      id: target.id,
      mode: target.mode,
      path: target.path,
      selector: target.selector ?? null,
      theme: target.theme ?? 'light',
      status: 'skipped_no_baseline',
      rawDiffPercent: null,
      structureDiffPercent: null,
    };
  }

  const actualPath = await captureActual(browser, target);

  const baselineRaw = PNG.sync.read(await readFile(baseline.baselinePath));
  const actualRaw = PNG.sync.read(await readFile(actualPath));

  const baselinePng = cropPng(baselineRaw, target.baselineCrop, `${target.id} baseline`);
  const actualPng = cropPng(actualRaw, target.actualCrop, `${target.id} actual`);

  const { width, height, aCrop, bCrop } = cropToCommon(baselinePng, actualPng);

  const rawDiffPng = new PNG({ width, height });
  const rawDiffPixels = pixelmatch(aCrop.data, bCrop.data, rawDiffPng.data, width, height, {
    threshold: 0.1,
    includeAA: true,
  });

  const grayA = toGrayscale(aCrop);
  const grayB = toGrayscale(bCrop);
  const structureA = downsamplePng(grayA, 4);
  const structureB = downsamplePng(grayB, 4);
  const structureDiffPng = new PNG({ width: structureA.width, height: structureA.height });
  const structureDiffPixels = pixelmatch(
    structureA.data,
    structureB.data,
    structureDiffPng.data,
    structureA.width,
    structureA.height,
    {
      threshold: STRUCTURE_MATCH_THRESHOLD,
    includeAA: false,
    },
  );

  await writeFile(path.join(DIFF_DIR, `${target.id}.raw.png`), PNG.sync.write(rawDiffPng));
  await writeFile(path.join(DIFF_DIR, `${target.id}.structure.png`), PNG.sync.write(structureDiffPng));

  const totalPixels = width * height;
  const rawDiffPercent = (rawDiffPixels / totalPixels) * 100;
  const structureDiffPercent = (structureDiffPixels / (structureA.width * structureA.height)) * 100;

  return {
    id: target.id,
    mode: target.mode,
    path: target.path,
    selector: target.selector ?? null,
    theme: target.theme ?? 'light',
    status: baseline.status,
    baselineSource: target.baselinePath ? 'local' : 'remote',
    rawDiffPercent: roundPercent(rawDiffPercent),
    structureDiffPercent: roundPercent(structureDiffPercent),
    width,
    height,
  };
}

function metricValue(row) {
  return THRESHOLD_MODE === 'raw' ? row.rawDiffPercent : row.structureDiffPercent;
}

async function main() {
  await Promise.all([
    ensureDir(OUTPUT_ROOT),
    ensureDir(BASELINE_DIR),
    ensureDir(ACTUAL_DIR),
    ensureDir(DIFF_DIR),
  ]);

  const browser = await chromium.launch();
  const summary = [];

  try {
    for (const target of targets) {
      const row = await compareTarget(browser, target);
      summary.push(row);
    }
  } finally {
    await browser.close();
  }

  const failed = summary.filter((row) => {
    if (row.status === 'skipped_no_baseline') return false;
    const value = metricValue(row);
    return typeof value === 'number' && value > THRESHOLD_PERCENT;
  });

  const report = {
    generatedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    mode: MODE,
    thresholdPercent: THRESHOLD_PERCENT,
    thresholdMode: THRESHOLD_MODE,
    structureMatchThreshold: STRUCTURE_MATCH_THRESHOLD,
    summary,
  };

  await writeFile(SUMMARY_PATH, JSON.stringify(report, null, 2));

  if (failed.length > 0) {
    console.error('UI Diff 未通过阈值：');
    failed.forEach((row) => {
      const value = metricValue(row);
      console.error(`- [${row.mode}] ${row.id}: ${value}% > ${THRESHOLD_PERCENT}%`);
    });
    process.exit(1);
  }

  console.log(`UI Diff 完成，报告: ${SUMMARY_PATH}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
