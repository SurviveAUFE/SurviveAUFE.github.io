import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { createMarkdownRenderer } from 'vitepress';
import { evaluateAuditOutput } from './check-audit.mjs';
import {
  collectAllMarkdownFiles,
  getChangedMarkdownFiles,
  scanMarkdownContent,
} from './security-check.mjs';
import {
  CAMPUS_BUILDINGS,
  NEWCOMER_ROUTES,
  filterCampusBuildings,
  findBuildingIdFromObject,
  normalizeCampusMetadata,
  projectPointToViewport,
  resolveLabelCollisions,
} from '../docs/.vitepress/theme/utils/campusMap3d.ts';
import {
  GUIDE_FLOWS,
  GUIDE_TIMELINES,
} from '../docs/.vitepress/theme/utils/guideDiagrams.ts';
import {
  LIGHTING_PRESETS,
  PANO_SCENES,
  computeLightingState,
  projectHotspotToScreen,
  sphericalToCartesian,
} from '../docs/.vitepress/theme/utils/campusPano360.ts';

let md;

before(async () => {
  md = await createMarkdownRenderer(process.cwd(), { math: true });
});

after(() => {
  md = null;
});

async function scan(content, file = 'docs/test.md') {
  return scanMarkdownContent(file, content, md);
}

describe('security-check: legitimate content allowed', () => {
  test('allows explicit allowlisted ContributeWorkbench and harmless HTML tags', async () => {
    const content = [
      '---',
      'title: 测试页',
      '---',
      '',
      '<ContributeWorkbench />',
      '',
      '<CampusMap3D />',
      '',
      '<GuideTimeline id="undergrad-four-years" />',
      '',
      '<GuideFlow id="major-transfer" />',
      '',
      '<details>',
      '<summary>展开查看详情</summary>',
      '',
      '表格内换行<br>示例。',
      '',
      '</details>',
    ].join('\n');

    const violations = await scan(content);
    assert.deepEqual(violations, []);
  });

  test('preserves token boundaries around inline code spans, emphasis, and comparison operators (no invented tag)', async () => {
    assert.deepEqual(await scan('First <me`example`ta> then continue.'), []);
    assert.deepEqual(await scan('Use <me**ta**> as a mnemonic.'), []);
    assert.deepEqual(await scan('Use <meta**data**> as a mnemonic.'), []);
    assert.deepEqual(await scan('The valid range is 0<N'), []);
  });

  test('allows MathJax inline and block formulas including braces', async () => {
    const content = [
      '# 公式测试',
      '',
      '行内公式 $\\hat{\\beta} = (X^\\top X)^{-1} X^\\top Y$ 与 $R^2$。',
      '',
      '$$',
      '\\text{学分绩} = \\sum \\frac{\\text{学分}}{\\text{总学分}} \\times \\text{成绩}',
      '$$',
    ].join('\n');

    const violations = await scan(content);
    assert.deepEqual(violations, []);
  });

  test('allows dangerous-looking snippets inside fenced and inline code', async () => {
    const content = [
      '文档中提到 `<script>`、`javascript:alert(1)`、`{{ msg }}` 与 `v-html`。',
      '',
      '```html',
      '<script>alert(1)</script>',
      '<svg onload="alert(1)"></svg>',
      '<div v-html="x" @click="y">{{ raw }}</div>',
      '```',
    ].join('\n');

    const violations = await scan(content);
    assert.deepEqual(violations, []);
  });

  test('passes real repository pages with HTML, Vue, and MathJax', async () => {
    const files = [
      'docs/前言/投稿工作台.md',
      'docs/研学篇/index.md',
      'docs/生活篇/校园地图与认路指南.md',
      'docs/路线篇/就业与考公秋招路线/秋招银行四大国企与考公.md',
      'docs/路线篇/金融与数据分析路线/数理与计量基础.md',
    ];
    for (const f of files) {
      const text = fs.readFileSync(f, 'utf8');
      const violations = await scan(text, f);
      assert.deepEqual(violations, [], `Expected 0 violations in ${f}`);
    }
  });
});

