import { describe, expect, it } from 'vitest';

import { integrations, modules, reportFamilies, workflow } from './content';
import { BASE } from './paths';

describe('landing content', () => {
  it('covers the accounting feature landscape', () => {
    expect(modules.length).toBeGreaterThanOrEqual(8);
    expect(modules.map((item) => item.title).join(' ')).toContain('Tax');
    expect(modules.every((item) => item.points.length >= 3)).toBe(true);
  });

  it('describes an end-to-end accounting workflow', () => {
    expect(workflow.map((item) => item.title)).toEqual([
      'Capture',
      'Validate',
      'Post',
      'Explain',
    ]);
  });

  it('lists integrations and report families', () => {
    expect(integrations).toHaveLength(6);
    expect(reportFamilies).toContain('Cash flow');
  });

  it('uses the GitHub Pages base path', () => {
    expect(BASE).toBe('/open.accounting');
  });
});
