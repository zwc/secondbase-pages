import { describe, test, expect } from 'bun:test';
import {
  filterBySearch,
  applyLimit,
  removeDuplicates,
  sortByIndex,
  hasParent,
  findChildren,
  findById,
  findSiblings,
  buildTreeResult,
  calculateNextIndex,
  isValidItemType,
  createPageItem,
  updatePageItem
} from '../../src/core/tree-logic';
import type { PageItem, ApiParams } from '../../src/types';

// Test data
const mockItems: PageItem[] = [
  { id: 1, parent: 0, index: 0, type: 'set', children: 2, name: 'Root Item 1', sort: false, trash: '' },
  { id: 2, parent: 0, index: 1, type: 'set', children: 1, name: 'Root Item 2', sort: false, trash: '' },
  { id: 3, parent: 1, index: 0, type: 'page', children: 0, name: 'Child 1-1', sort: false, trash: '', visible: true, template: 'default' },
  { id: 4, parent: 1, index: 1, type: 'page', children: 0, name: 'Child 1-2', sort: false, trash: '', visible: false, template: 'blog' },
  { id: 5, parent: 2, index: 0, type: 'alias', children: 0, name: 'Child 2-1', sort: false, trash: '', visible: true },
  { id: 6, parent: 3, index: 0, type: 'page', children: 0, name: 'Grandchild', sort: false, trash: '', visible: true, template: 'default' }
];

