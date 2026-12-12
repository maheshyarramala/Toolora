import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KNOWN_ADVISORY_URL = 'https://github.com/advisories/GHSA-mrhx-c7xc-m3w5';
const KNOWN_ADVISORY_TITLE =
  'Zod can exhaust memory while validating oversized constrained collections';

type AuditFinding = {
  severity?: string;
  via?: Array<string | { url?: string; title?: string; range?: string }>;
  nodes?: string[];
};

type AuditReport = {
  metadata?: { vulnerabilities?: { total?: number } };
  vulnerabilities?: Record<string, AuditFinding>;
};

export function evaluateAuditReport(report: AuditReport): {
  allowedFindings: string[];
  unexpectedFindings: string[];
} {
  const vulnerabilities = report.vulnerabilities ?? {};
  const names = Object.keys(vulnerabilities);
  const allowedFindings: string[] = [];
  const unexpectedFindings: string[] = [];

  if (names.length === 0) {
    if ((report.metadata?.vulnerabilities?.total ?? 0) > 0) {
      unexpectedFindings.push('Audit metadata reports vulnerabilities but the findings list is empty.');
    }
    return { allowedFindings, unexpectedFindings };
  }

  for (const [name, finding] of Object.entries(vulnerabilities)) {
    const nodes = finding.nodes ?? [];
    const via = finding.via ?? [];

    if (
      name === '@imgly/background-removal' &&
      finding.severity === 'high' &&
      nodes.includes('node_modules/@imgly/background-removal') &&
      via.length === 1 &&
      via[0] === 'zod'
    ) {
      allowedFindings.push(name);
      continue;
    }

    if (
      name === 'zod' &&
      finding.severity === 'high' &&
      nodes.includes('node_modules/zod') &&
      via.length === 1 &&
      typeof via[0] === 'object' &&
      via[0].url === KNOWN_ADVISORY_URL &&
      via[0].title === KNOWN_ADVISORY_TITLE &&
      via[0].range === '<4.6.6'
    ) {
      allowedFindings.push(name);
      continue;
    }

    unexpectedFindings.push(
      `${name} (${finding.severity ?? 'unknown'}): ${via
        .map((item) => (typeof item === 'string' ? item : item.title ?? item.url ?? 'unknown advisory'))
        .join(', ')}`,
    );
  }

  return { allowedFindings, unexpectedFindings };
}

async function main(): Promise<void> {
  const file = process.argv[2] ?? 'audit-production.json';
  const report = JSON.parse(await readFile(path.resolve(file), 'utf8')) as AuditReport;
  const { allowedFindings, unexpectedFindings } = evaluateAuditReport(report);

  if (unexpectedFindings.length > 0) {
    console.error('Dependency audit policy failed. Unexpected findings:');
    for (const finding of unexpectedFindings) console.error(`- ${finding}`);
    process.exitCode = 1;
    return;
  }

  if (allowedFindings.length > 0) {
    console.warn(
      `Dependency audit policy passed with the documented upstream IMG.LY/Zod exception only: ${allowedFindings.join(', ')}.`,
    );
    console.warn(
      'This is a tracked residual risk, not a clean audit. Reassess when IMG.LY publishes a compatible patched release.',
    );
    return;
  }

  process.stdout.write('Dependency audit policy passed: no vulnerabilities reported.\n');
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  await main();
}
