/**
 * Small, storage-free helpers for the home tool directory.
 * Never alter a saved user's card order or any destination route.
 */
export type HomeToolCategory = 'main' | 'research' | 'publishing' | 'system';

export const HOME_TOOL_CATEGORIES: readonly {
  id: HomeToolCategory;
  label: string;
  description: string;
}[] = [
  { id: 'main', label: 'मुख्य सेवाएँ', description: 'होम के प्रमुख टूल भी यहीं उपलब्ध हैं' },
  { id: 'research', label: 'वैदिक ज्योतिष शोध', description: 'गणना, शोधन एवं खगोलीय परीक्षण' },
  { id: 'publishing', label: 'प्रकाशन व बैकअप', description: 'जन्मपत्री और सुरक्षित अभिलेख' },
  { id: 'system', label: 'सिस्टम कस्टमाइजेशन', description: 'ऐप की दिखावट और सत्यापन' }
];

export interface HomeDirectoryTool {
  id: string;
  title: string;
  desc?: string;
  searchAliases?: string;
  category: HomeToolCategory;
}

/** Stable, distinct entries even if an old customization record repeats IDs. */
export function distinctHomeTools<T extends HomeDirectoryTool>(tools: readonly T[]): T[] {
  const seen = new Set<string>();
  return tools.filter((tool) => {
    if (!tool.id || seen.has(tool.id)) return false;
    seen.add(tool.id);
    return true;
  });
}

/** Search works for Devanagari, Roman terms, and common spacing differences. */
export function matchesHomeToolSearch(tool: HomeDirectoryTool, query: string): boolean {
  const simplify = (value: string) => value.normalize('NFKC').toLocaleLowerCase().replace(/[\s\-_]+/g, ' ').trim();
  const search = simplify(query);
  if (!search) return true;
  const candidate = simplify(`${tool.title} ${tool.desc ?? ''} ${tool.searchAliases ?? ''}`);
  return candidate.includes(search) || search.split(' ').every((part) => candidate.includes(part));
}

/** Each tool is shown once, under its sole declared category. */
export function groupHomeTools<T extends HomeDirectoryTool>(tools: readonly T[]) {
  const unique = distinctHomeTools(tools);
  return HOME_TOOL_CATEGORIES.map((category) => ({
    ...category,
    tools: unique.filter((tool) => tool.category === category.id)
  })).filter((group) => group.tools.length > 0);
}