describe('security-check: dangerous HTML tags & frontmatter', () => {
  test('blocks all dangerous HTML tags in markdown body', async () => {
    const tags = [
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
    ];
    for (const tag of tags) {
      const violations = await scan(`<${tag} id="x"></${tag}>`);
      assert.ok(violations.length > 0, `Expected <${tag}> to be blocked`);
    }
  });

  test('blocks disallowed Vue component tags', async () => {
    const violations = await scan('<UnknownWidget foo="bar" />');
    assert.ok(violations.some((v) => v.rule === 'DISALLOWED_VUE_COMPONENT'));
  });

  test('produces identical violations for indented, flow, and indentless YAML head spellings', async () => {
    const indented = [
      '---',
      'head:',
      '  - - meta',
      '    - name: description',
      '      content: hello',
      '---',
      '',
      '正文',
    ].join('\n');

    const flow = [
      '---',
      "head: [['meta', { name: 'description', content: 'hello' }]]",
      '---',
      '',
      '正文',
    ].join('\n');

    const indentlessBlock = [
      '---',
      'head:',
      '- - meta',
      '  - name: description',
      '    content: hello',
      '---',
      '',
      '正文',
    ].join('\n');

    const indentlessFlow = [
      '---',
      'head:',
      "- ['meta', { name: 'description', content: 'hello' }]",
      '---',
      '',
      '正文',
    ].join('\n');

    const results = await Promise.all([indented, flow, indentlessBlock, indentlessFlow].map((c) => scan(c)));
    for (const r of results) {
      assert.deepEqual(
        r.map((v) => ({ rule: v.rule, sample: v.sample })),
        [{ rule: 'XSS_DANGEROUS_HTML_TAG', sample: '<meta' }]
      );
    }
  });

  test('detects head entries after multiline plain scalars and through YAML aliases', async () => {
    const multilineDesc = [
      '---',
      'description: first line of plain text',
      '  second line of plain text',
      'head:',
      "  - ['meta', { name: 'description', content: 'hello' }]",
      '---',
      '',
      '正文',
    ].join('\n');

    const aliasHead = [
      '---',
      'x-meta: &metaEntry',
      '  - meta',
      '  - name: description',
      '    content: hello',
      'head:',
      '  - *metaEntry',
      '---',
      '',
      '正文',
    ].join('\n');

    const aliasWholeHead = [
      '---',
      "x-base: &baseAttrs { name: 'description', content: 'hello' }",
      'head:',
      '  - - meta',
      '    - <<: *baseAttrs',
      '---',
      '',
      '正文',
    ].join('\n');

    for (const sample of [multilineDesc, aliasHead, aliasWholeHead]) {
      const violations = await scan(sample);
      assert.deepEqual(
        violations.map((v) => ({ rule: v.rule, sample: v.sample })),
        [{ rule: 'XSS_DANGEROUS_HTML_TAG', sample: '<meta' }]
      );
    }
  });

  test('detects head entries spelled with 8-digit Unicode escapes and rejects unknown escapes', async () => {
    const unicodeEscapedFlow = [
      '---',
      'head: [["\\U0000006deta", { name: "description", content: "hello" }]]',
      '---',
      '',
      '正文',
    ].join('\n');

    const unicodeEscapedBlock = [
      '---',
      'head:',
      '  - - "\\U0000006deta"',
      '    - name: description',
      '      content: hello',
      '---',
      '',
      '正文',
    ].join('\n');

    for (const sample of [unicodeEscapedFlow, unicodeEscapedBlock]) {
      const violations = await scan(sample);
      assert.deepEqual(
        violations.map((v) => ({ rule: v.rule, sample: v.sample })),
        [{ rule: 'XSS_DANGEROUS_HTML_TAG', sample: '<meta' }]
      );
    }

    const unknownEscape = [
      '---',
      'title: "bad \\q escape"',
      '---',
      '',
      '正文',
    ].join('\n');
    const escViolations = await scan(unknownEscape);
    assert.ok(escViolations.some((v) => v.rule === 'FRONTMATTER_PARSE_ERROR'));
  });

  test('rejects unsupported YAML tags explicitly instead of silently skipping', async () => {
    const content = [
      '---',
      'title: !!js/function "function() { return 1; }"',
      '---',
      '',
      '正文',
    ].join('\n');

    const violations = await scan(content);
    assert.ok(violations.some((v) => v.rule === 'FRONTMATTER_PARSE_ERROR'));
  });

  test('blocks dangerous tags and URIs inside frontmatter.head', async () => {
    const content = [
      '---',
      'title: bad head',
      'head:',
      "  - ['meta', { 'http-equiv': 'refresh', content: '0;url=&#106;avascript:alert(1)' }]",
      '  - - svg',
      '    - onload: alert(1)',
      '  - - style',
      '    - {}',
      '    - body { color: red }',
      '---',
      '',
      '正文',
    ].join('\n');

    const violations = await scan(content);
    const rules = new Set(violations.map((v) => v.rule));
    assert.ok(rules.has('XSS_DANGEROUS_HTML_TAG'));
    assert.ok(rules.has('XSS_DANGEROUS_URI'));
    assert.ok(rules.has('XSS_INLINE_EVENT_HANDLER'));
  });

  test('blocks script-executing frontmatter engines', async () => {
    const content = ['---js', '({ title: "x" })', '---', '', 'hello'].join('\n');
    const violations = await scan(content);
    assert.ok(violations.some((v) => v.rule === 'FRONTMATTER_SCRIPT_ENGINE'));
  });

  test('checks named YAML, padded delimiters, and frontmatter ending at EOF', async () => {
    const header = "head: [['meta', {name: description, content: example}]]";
    for (const input of [`---yaml\n${header}\n---`, `---  \r\n${header}\r\n---  `, `---\n${header}`]) {
      assert.ok((await scan(input)).some((v) => v.rule === 'XSS_DANGEROUS_HTML_TAG'));
    }
    assert.deepEqual(await scan('---yaml\ntitle: Example\n---\nHello'), []);
  });

  test('rejects build-time file imports and reserved dynamic-page metadata in source', async () => {
    for (const input of ['```md\n<!-- @include: example.md -->\n```', '<<< ./example.txt']) {
      assert.ok((await scan(input)).some((v) => v.rule === 'VITEPRESS_FILE_INCLUDE'));
    }
    assert.deepEqual(await scan('```md\n<<< ./example.txt\n```'), []);
    assert.ok((await scan('__VP_PARAMS_START{}__VP_PARAMS_END__\nExample')).some(
      (v) => v.rule === 'VITEPRESS_INTERNAL_MARKER'
    ));
  });
});

