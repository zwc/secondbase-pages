const API_URL = 'https://pages.zwc.se';
const COMPANY = 'zwc';
const PROJECT = 'website';

async function deleteItem(id: number): Promise<void> {
  const response = await fetch(`${API_URL}/${COMPANY}/${PROJECT}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id })
  });
  
  if (response.ok) {
    console.log(`✓ Deleted item ${id}`);
  }
}

async function cleanup() {
  console.log('🧹 Cleaning up existing data...\n');
  
  // Delete in reverse order (children first, then parents)
  for (let id = 10; id >= 1; id--) {
    await deleteItem(id);
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  console.log('\n✅ Cleanup complete!');
}

cleanup().catch(console.error);
