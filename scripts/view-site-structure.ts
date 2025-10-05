import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface Item {
  id: number;
  name: string;
  parent: number;
  type: string;
}

async function getAllItems(): Promise<Item[]> {
  const cmd = `aws dynamodb scan --table-name pages-tree-structure --filter-expression "PK = :pk" --expression-attribute-values '{"  :pk":{"S":"zwc#website"}}' --output json`;
  
  const { stdout } = await execAsync(cmd);
  const result = JSON.parse(stdout);
  
  return result.Items.map((item: any) => ({
    id: parseInt(item.id.N),
    name: item.name.S,
    parent: parseInt(item.parent.N),
    type: item.type.S
  })).sort((a, b) => a.id - b.id);
}

function printTree(items: Item[], parentId: number, indent: string = '') {
  const children = items.filter(item => item.parent === parentId);
  
  children.forEach((child, index) => {
    const isLast = index === children.length - 1;
    const connector = isLast ? '└── ' : '├── ';
    const childIndent = isLast ? '    ' : '│   ';
    
    const typeEmoji = {
      'set': '📁',
      'page': '📄',
      'alias': '🔗'
    }[child.type] || '📦';
    
    console.log(`${indent}${connector}${typeEmoji} ${child.name} (ID: ${child.id})`);
    printTree(items, child.id, indent + childIndent);
  });
}

async function main() {
  console.log('\n🌳 ZWC Website Structure\n');
  console.log('═'.repeat(50));
  
  const items = await getAllItems();
  printTree(items, 0);
  
  console.log('\n' + '═'.repeat(50));
  console.log(`\n📊 Total items: ${items.length}`);
  console.log(`\n🌐 API: https://pages.zwc.se/zwc/website`);
  console.log(`📚 Docs: https://pages.zwc.se/docs\n`);
}

main().catch(console.error);