describe('security-check: obfuscated & dangerous URIs', () => {
  const payloads = [
    '<a href="javascript:alert(1)">a</a>',
    '<a href="&#106;avascript:alert(1)">b</a>',
    '<a href="&#x6a;avascript&#x3a;alert(1)">c</a>',
    '<a href="&#X6A;avascript&colon;alert(1)">d</a>',
    '<a href="java&#x09;script:alert(1)">e</a>',
    '<a href="&amp;#106;avascript:alert(1)">f</a>',
    '<a href="vbscript:msgbox(1)">g</a>',
    '<a href="data:text/html,<p>hi</p>">h</a>',
    '<img src="data:image/svg+xml;base64,PHN2Zz4=" />',
    '<a href="data:application/javascript,alert(1)">i</a>',
    '[link1](&#106;avascript:alert(1))',
    '[link2](java&#x09;script:alert(1))',
    '[link3](data:text/html,xss)',
  ];

  for (const payload of payloads) {
    test(`blocks dangerous URI payload: ${payload}`, async () => {
      const violations = await scan(payload);
      assert.ok(
        violations.some((v) => v.rule === 'XSS_DANGEROUS_URI'),
        `Expected XSS_DANGEROUS_URI for: ${payload}`
      );
    });
  }
});

describe('security-check: Vue SFC template injection', () => {
  const payloads = [
    '<div v-html="payload"></div>',
    '<button v-on:click="doEvil">go</button>',
    '<button v-on="{ click: doEvil }">go</button>',
    '<a v-bind:href="evilUrl">go</a>',
    '<a v-bind="{ href: evilUrl }">go</a>',
    '<div v-bind:[attrName]="label">go</div>',
    '<button v-on:[eventName]="label">go</button>',
    '<button @click="doEvil">go</button>',
    '<button @[eventName]="label">go</button>',
    '<a :href="evilUrl">go</a>',
    '<img :src="evilUrl" />',
    '<div :[attrName]="label">go</div>',
    '<span :[attrName]="label">go</span>',
    '<span :[attrName]="a*b*c">hi</span>',
    '<span @[ev]="x">hi</span>',
    '<div :title="a*b*">hi</div>',
    '<div><span :[attrName]="a*b*c">hi</span></div>',
    '<div .title="label">go</div>',
    '<span .title="label">go</span>',
    '<div .[attrName]="label">go</div>',
    '<ContributeWorkbench :evil="1" />',
    '<ContributeWorkbench :[attrName]="label" />',
    '<ContributeWorkbench .title="label" />',
    '<ContributeWorkbench @click="evil" />',
    '<CampusMap3D @click="evil" />',
    '<CampusMap3D :evil="1" />',
  ];

  for (const payload of payloads) {
    test(`blocks Vue directive/binding payload: ${payload}`, async () => {
      const violations = await scan(payload);
      assert.ok(
        violations.some((v) => v.rule === 'VUE_TEMPLATE_INJECTION'),
        `Expected VUE_TEMPLATE_INJECTION for: ${payload}`
      );
    });
  }

  test('blocks bare and formatted Vue interpolation outside math and code', async () => {
    const v1 = await scan('结果：{{ 7 * 7 }}');
    assert.ok(v1.some((v) => v.rule === 'VUE_INTERPOLATION'));

    const v2 = await scan('拆分：{{ a *b* c }}');
    assert.ok(v2.some((v) => v.rule === 'VUE_INTERPOLATION'));
  });
});

