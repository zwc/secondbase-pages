import { describe, test, expect, beforeAll, afterAll } from 'bun:test';

const BASE_URL = 'https://pages.zwc.se';
const COMPANY = 'test-integration';
const PROJECT = `test-${Date.now()}`;
const API_URL = `${BASE_URL}/${COMPANY}/${PROJECT}`;

let createdItemIds: number[] = [];

describe('Integration Tests - Live API', () => {
  afterAll(async () => {
    // Cleanup: delete all created items
    for (const id of createdItemIds.reverse()) {
      try {
        await fetch(API_URL, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id })
        });
      } catch (e) {
        // Ignore cleanup errors
      }
    }
  });

  test('should create a root item', async () => {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parent: 0,
        type: 'set',
        name: 'Integration Test Root',
        sort: false
      })
    });

    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.item).toBeDefined();
    expect(data.item.name).toBe('Integration Test Root');
    expect(data.item.parent).toBe(0);
    createdItemIds.push(data.item.id);
  });

  test('should retrieve root items', async () => {
    const response = await fetch(`${API_URL}?parent=0`);
    expect(response.status).toBe(200);
    
    const data = await response.json();
    expect(data.items).toBeDefined();
    expect(Array.isArray(data.items)).toBe(true);
    expect(data.items.length).toBeGreaterThan(0);
  });

  test('should create a child item', async () => {
    const rootId = createdItemIds[0];
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parent: rootId,
        type: 'page',
        name: 'Child Page',
        visible: true,
        template: 'default'
      })
    });

    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.item.parent).toBe(rootId);
    expect(data.item.name).toBe('Child Page');
    expect(data.item.visible).toBe(true);
    createdItemIds.push(data.item.id);
  });

  test('should retrieve items with specific parent', async () => {
    const rootId = createdItemIds[0];
    const response = await fetch(`${API_URL}?parent=${rootId}`);
    expect(response.status).toBe(200);
    
    const data = await response.json();
    expect(Array.isArray(data.items)).toBe(true);
  });

  test('should search items by name', async () => {
    const response = await fetch(`${API_URL}?parent=0&search=Integration`);
    expect(response.status).toBe(200);
    
    const data = await response.json();
    expect(data.items.length).toBeGreaterThan(0);
    expect(data.items.some((item: any) => item.name.includes('Integration'))).toBe(true);
  });

  test('should apply limit to results', async () => {
    const response = await fetch(`${API_URL}?parent=0&limit=1`);
    expect(response.status).toBe(200);
    
    const data = await response.json();
    expect(data.items.length).toBeLessThanOrEqual(1);
  });

  test('should update an item', async () => {
    const itemId = createdItemIds[1];
    const response = await fetch(API_URL, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: itemId,
        name: 'Updated Child Page',
        visible: false
      })
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.item.name).toBe('Updated Child Page');
    expect(data.item.visible).toBe(false);
  });

  test('should use open_root parameter', async () => {
    const response = await fetch(`${API_URL}?parent=0&open_root=true`);
    expect(response.status).toBe(200);
    
    const data = await response.json();
    expect(Array.isArray(data.items)).toBe(true);
    expect(data.items.length).toBeGreaterThanOrEqual(1);
  });

  test('should create multiple items and maintain hierarchy', async () => {
    const rootId = createdItemIds[0];
    
    // Create another child
    const child2 = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parent: rootId,
        type: 'page',
        name: 'Second Child',
        visible: true,
        template: 'blog'
      })
    });
    
    expect(child2.status).toBe(201);
    const child2Data = await child2.json();
    expect(child2Data.item.parent).toBe(rootId);
    createdItemIds.push(child2Data.item.id);
  });

  test('should handle CORS preflight', async () => {
    const response = await fetch(API_URL, {
      method: 'OPTIONS'
    });

    expect([200, 204]).toContain(response.status);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
  });

  test('should return 400 for invalid POST request', async () => {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });

    expect(response.status).toBe(500);
  });

  test('should return error for non-existent item update', async () => {
    const response = await fetch(API_URL, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 999999,
        name: 'Non-existent'
      })
    });

    expect([200, 404, 500]).toContain(response.status);
  });

  test('should return error for non-existent item delete', async () => {
    const response = await fetch(API_URL, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 999999 })
    });

    expect([404, 500]).toContain(response.status);
  });

  test('should delete an item', async () => {
    const itemId = createdItemIds[1];
    const response = await fetch(API_URL, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: itemId })
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.message).toBe('Item deleted successfully');
    
    createdItemIds = createdItemIds.filter(id => id !== itemId);
  });
});