describe('Tree Logic - Pure Functions', () => {
  describe('filterBySearch', () => {
    test('should filter items by name', () => {
      const result = filterBySearch(mockItems, 'root');
      expect(result.length).toBe(2);
      expect(result.every(item => item.name.toLowerCase().includes('root'))).toBe(true);
    });

    test('should filter items by id', () => {
      const result = filterBySearch(mockItems, '3');
      expect(result.length).toBe(1); // Only id 3
      expect(result.some(item => item.id === 3)).toBe(true);
    });

    test('should be case insensitive', () => {
      const result = filterBySearch(mockItems, 'CHILD');
      expect(result.length).toBeGreaterThan(0);
    });

    test('should return empty array when no matches', () => {
      const result = filterBySearch(mockItems, 'nonexistent');
      expect(result.length).toBe(0);
    });
  });

  describe('applyLimit', () => {
    test('should limit the number of items', () => {
      const result = applyLimit(mockItems, 3);
      expect(result.length).toBe(3);
    });

    test('should return all items if limit is greater than length', () => {
      const result = applyLimit(mockItems, 100);
      expect(result.length).toBe(mockItems.length);
    });

    test('should return empty array when limit is 0', () => {
      const result = applyLimit(mockItems, 0);
      expect(result.length).toBe(0);
    });
  });

  describe('removeDuplicates', () => {
    test('should remove duplicate items by id', () => {
      const itemsWithDuplicates = [
        ...mockItems,
        mockItems[0], // duplicate
        mockItems[2]  // duplicate
      ];
      const result = removeDuplicates(itemsWithDuplicates);
      expect(result.length).toBe(mockItems.length);
    });

    test('should keep first occurrence of duplicates', () => {
      const item1 = { ...mockItems[0], name: 'First' };
      const item2 = { ...mockItems[0], name: 'Second' };
      const result = removeDuplicates([item1, item2]);
      expect(result.length).toBe(1);
      expect(result[0].name).toBe('First');
    });
  });

  describe('sortByIndex', () => {
    test('should sort items by index in ascending order', () => {
      const unsorted = [mockItems[2], mockItems[0], mockItems[1]];
      const result = sortByIndex(unsorted);
      expect(result[0].index).toBeLessThanOrEqual(result[1].index);
    });

    test('should not mutate original array', () => {
      const original = [...mockItems];
      const sorted = sortByIndex(original);
      expect(original).not.toBe(sorted);
    });
  });

  describe('hasParent', () => {
    test('should return true when item has specified parent', () => {
      expect(hasParent(mockItems[2], 1)).toBe(true);
    });

    test('should return false when item does not have specified parent', () => {
      expect(hasParent(mockItems[2], 0)).toBe(false);
    });
  });

  describe('findChildren', () => {
    test('should find all children of a parent', () => {
      const children = findChildren(mockItems, 1);
      expect(children.length).toBe(2);
      expect(children.every(item => item.parent === 1)).toBe(true);
    });

    test('should return empty array when parent has no children', () => {
      const children = findChildren(mockItems, 999);
      expect(children.length).toBe(0);
    });

    test('should find root items when parent is 0', () => {
      const roots = findChildren(mockItems, 0);
      expect(roots.length).toBe(2);
    });
  });

  describe('findById', () => {
    test('should find item by id', () => {
      const item = findById(mockItems, 3);
      expect(item).toBeDefined();
      expect(item?.id).toBe(3);
    });

    test('should return undefined when id not found', () => {
      const item = findById(mockItems, 999);
      expect(item).toBeUndefined();
    });
  });

  describe('findSiblings', () => {
    test('should find siblings of an item', () => {
      const item = mockItems[2]; // Child 1-1
      const siblings = findSiblings(mockItems, item);
      expect(siblings.length).toBe(1);
      expect(siblings[0].id).toBe(4); // Child 1-2
    });

    test('should not include the item itself', () => {
      const item = mockItems[0];
      const siblings = findSiblings(mockItems, item);
      expect(siblings.every(s => s.id !== item.id)).toBe(true);
    });
  });

  describe('buildTreeResult', () => {
    test('should return items with specified parent', () => {
      const params: ApiParams = { parent: 0 };
      const result = buildTreeResult(mockItems, params);
      expect(result.length).toBe(2);
      expect(result.every(item => item.parent === 0)).toBe(true);
    });

    test('should include target siblings when target is specified', () => {
      const params: ApiParams = { parent: 0, target: 3 };
      const result = buildTreeResult(mockItems, params);
      // Should include root items (parent 0) and siblings of target (parent 1)
      expect(result.length).toBeGreaterThan(2);
    });

    test('should include children of target when open_target is true', () => {
      const params: ApiParams = { parent: 0, target: 3, open_target: true };
      const result = buildTreeResult(mockItems, params);
      // Should include grandchild (id: 6)
      expect(result.some(item => item.id === 6)).toBe(true);
    });

    test('should include children of first root when open_root is true', () => {
      const params: ApiParams = { parent: 0, open_root: true };
      const result = buildTreeResult(mockItems, params);
      // Should include children of first root item
      expect(result.some(item => item.parent === 1)).toBe(true);
    });

    test('should apply search filter', () => {
      const params: ApiParams = { parent: 0, search: 'Root Item 1' };
      const result = buildTreeResult(mockItems, params);
      expect(result.length).toBeGreaterThan(0);
      expect(result.every(item => item.name.includes('Root Item 1') || item.id.toString().includes('1'))).toBe(true);
    });

    test('should apply limit', () => {
      const params: ApiParams = { parent: 0, limit: 1 };
      const result = buildTreeResult(mockItems, params);
      expect(result.length).toBe(1);
    });

    test('should handle complex query with multiple parameters', () => {
      const params: ApiParams = {
        parent: 1,
        search: 'Child',
        limit: 5
      };
      const result = buildTreeResult(mockItems, params);
      expect(result.length).toBeLessThanOrEqual(5);
    });
  });

  describe('calculateNextIndex', () => {
    test('should return 0 when parent has no children', () => {
      const nextIndex = calculateNextIndex(mockItems, 999);
      expect(nextIndex).toBe(0);
    });

    test('should return next index after highest sibling index', () => {
      const nextIndex = calculateNextIndex(mockItems, 1);
      expect(nextIndex).toBe(2); // Current max is 1
    });
  });

  describe('isValidItemType', () => {
    test('should return true for valid types', () => {
      expect(isValidItemType('set')).toBe(true);
      expect(isValidItemType('page')).toBe(true);
      expect(isValidItemType('alias')).toBe(true);
      expect(isValidItemType('archive')).toBe(true);
      expect(isValidItemType('trash')).toBe(true);
    });

    test('should return false for invalid types', () => {
      expect(isValidItemType('invalid')).toBe(false);
      expect(isValidItemType('')).toBe(false);
    });
  });

  describe('createPageItem', () => {
    test('should create a page item with required fields', () => {
      const item = createPageItem({
        id: 10,
        parent: 0,
        index: 0,
        type: 'page',
        name: 'New Page'
      });

      expect(item.id).toBe(10);
      expect(item.parent).toBe(0);
      expect(item.type).toBe('page');
      expect(item.name).toBe('New Page');
      expect(item.children).toBe(0);
      expect(item.sort).toBe(false);
      expect(item.trash).toBe('');
    });

    test('should create a page item with optional fields', () => {
      const item = createPageItem({
        id: 10,
        parent: 0,
        index: 0,
        type: 'page',
        name: 'New Page',
        sort: true,
        visible: false,
        template: 'custom'
      });

      expect(item.sort).toBe(true);
      expect(item.visible).toBe(false);
      expect(item.template).toBe('custom');
    });

    test('should create a set item with language', () => {
      const item = createPageItem({
        id: 10,
        parent: 0,
        index: 0,
        type: 'set',
        name: 'New Set',
        language: 'sv'
      });

      expect(item.type).toBe('set');
      expect(item.language).toBe('sv');
    });
  });

  describe('updatePageItem', () => {
    test('should update item fields', () => {
      const original = mockItems[0];
      const updated = updatePageItem(original, { name: 'Updated Name' });

      expect(updated.name).toBe('Updated Name');
      expect(updated.id).toBe(original.id);
    });

    test('should not mutate original item', () => {
      const original = mockItems[0];
      const originalName = original.name;
      updatePageItem(original, { name: 'Updated Name' });

      expect(original.name).toBe(originalName);
    });

    test('should update multiple fields', () => {
      const original = mockItems[2];
      const updated = updatePageItem(original, {
        name: 'New Name',
        visible: false,
        template: 'new-template'
      });

      expect(updated.name).toBe('New Name');
      expect(updated.visible).toBe(false);
      expect(updated.template).toBe('new-template');
    });
  });
});
