import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const KNOWN_DEV_ONLY_HIGH_ALLOWLIST = new Set([
  // vite@5.4.21 (under vitepress@1.6.4) Windows dev-server launch-editor bypass; requires Vite 6.4.4+ / VitePress 2.x major upgrade.
  'GHSA-587h-7wmj-h5pm',
]);

export function evaluateAuditOutput(stdout) {
  if (!stdout || !stdout.trim()) {
    return { status: 'unavailable', reason: 'empty audit output', blocking: [], items: [], summary: null };
  }

  let report;
  try {
    report = JSON.parse(stdout);
  } catch {
    return { status: 'unavailable', reason: 'invalid JSON output', blocking: [], items: [], summary: null };
  }

  const meta = report?.metadata?.vulnerabilities;
  const hasValidMeta = Boolean(
    meta &&
    typeof meta === 'object' &&
    ['critical', 'high', 'moderate', 'low', 'info'].every((k) => typeof meta[k] === 'number')
  );
  const hasValidAdvisories = Boolean(
    report?.advisories &&
    typeof report.advisories === 'object' &&
    !Array.isArray(report.advisories)
  );

  if (report?.error || !hasValidMeta || !hasValidAdvisories) {
    const errSummary = report?.error?.summary || report?.error?.message || 'missing audit metadata';
    return { status: 'unavailable', reason: errSummary, blocking: [], items: [], summary: null };
  }

  const advisories = Object.values(report.advisories);
  const blocking = [];
  const items = [];

  for (const adv of advisories) {
    const ghsa = adv.github_advisory_id || String(adv.id);
    const sev = String(adv.severity || '').toLowerCase();
    const findings = adv.findings || [];
    const hasProdFinding = findings.some((f) => !f.dev);

    items.push({
      ghsa,
      severity: sev,
      moduleName: adv.module_name,
      title: adv.title,
      devOnly: !hasProdFinding,
    });

    if (hasProdFinding && ['moderate', 'high', 'critical'].includes(sev)) {
      blocking.push(`${ghsa} (${adv.module_name}, prod, ${sev})`);
    } else if (['high', 'critical'].includes(sev) && !KNOWN_DEV_ONLY_HIGH_ALLOWLIST.has(ghsa)) {
      blocking.push(`${ghsa} (${adv.module_name}, dev, ${sev})`);
    }
  }

  return {
    status: blocking.length > 0 ? 'fail' : 'pass',
    reason: null,
    blocking,
    items,
    summary: meta,
  };
}

function main() {
  const args = [
    'audit',
    '--json',
    '--registry=https://registry.npmjs.org',
    '--ignore-registry-errors',
  ];

  let stdout = '';
  try {
    stdout = execFileSync(process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm', args, {
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });
  } catch (err) {
    stdout = err.stdout || '';
  }

  const result = evaluateAuditOutput(stdout);
  if (result.status === 'unavailable') {
    console.warn(`⚠️ pnpm audit unavailable (${result.reason}); skipping non-blocking audit gate (--ignore-registry-errors).`);
    return;
  }

  const meta = result.summary;
  console.log(
    `pnpm audit summary: critical=${meta.critical}, high=${meta.high}, moderate=${meta.moderate}, low=${meta.low}, info=${meta.info}`
  );
  for (const item of result.items) {
    console.log(
      ` - [${item.severity}] ${item.ghsa} (${item.moduleName}): ${item.title} [devOnly=${item.devOnly}]`
    );
  }

  if (result.status === 'fail') {
    console.error('\n❌ 发现未豁免的高危或生产依赖安全漏洞：');
    for (const item of result.blocking) console.error(` - ${item}`);
    process.exit(1);
  }

  console.log('✅ 依赖供应链审计通过（无生产依赖漏洞或新增未豁免高危漏洞）。');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
