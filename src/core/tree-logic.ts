import type { PageItem, ApiParams } from '../types';

/**
 * Pure function to filter items by search term
 */
export const filterBySearch = (items: PageItem[], search: string): PageItem[] => {
  const searchLower = search.toLowerCase();
  return items.filter(item => 
    item.name.toLowerCase().includes(searchLower) ||
    item.id.toString().includes(searchLower)
  );
};

/**
 * Pure function to limit the number of items
 */
export const applyLimit = (items: PageItem[], limit: number): PageItem[] => {
  return items.slice(0, limit);
};

/**
 * Pure function to remove duplicate items by id
 */
export const removeDuplicates = (items: PageItem[]): PageItem[] => {
  return items.filter((item, index, self) => 
    index === self.findIndex(i => i.id === item.id)
  );
};

/**
 * Pure function to sort items by index
 */
export const sortByIndex = (items: PageItem[]): PageItem[] => {
  return [...items].sort((a, b) => a.index - b.index);
};

/**
 * Pure function to check if an item should be included based on parent
 */
export const hasParent = (item: PageItem, parentId: number): boolean => {
  return item.parent === parentId;
};

/**
 * Pure function to find children of a specific item
 */
export const findChildren = (items: PageItem[], parentId: number): PageItem[] => {
  return items.filter(item => item.parent === parentId);
};

/**
 * Pure function to find an item by id
 */
export const findById = (items: PageItem[], id: number): PageItem | undefined => {
  return items.find(item => item.id === id);
};

/**
 * Pure function to find siblings of an item (items with the same parent)
 */
export const findSiblings = (items: PageItem[], item: PageItem): PageItem[] => {
  return items.filter(i => i.parent === item.parent && i.id !== item.id);
};

/**
 * Pure function to build the tree query result based on API parameters
 */
export const buildTreeResult = (
  allItems: PageItem[],
  params: ApiParams
): PageItem[] => {
  const { parent = 0, target, open_root, open_target, search, limit } = params;
  
  let resultItems: PageItem[] = [];
  
  // Start with items that have the specified parent
  const parentItems = findChildren(allItems, parent);
  resultItems.push(...parentItems);
  
  // Handle target parameter
  if (target !== undefined && target !== 0) {
    const targetItem = findById(allItems, target);
    if (targetItem) {
      // Include siblings of target
      const siblings = findChildren(allItems, targetItem.parent);
      resultItems.push(...siblings);
      
      // If open_target is true, include children of target
      if (open_target) {
        const targetChildren = findChildren(allItems, target);
        resultItems.push(...targetChildren);
      }
    }
  }
  
  // Handle open_root parameter
  if (parent === 0 && open_root) {
    const sortedParentItems = sortByIndex(parentItems);
    if (sortedParentItems.length > 0) {
      const firstRootItem = sortedParentItems[0];
      const rootChildren = findChildren(allItems, firstRootItem.id);
      resultItems.push(...rootChildren);
    }
  }
  
  // Remove duplicates
  let uniqueItems = removeDuplicates(resultItems);
  
  // Apply search filter
  if (search) {
    uniqueItems = filterBySearch(uniqueItems, search);
  }
  
  // Apply limit
  if (limit && limit > 0) {
    uniqueItems = applyLimit(uniqueItems, limit);
  }
  
  // Sort by index for consistent ordering
  return sortByIndex(uniqueItems);
};

/**
 * Pure function to calculate the next index for a new item under a parent
 */
export const calculateNextIndex = (items: PageItem[], parentId: number): number => {
  const siblings = findChildren(items, parentId);
  if (siblings.length === 0) return 0;
  
  const maxIndex = Math.max(...siblings.map(s => s.index));
  return maxIndex + 1;
};

/**
 * Pure function to validate item type
 */
export const isValidItemType = (type: string): boolean => {
  return ['set', 'page', 'alias', 'archive', 'trash'].includes(type);
};

/**
 * Pure function to create a new PageItem from parameters
 */
export const createPageItem = (params: {
  id: number;
  parent: number;
  index: number;
  type: 'set' | 'page' | 'alias' | 'archive' | 'trash';
  name: string;
  sort?: boolean;
  language?: string;
  visible?: boolean;
  template?: string;
}): PageItem => {
  return {
    id: params.id,
    parent: params.parent,
    index: params.index,
    type: params.type,
    children: 0,
    name: params.name,
    sort: params.sort ?? false,
    trash: '',
    ...(params.language && { language: params.language }),
    ...(params.visible !== undefined && { visible: params.visible }),
    ...(params.template && { template: params.template })
  };
};

/**
 * Pure function to update an item with new fields
 */
export const updatePageItem = (
  item: PageItem,
  updates: Partial<Omit<PageItem, 'id'>>
): PageItem => {
  return { ...item, ...updates };
};
