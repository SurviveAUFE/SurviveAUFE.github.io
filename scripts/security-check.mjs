import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createMarkdownRenderer } from 'vitepress';
import { parseYamlFrontmatter } from './yaml-frontmatter.mjs';

export const DANGEROUS_HTML_TAGS = new Set([
  'script',
  'iframe',
  'svg',
  'object',
  'embed',
  'applet',
  'base',
  'meta',
  'form',
  'style',
  'link',
  'template',
  'component',
]);

export const ALLOWED_VUE_COMPONENTS = new Set([
  'ContributeWorkbench',
  'CampusMap3D',
  'CampusPano360',
  'GuideTimeline',
  'GuideFlow',
]);

const NAMED_HTML_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  tab: '\t',
  newline: '\n',
  colon: ':',
  semi: ';',
  sol: '/',
  bsol: '\\',
  lpar: '(',
  rpar: ')',
  num: '#',
};

const SKIP_DIR_NAMES = new Set(['node_modules', '.git']);
const SKIP_RELATIVE_PATHS = new Set(['docs/.vitepress/dist', 'docs/.vitepress/cache']);

const RAW_RULES = [
  // VitePress expands includes before Markdown tokenization, even inside fences.
  {
    name: 'VITEPRESS_FILE_INCLUDE',
    regex: /<!--\s*@include:\s*.*?\s*-->/g,
    message: '请将要发布的文件内容直接写入 Markdown，以便进行安全和隐私检查',
    mask: () => '@include',
  },
  {
    name: 'VITEPRESS_INTERNAL_MARKER',
    regex: /^__VP_PARAMS_START/g,
    message: 'Markdown 源文件不能使用 VitePress 内部动态路由标记',
    mask: () => '__VP_PARAMS_START',
  },
  {
    name: 'UNMASKED_PHONE_NUMBER',
    regex: /(?<!\d)1[3-9]\d{9}(?!\d)/g,
    message: '检测到疑似未脱敏的 11 位个人手机号，请脱敏（如 138****0000）或移除后重试',
    mask: (m) => `${m.slice(0, 3)}****${m.slice(7)}`,
  },
  {
    name: 'UNMASKED_ID_CARD',
    regex: /(?<!\d)[1-9]\d{5}(?:18|19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?!\d)/g,
    message: '检测到疑似未脱敏的 18 位身份证号，严禁公开个人证件信息，请移除后重试',
    mask: (m) => `${m.slice(0, 4)}**********${m.slice(14)}`,
  },
  {
    name: 'FORBIDDEN_DASH',
    regex: /\u2014\u2014|\u2014|\u2013/g,
    message: '禁止使用中文破折号或半角连接号，请改用冒号、括号或逗号',
    mask: (m) => m,
  },
  {
    name: 'FORBIDDEN_CURLY_QUOTE',
    regex: /[\u201c\u201d\u2018\u2019]/g,
    message: '禁止使用中文弯引号，请改用直角引号「」『』或半角引号',
    mask: (m) => m,
  },
  {
    name: 'DEPRECATED_EMAIL',
    regex: new RegExp('bluelee0610' + '@gmail\\.com', 'gi'),
    message: '禁止使用已废弃的旧维护邮箱',
    mask: () => '***@gmail.com',
  },
  {
    name: 'SECRET_LEAK',
    regex: /\bgh[pousr]_[A-Za-z0-9_]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b|\b(?:AKIA|ASIA)[0-9A-Z]{16}\b|-----BEGIN\s+(?:[A-Z0-9]+\s+)*PRIVATE\s+KEY-----|\bAIza[0-9A-Za-z_-]{35}\b|\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
    message: '检测到疑似密钥、Token 或私钥凭据泄露，请立即移除并轮换凭据',
    mask: (m) => (m.length <= 10 ? '***' : `${m.slice(0, 6)}***${m.slice(-2)}`),
  },
];

