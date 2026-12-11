import { describe, expect, it } from 'vitest';
import { evaluateAuditReport } from '../../scripts/check-audit-policy';

const advisory = {
  url: 'https://github.com/advisories/GHSA-mrhx-c7xc-m3w5',
  title: 'Zod can exhaust memory while validating oversized constrained collections',
  range: '<4.6.6',
};

function report(vulnerabilities: Parameters<typeof evaluateAuditReport>[0]['vulnerabilities']) {
  return {
    metadata: { vulnerabilities: { total: Object.keys(vulnerabilities ?? {}).length } },
    vulnerabilities,
  };
}

describe('Phase 10 dependency audit policy', () => {
  it('accepts a clean audit', () => {
    expect(evaluateAuditReport(report({}))).toEqual({
      allowedFindings: [],
      unexpectedFindings: [],
    });
  });

  it('accepts only the documented IMG.LY to Zod advisory chain', () => {
    const result = evaluateAuditReport(
      report({
        '@imgly/background-removal': {
          severity: 'high',
          via: ['zod'],
          nodes: ['node_modules/@imgly/background-removal'],
        },
        zod: {
          severity: 'high',
          via: [advisory],
          nodes: ['node_modules/zod'],
        },
      }),
    );

    expect(result.allowedFindings.sort()).toEqual([
      '@imgly/background-removal',
      'zod',
    ]);
    expect(result.unexpectedFindings).toEqual([]);
  });

  it('rejects any additional or unrelated vulnerable package', () => {
    const result = evaluateAuditReport(
      report({
        zod: {
          severity: 'high',
          via: [advisory],
          nodes: ['node_modules/zod'],
        },
        'new-risky-package': {
          severity: 'critical',
          via: ['another advisory'],
          nodes: ['node_modules/new-risky-package'],
        },
      }),
    );

    expect(result.unexpectedFindings).toHaveLength(1);
    expect(result.unexpectedFindings[0]).toContain('new-risky-package');
  });

  it('rejects changes to the accepted package path or advisory details', () => {
    const result = evaluateAuditReport(
      report({
        '@imgly/background-removal': {
          severity: 'high',
          via: ['zod'],
          nodes: ['node_modules/another-package'],
        },
        zod: {
          severity: 'high',
          via: [{ ...advisory, range: '<4.6.7' }],
          nodes: ['node_modules/zod'],
        },
      }),
    );

    expect(result.allowedFindings).toEqual([]);
    expect(result.unexpectedFindings).toHaveLength(2);
  });
});
