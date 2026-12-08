import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolveConfig } from 'vitepress';

function safeDecode(input) {
  try {
    return decodeURIComponent(input);
  } catch {
    return input;
  }
}

function pageToRoute(pagePath) {
  const rel = pagePath.replace(/\\/g, '/');
  if (rel === 'index.md') return '/';
  if (rel.endsWith('/index.md')) return `/${rel.slice(0, -'index.md'.length)}`;
  return `/${rel.replace(/\.md$/i, '')}`;
}

function normalizeRoute(raw, basePrefix) {
  let p = safeDecode(String(raw || '').trim()).split('#')[0].split('?')[0];
  if (!p) return '';
  if (basePrefix && p.startsWith(basePrefix)) {
    p = p.slice(basePrefix.length) || '/';
  }
  p = p.replace(/\.(html|md)$/i, '').replace(/\/index$/, '/');
  if (!p.startsWith('/')) p = `/${p}`;
  return p;
}

function collectSidebarLinks(sidebar, out, basePrefix) {
  if (!sidebar) return;
  if (Array.isArray(sidebar)) {
    for (const item of sidebar) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.link === 'string' && !/^(https?:|mailto:|#)/i.test(item.link)) {
        const norm = normalizeRoute(item.link, basePrefix);
        if (norm) out.add(norm);
      }
      if (Array.isArray(item.items)) {
        collectSidebarLinks(item.items, out, basePrefix);
      }
    }
    return;
  }
  if (typeof sidebar === 'object') {
    for (const val of Object.values(sidebar)) {
      collectSidebarLinks(val, out, basePrefix);
    }
  }
}

async function main() {
  const cfg = await resolveConfig('./docs');
  const basePrefix = (cfg.site.base || '/').replace(/\/+$/, '');
  const allRoutes = new Set(cfg.pages.map(pageToRoute));

  const sidebarLinks = new Set();
  collectSidebarLinks(cfg.site.themeConfig?.sidebar, sidebarLinks, basePrefix);

  const contribFile = path.resolve('docs/.vitepress/contribute.config.ts');
  let contribPages = [];
  try {
    const mod = await import(pathToFileURL(contribFile).href);
    contribPages = (mod.default?.pages || mod.contributeConfig?.pages || []).map((p) => p.path);
  } catch {
    const raw = fs.readFileSync(contribFile, 'utf8');
    for (const m of raw.matchAll(/path:\s*'([^']+)'/g)) {
      contribPages.push(m[1]);
    }
  }
  const contributePaths = new Set(contribPages.map((p) => normalizeRoute(p, basePrefix)));

  const SIDEBAR_EXEMPT = new Set(['/']);
  const CONTRIB_EXEMPT = new Set(['/', '/前言/投稿工作台']);

  const errors = [];
  for (const route of [...allRoutes].sort()) {
    if (!SIDEBAR_EXEMPT.has(route) && !sidebarLinks.has(route)) {
      errors.push(`docs 页面未加入 config.mts 侧边栏: ${route}`);
    }
    if (!CONTRIB_EXEMPT.has(route) && !contributePaths.has(route)) {
      errors.push(`docs 页面未加入 contribute.config.ts 投稿列表: ${route}`);
    }
  }
  for (const link of [...sidebarLinks].sort()) {
    if (!allRoutes.has(link)) {
      errors.push(`config.mts 侧边栏存在无对应文件的路径: ${link}`);
    }
  }
  for (const p of [...contributePaths].sort()) {
    if (!allRoutes.has(p)) {
      errors.push(`contribute.config.ts 存在无对应文件的路径: ${p}`);
    }
  }

  if (errors.length > 0) {
    console.error('\n❌ 目录与配置一致性检查失败：');
    for (const err of errors) console.error(`- ${err}`);
    process.exit(1);
  }

  console.log(`✅ 目录与配置一致性校验通过（共核验 ${allRoutes.size} 个页面）。`);
}

await main();