const DANGEROUS_URI_IN_TEXT_RULES = [
  {
    scheme: 'javascript:',
    regex: /(?<![a-z0-9_-])j[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*a[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*v[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*a[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*s[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*c[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*r[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*i[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*p[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*t[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*:/gi,
  },
  {
    scheme: 'vbscript:',
    regex: /(?<![a-z0-9_-])v[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*b[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*s[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*c[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*r[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*i[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*p[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*t[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*:/gi,
  },
  {
    scheme: 'data:text/html',
    regex: /(?<![a-z0-9_-])d[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*a[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*t[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*a[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*:[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*t[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*e[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*x[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*t[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*\/[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*h[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*t[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*m[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*l/gi,
  },
  {
    scheme: 'data:image/svg+xml',
    regex: /(?<![a-z0-9_-])d[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*a[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*t[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*a[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*:[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*i[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*m[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*a[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*g[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*e[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*\/[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*s[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*v[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*g[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*\+[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*x[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*m[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*l/gi,
  },
  {
    scheme: 'data:application/',
    regex: /(?<![a-z0-9_-])d[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*a[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*t[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*a[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*:[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*a[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*p[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*p[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*l[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*i[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*c[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*a[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*t[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*i[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*o[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*n[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]*\//gi,
  },
];

export function decodeHtmlEntities(input) {
  let out = String(input ?? '');
  for (let pass = 0; pass < 3; pass += 1) {
    const next = out
      .replace(/&#[xX]([0-9a-fA-F]{1,8});?/g, (_, hex) => {
        const cp = Number.parseInt(hex, 16);
        if (cp === 0) return '';
        if (cp > 0 && cp <= 0x10ffff) return String.fromCodePoint(cp);
        return '';
      })
      .replace(/&#([0-9]{1,8});?/g, (_, dec) => {
        const cp = Number.parseInt(dec, 10);
        if (cp === 0) return '';
        if (cp > 0 && cp <= 0x10ffff) return String.fromCodePoint(cp);
        return '';
      })
      .replace(/&([a-zA-Z]+);/g, (full, name) => NAMED_HTML_ENTITIES[name.toLowerCase()] ?? full);
    if (next === out) break;
    out = next;
  }
  return out;
}

export function normalizeUriValue(input) {
  let out = decodeHtmlEntities(input);
  for (let pass = 0; pass < 2; pass += 1) {
    const next = out.replace(/%([0-9a-fA-F]{2})/g, (full, hex) => {
      const code = Number.parseInt(hex, 16);
      if (code === 0) return '';
      if (code > 0 && code <= 0x7f) return String.fromCharCode(code);
      return full;
    });
    if (next === out) break;
    out = next;
  }
  return decodeHtmlEntities(out)
    .replace(/[\s\u0000-\u001f\u007f\u200b-\u200f\ufeff]+/g, '')
    .toLowerCase();
}

export function detectDangerousUriInValue(input) {
  const norm = normalizeUriValue(input);
  const directMatch = norm.match(
    /^(?:javascript:|vbscript:|data:text\/html|data:image\/svg\+xml|data:application\/)/i
  );
  if (directMatch) return directMatch[0];
  return detectDangerousUriInText(input);
}

export function detectDangerousUriInText(input) {
  const decoded = decodeHtmlEntities(input);
  for (const rule of DANGEROUS_URI_IN_TEXT_RULES) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(decoded)) {
      return rule.scheme;
    }
  }
  return null;
}

function lineAtOffset(src, baseLine, offset) {
  return baseLine + src.slice(0, offset).split(/\r?\n/).length - 1;
}

function addViolation(violations, file, line, rule, sample, message) {
  const exists = violations.some(
    (v) => v.file === file && v.line === line && v.rule === rule && v.sample === sample
  );
  if (!exists) {
    violations.push({ file, line, rule, sample, message });
  }
}

function checkTagName(file, tagName, line, violations) {
  const lower = tagName.toLowerCase();
  if (lower === 'script') {
    addViolation(violations, file, line, 'XSS_SCRIPT_TAG', '<script', '禁止在 Markdown 中嵌入 <script> 标签');
    return;
  }
  if (lower === 'iframe') {
    addViolation(violations, file, line, 'XSS_IFRAME_TAG', '<iframe', '禁止在 Markdown 中嵌入 <iframe> 标签');
    return;
  }
  if (DANGEROUS_HTML_TAGS.has(lower)) {
    addViolation(
      violations,
      file,
      line,
      'XSS_DANGEROUS_HTML_TAG',
      `<${lower}`,
      `禁止在 Markdown 中嵌入危险 HTML 标签 <${lower}>`
    );
    return;
  }
  if (/^[A-Z][A-Za-z0-9]*$/.test(tagName) || tagName.includes('-')) {
    if (!ALLOWED_VUE_COMPONENTS.has(tagName)) {
      addViolation(
        violations,
        file,
        line,
        'DISALLOWED_VUE_COMPONENT',
        `<${tagName}`,
        `未在白名单内的 Vue/自定义组件标签 <${tagName}> 被安全门禁拦截`
      );
    }
  }
}

function checkAttribute(file, attrName, attrVal, line, violations) {
  const lower = attrName.toLowerCase();
  if (/^on[a-z]+$/i.test(attrName) && attrVal !== undefined) {
    addViolation(
      violations,
      file,
      line,
      'XSS_INLINE_EVENT_HANDLER',
      `${lower}=`,
      '禁止在 HTML 标签中使用内联事件处理器（如 onclick=/onerror=）'
    );
  } else if (/^v-[a-z-]+(?::(?:\[[^\]]+\]|[a-zA-Z0-9_.:-]+))?(?:\.[a-zA-Z0-9_.:-]+)*$/i.test(attrName)) {
    addViolation(
      violations,
      file,
      line,
      'VUE_TEMPLATE_INJECTION',
      attrName,
      `禁止在 Markdown/HTML 中使用 Vue 指令 ${attrName}`
    );
  } else if (/^@(?:[a-zA-Z_]|\[)/.test(attrName)) {
    addViolation(
      violations,
      file,
      line,
      'VUE_TEMPLATE_INJECTION',
      attrName,
      `禁止在 HTML/组件标签中使用 Vue 事件绑定 ${attrName}`
    );
  } else if (/^:(?:[a-zA-Z_]|\[)/.test(attrName)) {
    addViolation(
      violations,
      file,
      line,
      'VUE_TEMPLATE_INJECTION',
      attrName,
      `禁止在 HTML/组件标签中使用 Vue 动态绑定 ${attrName}`
    );
  } else if (/^\.(?:[a-zA-Z_]|\[)/.test(attrName)) {
    addViolation(
      violations,
      file,
      line,
      'VUE_TEMPLATE_INJECTION',
      attrName,
      `禁止在 HTML/组件标签中使用 Vue 属性简写绑定 ${attrName}`
    );
  } else if (/^#(?:[a-zA-Z_]|\[)/.test(attrName)) {
    addViolation(
      violations,
      file,
      line,
      'VUE_TEMPLATE_INJECTION',
      attrName,
      `禁止在 HTML/组件标签中使用 Vue 插槽指令 ${attrName}`
    );
  }

  if (typeof attrVal === 'string' && attrVal.length > 0) {
    const scheme = detectDangerousUriInValue(attrVal);
    if (scheme) {
      addViolation(
        violations,
        file,
        line,
        'XSS_DANGEROUS_URI',
        scheme,
        `禁止使用危险协议 URI (${scheme})`
      );
    }
    const interp = attrVal.match(/\{\{[\s\S]*?\}\}/);
    if (interp) {
      addViolation(
        violations,
        file,
        line,
        'VUE_INTERPOLATION',
        '{{ ... }}',
        '禁止在属性中注入 Vue 模板插值 {{ ... }}'
      );
    }
  }
}

export function scanHtmlText(
  file,
  htmlText,
  baseLine,
  violations,
  { inlineSegment = false, checkInterpolation = true } = {}
) {
  if (!htmlText) return;

  const tagRe = inlineSegment
    ? /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)(?=[\s/>])((?:[^>"']|"[^"]*"|'[^']*')*)>/g
    : /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)(?=[\s/>]|$)((?:[^>"']|"[^"]*"|'[^']*')*)(?:>|(?=$))/g;
  let tagMatch;
  while ((tagMatch = tagRe.exec(htmlText)) !== null) {
    const isClosing = Boolean(tagMatch[1]);
    const tagName = tagMatch[2];
    const attrsText = tagMatch[3] || '';
    const tagLine = lineAtOffset(htmlText, baseLine, tagMatch.index);

    if (isClosing) {
      if (DANGEROUS_HTML_TAGS.has(tagName.toLowerCase())) {
        checkTagName(file, tagName, tagLine, violations);
      }
      continue;
    }

    checkTagName(file, tagName, tagLine, violations);

    const attrsStart = tagMatch.index + tagMatch[0].indexOf(attrsText);
    const attrRe = /(?:^|[\s/]+|(?<=["']))((?:[@:.#](?:\[[^\]]+\]|[a-zA-Z_][a-zA-Z0-9_.:-]*)|v-[a-zA-Z-]+(?::(?:\[[^\]]+\]|[a-zA-Z0-9_.:-]+))?|[a-zA-Z_][a-zA-Z0-9_.:-]*)(?:\.[a-zA-Z0-9_:-]+)*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g;
    let attrMatch;
    while ((attrMatch = attrRe.exec(attrsText)) !== null) {
      const attrName = attrMatch[1];
      if (!attrName) continue;
      const hasEq = attrMatch[2] !== undefined || attrMatch[3] !== undefined || attrMatch[4] !== undefined;
      const attrVal = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4];
      const nameOffset = attrsStart + attrMatch.index + attrMatch[0].indexOf(attrName);
      const attrLine = lineAtOffset(htmlText, baseLine, nameOffset);
      checkAttribute(file, attrName, hasEq ? attrVal : undefined, attrLine, violations);
    }
  }

  const uriScheme = detectDangerousUriInText(htmlText);
  if (uriScheme) {
    addViolation(
      violations,
      file,
      baseLine,
      'XSS_DANGEROUS_URI',
      uriScheme,
      `禁止使用危险协议 URI (${uriScheme})`
    );
  }

  if (checkInterpolation) {
    const interpRe = /\{\{[\s\S]*?\}\}/g;
    let interpMatch;
    while ((interpMatch = interpRe.exec(htmlText)) !== null) {
      addViolation(
        violations,
        file,
        lineAtOffset(htmlText, baseLine, interpMatch.index),
        'VUE_INTERPOLATION',
        '{{ ... }}',
        '禁止在 HTML 区块中嵌入 Vue 模板插值 {{ ... }}'
      );
    }
  }
}

function scanFrontmatterNodeStrings(file, node, violations, seen = new WeakSet()) {
  if (!node || typeof node !== 'object') return;
  if (seen.has(node)) return;
  seen.add(node);
  const val = node.value;
  if (typeof val === 'string') {
    scanHtmlText(file, val, node.line || 1, violations);
    return;
  }
  if (Array.isArray(val)) {
    for (const child of val) {
      scanFrontmatterNodeStrings(file, child, violations, seen);
    }
    return;
  }
  if (val && typeof val === 'object') {
    const entries = node.entries || Object.entries(val);
    for (const [, child] of entries) {
      scanFrontmatterNodeStrings(file, child, violations, seen);
    }
  }
}

function scanFrontmatterHeadNode(file, headNode, violations) {
  if (!headNode || !Array.isArray(headNode.value)) return;
  for (const entryNode of headNode.value) {
    if (!entryNode || !Array.isArray(entryNode.value)) {
      scanFrontmatterNodeStrings(file, entryNode, violations);
      continue;
    }
    const [tagNode, attrsNode, contentNode] = entryNode.value;
    if (tagNode && typeof tagNode.value === 'string' && /^[a-zA-Z][a-zA-Z0-9:-]*$/.test(tagNode.value)) {
      checkTagName(file, tagNode.value, tagNode.line || entryNode.line || 1, violations);
    } else if (tagNode) {
      scanFrontmatterNodeStrings(file, tagNode, violations);
    }

    if (attrsNode && attrsNode.value && typeof attrsNode.value === 'object' && !Array.isArray(attrsNode.value)) {
      const entries = attrsNode.entries || Object.entries(attrsNode.value);
      for (const [attrName, attrValNode] of entries) {
        const val = attrValNode?.value;
        const valStr = val === undefined || val === null ? '' : String(val);
        checkAttribute(file, attrName, valStr, attrValNode?.line || attrsNode.line || entryNode.line || 1, violations);
      }
    } else if (attrsNode) {
      scanFrontmatterNodeStrings(file, attrsNode, violations);
    }

    if (contentNode) {
      scanFrontmatterNodeStrings(file, contentNode, violations);
    }
  }
}

export function scanFrontmatter(file, contentNoBom, violations) {
  if (!contentNoBom.startsWith('---') || contentNoBom.startsWith('----')) return 0;

  const lineEnd = contentNoBom.indexOf('\n');
  const engine = contentNoBom.slice(3, lineEnd === -1 ? undefined : lineEnd).trim();
  const close = contentNoBom.indexOf('\n---', 3);
  const end = close === -1 ? contentNoBom.length : close + 4;
  if (engine && !['yaml', 'yml', 'json'].includes(engine)) {
    addViolation(
      violations,
      file,
      1,
      'FRONTMATTER_SCRIPT_ENGINE',
      'frontmatter-engine',
      'Frontmatter 仅支持 YAML 或 JSON 数据'
    );
    return end;
  }

  const yamlText = lineEnd === -1 ? '' : contentNoBom.slice(lineEnd + 1, close === -1 ? end : close);
  scanYamlFrontmatter(file, yamlText, violations);
  return end;
}

function scanYamlFrontmatter(file, yamlText, violations) {
  let rootNode;
  try {
    rootNode = parseYamlFrontmatter(yamlText, 2);
  } catch (err) {
    const lineMatch = String(err?.message || '').match(/\bline\s+(\d+)\b/i);
    const errLine = lineMatch ? Number.parseInt(lineMatch[1], 10) : 2;
    addViolation(
      violations,
      file,
      errLine,
      'FRONTMATTER_PARSE_ERROR',
      'yaml-syntax',
      `Frontmatter YAML 解析失败或包含未支持语法 (line ${errLine})`
    );
    return;
  }

  if (!rootNode || !rootNode.value || typeof rootNode.value !== 'object' || Array.isArray(rootNode.value)) {
    scanFrontmatterNodeStrings(file, rootNode, violations);
    return;
  }

  const entries = rootNode.entries || Object.entries(rootNode.value);
  for (const [key, valNode] of entries) {
    if (key === 'head') {
      scanFrontmatterHeadNode(file, valNode, violations);
    } else {
      scanFrontmatterNodeStrings(file, valNode, violations);
    }
  }
}

const INLINE_MARKUP_TOKENS = new Set([
  'em_open',
  'em_close',
  'strong_open',
  'strong_close',
  's_open',
  's_close',
]);

function collectInlineSegments(children, { splitFormatting = false } = {}) {
  const segments = [];
  let current = '';

  function flush() {
    if (current) {
      segments.push(current);
      current = '';
    }
  }

  function visit(nodes) {
    for (const child of nodes) {
      if (child.type === 'code_inline' || child.type.startsWith('math')) {
        flush();
        continue;
      }
      if (splitFormatting && INLINE_MARKUP_TOKENS.has(child.type)) {
        if (child.markup) {
          current += child.markup;
        } else {
          flush();
        }
        continue;
      }
      if (splitFormatting && (child.type.endsWith('_open') || child.type.endsWith('_close'))) {
        flush();
        continue;
      }
      if (child.type === 'softbreak' || child.type === 'hardbreak') {
        current += '\n';
        continue;
      }
      if (child.type === 'text' || child.type === 'html_inline') {
        current += child.content || '';
      }
      if (child.children && child.children.length > 0) {
        visit(child.children);
      }
    }
  }

  visit(children);
  flush();
  return segments;
}

function walkTokens(file, tokens, parentLine, violations) {
  let curLine = parentLine;
  for (const token of tokens) {
    if (token.map) {
      curLine = token.map[0] + 1;
    }
    if (token.type === 'fence' || token.type === 'code_block') {
      if (token.src) {
        addViolation(violations, file, curLine, 'VITEPRESS_FILE_INCLUDE', '<<<',
          '请将要发布的代码直接写入 Markdown 代码块，以便进行安全和隐私检查');
      }
      continue;
    }
    if (token.type.startsWith('math')) {
      curLine += (token.content.match(/\n/g) || []).length;
      continue;
    }
    if (token.type === 'code_inline') {
      curLine += (token.content.match(/\n/g) || []).length;
      continue;
    }
    if (token.type === 'softbreak' || token.type === 'hardbreak') {
      curLine += 1;
      continue;
    }

    if (token.type === 'inline' && token.children && token.children.length > 0) {
      const htmlSegments = collectInlineSegments(token.children, { splitFormatting: true });
      for (const seg of htmlSegments) {
        scanHtmlText(file, seg, curLine, violations, { inlineSegment: true, checkInterpolation: false });
      }
      const interpSegments = collectInlineSegments(token.children, { splitFormatting: false });
      for (const seg of interpSegments) {
        const interp = seg.match(/\{\{[\s\S]*?\}\}/);
        if (interp) {
          addViolation(
            violations,
            file,
            lineAtOffset(seg, curLine, interp.index),
            'VUE_INTERPOLATION',
            '{{ ... }}',
            '禁止在 Markdown 正文中嵌入 Vue 模板插值 {{ ... }}'
          );
        }
      }
      walkTokens(file, token.children, curLine, violations);
      continue;
    }

    if (token.type === 'html_block' || token.type === 'html_inline') {
      if (token.content !== '&ZeroWidthSpace;') {
        scanHtmlText(file, token.content, curLine, violations);
      }
      curLine += (token.content.match(/\n/g) || []).length;
    } else if (token.type === 'text') {
      const scheme = detectDangerousUriInText(token.content);
      if (scheme) {
        addViolation(
          violations,
          file,
          curLine,
          'XSS_DANGEROUS_URI',
          scheme,
          `禁止使用危险协议 URI (${scheme})`
        );
      }
      curLine += (token.content.match(/\n/g) || []).length;
    } else if (token.type === 'link_open' || token.type === 'image') {
      for (const [attrName, attrVal] of token.attrs || []) {
        if ((attrName === 'href' || attrName === 'src') && typeof attrVal === 'string') {
          const scheme = detectDangerousUriInValue(attrVal);
          if (scheme) {
            addViolation(
              violations,
              file,
              curLine,
              'XSS_DANGEROUS_URI',
              scheme,
              `禁止使用危险协议 URI (${scheme})`
            );
          }
        }
      }
    }

    if (token.children && token.children.length > 0) {
      walkTokens(file, token.children, curLine, violations);
    }
  }
}

let cachedMd = null;
async function getMarkdownRenderer() {
  if (!cachedMd) {
    cachedMd = await createMarkdownRenderer(process.cwd(), { math: true });
  }
  return cachedMd;
}

export async function scanMarkdownContent(file, content, mdRenderer) {
  const md = mdRenderer || (await getMarkdownRenderer());
  const violations = [];

  if (content.startsWith('\uFEFF')) {
    addViolation(
      violations,
      file,
      1,
      'UTF8_BOM',
      'U+FEFF',
      '文件包含 UTF-8 BOM，请改用无 BOM 的 UTF-8 保存'
    );
  }

  for (const rule of RAW_RULES) {
    rule.regex.lastIndex = 0;
    let match;
    while ((match = rule.regex.exec(content)) !== null) {
      addViolation(
        violations,
        file,
        lineAtOffset(content, 1, match.index),
        rule.name,
        rule.mask(match[0]),
        rule.message
      );
    }
  }

  const contentNoBom = content.replace(/^\uFEFF/, '');
  const end = scanFrontmatter(file, contentNoBom, violations);
  const bodyForMd = contentNoBom.slice(0, end).replace(/[^\n]/g, '') + contentNoBom.slice(end);
  const tokens = md.parse(bodyForMd, { path: path.resolve(file) });
  walkTokens(file, tokens, 1, violations);

  return violations;
}

export function collectAllMarkdownFiles(rootDir = process.cwd(), currentDir = rootDir, out = []) {
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const fullPath = path.join(currentDir, entry.name);
    const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      if (SKIP_DIR_NAMES.has(entry.name) || SKIP_RELATIVE_PATHS.has(relPath)) continue;
      collectAllMarkdownFiles(rootDir, fullPath, out);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      out.push(relPath);
    }
  }
  return out.sort();
}

export function getChangedMarkdownFiles(baseRef, cwd = process.cwd()) {
  const candidates = [`origin/${baseRef}`, baseRef];
  let resolvedBase = null;

  for (const candidate of candidates) {
    try {
      execFileSync('git', ['rev-parse', '--verify', '--quiet', `${candidate}^{commit}`], {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      resolvedBase = candidate;
      break;
    } catch {
      // Try next candidate base ref
    }
  }

  if (!resolvedBase) {
    const allFiles = collectAllMarkdownFiles(cwd);
    return { files: allFiles, fallbackAll: true, resolvedRef: null };
  }

  const raw = execFileSync(
    'git',
    ['-c', 'core.quotepath=false', 'diff', '--name-only', '-z', '--diff-filter=ACMRT', `${resolvedBase}...HEAD`],
    { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
  );

  const files = raw
    .split('\0')
    .filter((file) => file && file.endsWith('.md') && fs.existsSync(path.join(cwd, file)))
    .sort();

  return { files, fallbackAll: false, resolvedRef: `${resolvedBase}...HEAD` };
}

async function main() {
  const args = process.argv.slice(2);
  let mode = 'all';
  let baseRef = process.env.BASE_REF || 'main';
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--changed') mode = 'changed';
    else if (args[i] === '--all') mode = 'all';
    else if (args[i] === '--base' && args[i + 1]) {
      baseRef = args[i + 1];
      i += 1;
    }
  }

  let targetFiles;
  if (mode === 'changed') {
    const changed = getChangedMarkdownFiles(baseRef, process.cwd());
    if (changed.fallbackAll) {
      console.warn(
        `⚠️ 基准引用 "${baseRef}"（及 origin/${baseRef}）不可用，回退为全量扫描 ${changed.files.length} 个 Markdown 文件。`
      );
    }
    targetFiles = changed.files;
  } else {
    targetFiles = collectAllMarkdownFiles(process.cwd());
  }

  if (targetFiles.length === 0) {
    console.log('No added or modified Markdown files to scan.');
    return;
  }

  console.log(`Scanning ${targetFiles.length} Markdown file(s) [mode=${mode}]:`);
  if (mode === 'changed') {
    for (const f of targetFiles) console.log(` - ${f}`);
  }

  const md = await getMarkdownRenderer();
  const allViolations = [];
  for (const file of targetFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const fileViolations = await scanMarkdownContent(file, content, md);
    allViolations.push(...fileViolations);
  }

  if (allViolations.length > 0) {
    console.error('\n❌ 安全与隐私门禁拦截到以下问题：');
    for (const v of allViolations) {
      console.error(`- [${v.rule}] ${v.file}:${v.line} (${v.sample}) -> ${v.message}`);
    }
    console.error('\n请清理或脱敏上述内容后重新推送。');
    process.exit(1);
  }

  console.log(`✅ Markdown 安全与隐私门禁检查通过（共扫描 ${targetFiles.length} 个文件）。`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main();
}