describe('security-check: file discovery and changed-file resolution', () => {
  test('includes docs/cache markdown while excluding docs/.vitepress/cache and docs/.vitepress/dist', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'survive-cache-test-'));
    try {
      fs.mkdirSync(path.join(tmp, 'docs', 'cache'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'docs', 'dist'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'docs', '.vitepress', 'cache'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'docs', '.vitepress', 'dist'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'docs', 'cache', 'guide.md'), '# 缓存指南\n', 'utf8');
      fs.writeFileSync(path.join(tmp, 'docs', 'dist', 'guide.md'), '# 分发指南\n', 'utf8');
      fs.writeFileSync(path.join(tmp, 'docs', '.vitepress', 'cache', 'ignored.md'), '# ignored\n', 'utf8');
      fs.writeFileSync(path.join(tmp, 'docs', '.vitepress', 'dist', 'ignored.md'), '# ignored\n', 'utf8');

      const files = collectAllMarkdownFiles(tmp);
      assert.deepEqual(files, ['docs/cache/guide.md', 'docs/dist/guide.md']);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  test('scans all branch commits when base is present and falls back to full scan when base is unavailable', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'survive-git-test-'));
    try {
      const git = (...args) =>
        execFileSync('git', args, { cwd: tmp, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

      git('init', '-b', 'main');
      git('config', 'user.name', 'Test User');
      git('config', 'user.email', 'test@example.com');
      fs.mkdirSync(path.join(tmp, 'docs'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'docs', 'base.md'), '# base\n', 'utf8');
      git('add', '.');
      git('commit', '-m', 'base');

      git('checkout', '-b', 'feature');
      fs.writeFileSync(path.join(tmp, 'docs', 'first.md'), '# first commit\n', 'utf8');
      git('add', '.');
      git('commit', '-m', 'first');

      fs.writeFileSync(path.join(tmp, 'docs', 'second.md'), '# second commit\n', 'utf8');
      git('add', '.');
      git('commit', '-m', 'second');

      const withBase = getChangedMarkdownFiles('main', tmp);
      assert.equal(withBase.fallbackAll, false);
      assert.deepEqual(withBase.files, ['docs/first.md', 'docs/second.md']);

      const withoutBase = getChangedMarkdownFiles('nonexistent-base', tmp);
      assert.equal(withoutBase.fallbackAll, true);
      assert.deepEqual(withoutBase.files, ['docs/base.md', 'docs/first.md', 'docs/second.md']);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('check-audit: report evaluation', () => {
  test('reports audit as unavailable instead of zero vulnerabilities when registry fails', () => {
    const emptyRes = evaluateAuditOutput('');
    assert.equal(emptyRes.status, 'unavailable');
    assert.equal(emptyRes.summary, null);

    const errJson = JSON.stringify({ error: { code: 'E503', summary: 'registry unreachable' } });
    const errRes = evaluateAuditOutput(errJson);
    assert.equal(errRes.status, 'unavailable');
    assert.equal(errRes.summary, null);

    const zeroOnFail = JSON.stringify({
      advisories: {},
      metadata: { vulnerabilities: { info: 0, low: 0, moderate: 0, high: 0, critical: 0 } },
    });
    const transportFailRes = evaluateAuditOutput(zeroOnFail, 'ERR_PNPM_AUDIT_ENDPOINT', 1);
    assert.equal(transportFailRes.status, 'unavailable');
    assert.equal(transportFailRes.summary, null);
  });

  test('allows documented dev-only GHSA-587h-7wmj-h5pm while blocking new high or prod moderate', () => {
    const passReport = JSON.stringify({
      advisories: {
        '1242658': {
          github_advisory_id: 'GHSA-587h-7wmj-h5pm',
          severity: 'high',
          module_name: 'vite',
          title: 'launch-editor dev bypass',
          findings: [{ dev: true }],
        },
      },
      metadata: {
        vulnerabilities: { info: 0, low: 0, moderate: 0, high: 1, critical: 0 },
      },
    });
    const passRes = evaluateAuditOutput(passReport);
    assert.equal(passRes.status, 'pass');
    assert.equal(passRes.summary.high, 1);

    const failReport = JSON.stringify({
      advisories: {
        '999': {
          github_advisory_id: 'GHSA-0000-0000-0001',
          severity: 'moderate',
          module_name: 'runtime-pkg',
          title: 'prod vuln',
          findings: [{ dev: false }],
        },
      },
      metadata: {
        vulnerabilities: { info: 0, low: 0, moderate: 1, high: 0, critical: 0 },
      },
    });
    const failRes = evaluateAuditOutput(failReport);
    assert.equal(failRes.status, 'fail');
    assert.equal(failRes.blocking.length, 1);
  });
});

describe('security-check: privacy, formatting, and secret leaks', () => {
  test('blocks UTF-8 BOM, phone, ID card, dashes, curly quotes, and deprecated email', async () => {
    const content = [
      '\uFEFF测试文本',
      '手机号 13812345678',
      '身份证 340302200001011234',
      '破折号 \u2014 与 \u2013',
      '弯引号 \u201c你好\u201d',
      '旧邮箱 ' + 'bluelee0610' + '@gmail.com',
    ].join('\n');

    const violations = await scan(content);
    const rules = new Set(violations.map((v) => v.rule));
    assert.ok(rules.has('UTF8_BOM'));
    assert.ok(rules.has('UNMASKED_PHONE_NUMBER'));
    assert.ok(rules.has('UNMASKED_ID_CARD'));
    assert.ok(rules.has('FORBIDDEN_DASH'));
    assert.ok(rules.has('FORBIDDEN_CURLY_QUOTE'));
    assert.ok(rules.has('DEPRECATED_EMAIL'));
  });

  test('blocks high-confidence synthetic secrets without false positives', async () => {
    const fakeGhp = 'ghp_' + 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8';
    const fakePat = 'github_' + 'pat_11ABCDEFG0123456789_abcdefghijklmnopqrstuv';
    const fakeGho = 'gho_' + 'Z9y8X7w6V5u4T3s2R1q0P9o8N7m6L5k4J3i2';
    const fakeAws = 'AKIA' + 'IOSFODNN7EXAMPLE';
    const fakePem = '-----BEGIN ' + 'RSA PRIVATE KEY-----';

    for (const secret of [fakeGhp, fakePat, fakeGho, fakeAws, fakePem]) {
      const violations = await scan(`配置示例：\n\`\`\`\n${secret}\n\`\`\``);
      assert.ok(
        violations.some((v) => v.rule === 'SECRET_LEAK'),
        `Expected SECRET_LEAK for synthetic sample starting with ${secret.slice(0, 8)}`
      );
    }
  });

  test('does not disclose raw credentials in CLI output when YAML parse errors occur', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'survive-cli-redact-'));
    try {
      const syntheticSecret = 'ghp_' + 'Z1y2X3w4V5u6T7s8R9q0P1o2N3m4L5k6J7i8';
      fs.mkdirSync(path.join(tmp, 'docs'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'docs', 'bad.md'),
        [
          '---',
          'title: ok',
          `- ${syntheticSecret}`,
          '---',
          '',
          '正文',
        ].join('\n'),
        'utf8'
      );

      const scriptPath = path.resolve('scripts/security-check.mjs');
      let stdout = '';
      let stderr = '';
      let exitCode = 0;
      try {
        stdout = execFileSync(process.execPath, [scriptPath, '--all'], {
          cwd: tmp,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        });
      } catch (err) {
        stdout = err.stdout || '';
        stderr = err.stderr || '';
        exitCode = typeof err.status === 'number' ? err.status : 1;
      }

      const combined = `${stdout}\n${stderr}`;
      assert.notEqual(exitCode, 0);
      assert.ok(combined.includes('SECRET_LEAK'));
      assert.ok(combined.includes('FRONTMATTER_PARSE_ERROR'));
      assert.equal(combined.includes(syntheticSecret), false, 'CLI output must not leak raw secret');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('campusMap3d: data contract and pure helpers', () => {
  test('contains all 46 locked east and west campus building IDs without duplicates', () => {
    const EXPECTED_EAST_IDS = [
      'east_library', 'east_mingde', 'east_guangxue', 'east_shensi', 'east_boya',
      'east_bowen', 'east_art', 'east_lab', 'east_training', 'east_office1',
      'east_office2', 'east_gym', 'east_north_canteen', 'east_south_canteen',
      'east_north_dorms', 'east_south_dorms', 'east_track_north', 'east_track_south',
      'east_minghu', 'east_plaza', 'east_gate_south', 'east_gate_west', 'east_gate_east',
    ].sort();
    const EXPECTED_WEST_IDS = [
      'west_tonghui', 'west_auditorium', 'west_library', 'west_siyuan', 'west_zhiyuan',
      'west_xingzhi', 'west_office1', 'west_office2', 'west_guard', 'west_canteen1',
      'west_canteen2', 'west_supermarket', 'west_bath', 'west_meiyuan', 'west_jingyuan',
      'west_faculty_dorms', 'west_faculty_home', 'west_hospital', 'west_gym',
      'west_track', 'west_courts', 'west_lotus_pond', 'west_gate_east',
    ].sort();

    const eastIds = new Set(
      CAMPUS_BUILDINGS.filter((b) => b.campus === 'east').map((b) => b.id)
    );
    const westIds = new Set(
      CAMPUS_BUILDINGS.filter((b) => b.campus === 'west').map((b) => b.id)
    );
    assert.equal(CAMPUS_BUILDINGS.length, 46);
    assert.deepEqual([...eastIds].sort(), EXPECTED_EAST_IDS);
    assert.deepEqual([...westIds].sort(), EXPECTED_WEST_IDS);
    assert.deepEqual(
      NEWCOMER_ROUTES.map((r) => r.id),
      ['east_south', 'east_east', 'east_west', 'west_main', 'west_life']
    );
  });

  test('filterCampusBuildings filters by campus, category, and keyword', () => {
    const eastAll = filterCampusBuildings(CAMPUS_BUILDINGS, 'east');
    assert.equal(eastAll.length, 23);

    const westTeaching = filterCampusBuildings(CAMPUS_BUILDINGS, 'west', '教学科研');
    assert.ok(westTeaching.length > 0);
    assert.ok(westTeaching.every((b) => b.campus === 'west' && b.category === '教学科研'));

    const xjth = filterCampusBuildings(CAMPUS_BUILDINGS, 'west', '全部', 'XJTH');
    assert.deepEqual(xjth.map((b) => b.id), ['west_tonghui']);
  });

  test('findBuildingIdFromObject walks parent chain safely for BLDG__ prefix', () => {
    const root = { name: 'Scene', parent: null };
    const bldg = { name: 'BLDG__east_art', parent: root };
    const child = { name: 'mesh_0', parent: bldg };
    assert.equal(findBuildingIdFromObject(child), 'east_art');
    assert.equal(findBuildingIdFromObject({ name: 'BLDG__east_art_1', parent: bldg }), 'east_art');
    assert.equal(findBuildingIdFromObject(root), null);

    const cyclicA = { name: 'a', parent: null };
    const cyclicB = { name: 'b', parent: cyclicA };
    cyclicA.parent = cyclicB;
    assert.equal(findBuildingIdFromObject(cyclicA), null);
  });

  test('projectPointToViewport and resolveLabelCollisions guard depth, bounds, and overlap', () => {
    assert.equal(projectPointToViewport(0, 0, 0, 1000, 600).visible, true);
    assert.equal(projectPointToViewport(0, 0, 1.2, 1000, 600).visible, false);

    const kept = resolveLabelCollisions(
      [
        { id: 'a', name: '普通楼', x: 200, y: 200, priority: 50 },
        { id: 'b', name: '高优楼', x: 210, y: 205, priority: 95 },
        { id: 'c', name: '选中楼', x: 212, y: 208, priority: 10, selected: true },
        { id: 'd', name: '远端楼', x: 450, y: 320, priority: 60 },
      ],
      90,
      26,
      10
    );
    assert.deepEqual(
      kept.map((item) => item.id),
      ['c', 'd']
    );
  });

  test('normalizeCampusMetadata parses camera poses, building poses, and routes cleanly', () => {
    const parsed = normalizeCampusMetadata(
      {
        east: {
          bounds: { min: [-10, 0, -10], max: [10, 5, 10], center: [0, 2.5, 0], size: [20, 5, 20] },
          cameras: { overview: { position: [20, 15, 20], target: [0, 0, 0] } },
          buildings: {
            east_library: { center: [1, 2, 3] },
          },
          routes: [
            { id: 'r1', name: '南门线', points: [[0, 1, 0], [5, 1, 5]] },
          ],
        },
      },
      'east'
    );
    assert.deepEqual(parsed.cameras.overview?.position, [20, 15, 20]);
    assert.deepEqual(parsed.buildings.east_library.center, [1, 2, 3]);
    assert.equal(parsed.routes.length, 1);
  });
});

describe('guideDiagrams: timelines and flowcharts contract', () => {
  test('contains all 3 timelines and 10 flows without forbidden dashes or curly quotes', () => {
    const timelineIds = Object.keys(GUIDE_TIMELINES).sort();
    assert.deepEqual(timelineIds, [
      'baoyan-calendar',
      'kaoyan-calendar',
      'undergrad-four-years',
    ]);
    const flowIds = Object.keys(GUIDE_FLOWS).sort();
    assert.deepEqual(flowIds, [
      'baoyan-dual-track',
      'baoyan-outer-strategy',
      'career-combo',
      'cet-plan',
      'competition-filter',
      'course-selection',
      'graduation-clearance',
      'kaoyan-decision',
      'major-transfer',
      'research-roadmap',
    ]);

    const serialized = JSON.stringify({ GUIDE_TIMELINES, GUIDE_FLOWS });
    assert.equal(/[\u2014\u2013\u201c\u201d\u2018\u2019]|——/.test(serialized), false);

    for (const [key, tl] of Object.entries(GUIDE_TIMELINES)) {
      assert.equal(tl.id, key);
      assert.ok(tl.items.length >= 4);
    }
    for (const [key, fl] of Object.entries(GUIDE_FLOWS)) {
      assert.equal(fl.id, key);
      if (fl.mode === 'steps') {
        assert.ok(Array.isArray(fl.steps) && fl.steps.length >= 3);
      } else {
        assert.ok(Array.isArray(fl.branches) && fl.branches.length >= 2);
      }
    }
  });

  test('blocks dynamic directives even on allowlisted GuideFlow/GuideTimeline tags', async () => {
    const dynamicFlow = '<GuideFlow :id="badId" />\n';
    const violations = await scan(dynamicFlow);
    assert.ok(violations.length > 0);
  });
});

describe('campusPano360: panorama scenes and spherical math contract', () => {
  test('allows explicit allowlisted CampusPano360 tag and ships all scene assets', async () => {
    const violations = await scan('<CampusPano360 />\n');
    assert.deepEqual(violations, []);

    assert.equal(PANO_SCENES.length, 2);
    for (const sc of PANO_SCENES) {
      assert.ok(sc.hotspots.length >= 4);
      for (const rel of [
        sc.posterPath,
        sc.albedo2kPath,
        sc.albedo4kPath,
        sc.normalPath,
        sc.depthPath,
        sc.semanticPath,
      ]) {
        const diskPath = path.join(process.cwd(), 'docs', 'public', rel.replace(/^\/+/, ''));
        assert.equal(fs.existsSync(diskPath), true, `Missing pano asset: ${diskPath}`);
      }
    }
  });

  test('computes spherical vectors, lighting states, and hotspot projections accurately', () => {
    const [x, y, z] = sphericalToCartesian(0, 0);
    assert.ok(Math.abs(x) < 1e-6 && Math.abs(y) < 1e-6 && Math.abs(z - 1) < 1e-6);

    const center = projectHotspotToScreen(0, 0, 0, 0, 74, 1000, 500, 0);
    assert.equal(center.visible, true);
    assert.ok(Math.abs(center.x - 500) < 1e-3 && Math.abs(center.y - 250) < 1e-3);

    const behind = projectHotspotToScreen(180, 0, 0, 0, 74, 1000, 500, 0);
    assert.equal(behind.visible, false);

    const planetMode = projectHotspotToScreen(0, 0, 0, 0, 74, 1000, 500, 1);
    assert.equal(planetMode.visible, false);

    assert.equal(LIGHTING_PRESETS.length, 4);
    const noon = computeLightingState(0.5);
    const night = computeLightingState(0.96);
    assert.ok(night.nightGlow > noon.nightGlow);
    assert.ok(noon.skyBlend < night.skyBlend);
  });
});
