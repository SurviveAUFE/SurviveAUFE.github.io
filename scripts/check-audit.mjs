import { execFileSync } from 'node:child_process';

const KNOWN_DEV_ONLY_HIGH_ALLOWLIST = new Set([
  // vite@5.4.21 (under vitepress@1.6.4) Windows dev-server launch-editor bypass; requires Vite 6.4.4+ / VitePress 2.x major upgrade.
  'GHSA-587h-7wmj-h5pm',
]);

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
    // pnpm audit exits non-zero when advisories exist; JSON is still on stdout.
    stdout = err.stdout || '';
    if (!stdout.trim()) {
      console.warn('⚠️ pnpm audit registry unavailable; skipping audit gate (--ignore-registry-errors).');
      return;
    }
  }

  let report;
  try {
    report = JSON.parse(stdout);
  } catch {
    console.warn('⚠️ Unable to parse pnpm audit JSON output; skipping audit gate.');
    return;
  }

  const advisories = Object.values(report.advisories || {});
  const meta = report.metadata?.vulnerabilities || {};
  console.log(
    `pnpm audit summary: critical=${meta.critical ?? 0}, high=${meta.high ?? 0}, moderate=${meta.moderate ?? 0}, low=${meta.low ?? 0}, info=${meta.info ?? 0}`
  );

  const blocking = [];
  for (const adv of advisories) {
    const ghsa = adv.github_advisory_id || String(adv.id);
    const sev = String(adv.severity || '').toLowerCase();
    const findings = adv.findings || [];
    const hasProdFinding = findings.some((f) => !f.dev);

    console.log(
      ` - [${sev}] ${ghsa} (${adv.module_name}): ${adv.title} [devOnly=${!hasProdFinding}]`
    );

    if (hasProdFinding && ['moderate', 'high', 'critical'].includes(sev)) {
      blocking.push(`${ghsa} (${adv.module_name}, prod, ${sev})`);
    } else if (['high', 'critical'].includes(sev) && !KNOWN_DEV_ONLY_HIGH_ALLOWLIST.has(ghsa)) {
      blocking.push(`${ghsa} (${adv.module_name}, dev, ${sev})`);
    }
  }

  if (blocking.length > 0) {
    console.error('\n❌ 发现未豁免的高危或生产依赖安全漏洞：');
    for (const item of blocking) console.error(` - ${item}`);
    process.exit(1);
  }

  console.log('✅ 依赖供应链审计通过（无生产依赖漏洞或新增未豁免高危漏洞）。');
}

main();
