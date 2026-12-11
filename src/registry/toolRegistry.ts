import { CATEGORIES, CATEGORY_MAP } from '../categories/categories';
import type { ToolEngineSpec } from '../types/engine';
import type { ToolCategoryId, ToolDefinition, ToolStatus } from '../types/tool';
import { resolveToolEngineSpec } from './engineSpecs';
import { TOOLS_PART_A } from './toolsPartA';
import { TOOLS_PART_B } from './toolsPartB';

export const TOOLS_REGISTRY: ToolDefinition[] = [...TOOLS_PART_A, ...TOOLS_PART_B];

export const TOTAL_TOOLS_COUNT = TOOLS_REGISTRY.length;
export const TOTAL_CATEGORIES_COUNT = CATEGORIES.length;

export function getToolBySlug(slug: string): ToolDefinition | undefined {
  return TOOLS_REGISTRY.find((tool) => tool.slug === slug);
}

export function getToolById(id: string): ToolDefinition | undefined {
  return TOOLS_REGISTRY.find((tool) => tool.id === id);
}

export function getToolsByCategory(categoryId: ToolCategoryId): ToolDefinition[] {
  return TOOLS_REGISTRY.filter((tool) => tool.category === categoryId);
}

export function getPopularTools(limit = 12): ToolDefinition[] {
  return TOOLS_REGISTRY.filter((tool) => tool.popular && tool.status === 'available').slice(0, limit);
}

export function getRelatedTools(tool: ToolDefinition, limit = 4): ToolDefinition[] {
  const sameCategory = TOOLS_REGISTRY.filter(
    (item) => item.category === tool.category && item.id !== tool.id,
  );
  return sameCategory.slice(0, limit);
}

export function getToolStatusCounts(): Record<ToolStatus, number> {
  return TOOLS_REGISTRY.reduce(
    (acc, tool) => {
      acc[tool.status] += 1;
      return acc;
    },
    { available: 0, partial: 0, 'coming-soon': 0 } as Record<ToolStatus, number>,
  );
}

export interface SearchToolsOptions {
  category?: ToolCategoryId | 'all';
  status?: ToolStatus | 'all';
  limit?: number;
}

export function searchTools(
  rawQuery: string,
  options: SearchToolsOptions = {},
): ToolDefinition[] {
  const { category = 'all', status = 'all', limit } = options;
  const query = rawQuery.trim().toLowerCase();

  let pool = TOOLS_REGISTRY;

  if (category !== 'all') {
    pool = pool.filter((tool) => tool.category === category);
  }

  if (status !== 'all') {
    pool = pool.filter((tool) => tool.status === status);
  }

  if (!query) {
    return typeof limit === 'number' ? pool.slice(0, limit) : pool;
  }

  const terms = query.split(/\s+/).filter(Boolean);

  const scored = pool
    .map((tool) => {
      const categoryDef = CATEGORY_MAP[tool.category];
      const nameLower = tool.name.toLowerCase();
      const shortDescLower = tool.shortDescription.toLowerCase();
      const descLower = tool.description.toLowerCase();
      const categoryNameLower = categoryDef.name.toLowerCase();
      const keywordsJoined = tool.keywords.join(' ').toLowerCase();

      let score = 0;

      if (nameLower === query) score += 120;
      else if (nameLower.startsWith(query)) score += 90;
      else if (nameLower.includes(query)) score += 65;

      if (tool.slug.includes(query)) score += 45;
      if (categoryNameLower.includes(query) || tool.category === query) score += 35;
      if (keywordsJoined.includes(query)) score += 50;
      if (shortDescLower.includes(query)) score += 25;
      if (descLower.includes(query)) score += 15;

      // Multi-term matching
      if (terms.length > 1) {
        const searchable = `${nameLower} ${tool.slug} ${categoryNameLower} ${keywordsJoined} ${shortDescLower} ${descLower}`;
        const allTermsMatch = terms.every((term) => searchable.includes(term));
        if (allTermsMatch) {
          score += 40;
        }
      }

      if (score > 0 && tool.status === 'available') {
        score += 10;
      }

      return { tool, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.tool.number - b.tool.number)
    .map((entry) => entry.tool);

  return typeof limit === 'number' ? scored.slice(0, limit) : scored;
}

export function getStatusLabel(status: ToolStatus): string {
  switch (status) {
    case 'available':
      return 'Available';
    case 'partial':
      return 'Beta';
    case 'coming-soon':
      return 'Coming Soon';
  }
}

export function getToolEngineSpec(tool: ToolDefinition): ToolEngineSpec {
  return resolveToolEngineSpec(tool);
}

export function isToolExecutable(tool: ToolDefinition): boolean {
  if (tool.status !== 'available') return false;
  const spec = resolveToolEngineSpec(tool);
  return Boolean(tool.component) || Boolean(spec.processor);
}

