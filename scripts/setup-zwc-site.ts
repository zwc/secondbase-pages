const API_URL = 'https://pages.zwc.se';
const COMPANY = 'zwc';
const PROJECT = 'website';

interface CreateItemParams {
  parent: number;
  type: 'set' | 'page' | 'alias';
  name: string;
  sort?: boolean;
  language?: string;
  visible?: boolean;
  template?: string;
}

async function createItem(params: CreateItemParams): Promise<any> {
  const response = await fetch(`${API_URL}/${COMPANY}/${PROJECT}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to create ${params.name}: ${response.status} ${errorText}`);
  }
  
  const data = await response.json();
  console.log(`✓ Created: ${params.name} (ID: ${data.item.id}, Parent: ${data.item.parent})`);
  
  // Add a small delay to avoid rate limiting
  await new Promise(resolve => setTimeout(resolve, 100));
  
  return data.item;
}

async function setupSite() {
  console.log('🚀 Setting up zwc.se website structure...\n');

  // Create root language sets
  const seRoot = await createItem({
    parent: 0,
    type: 'set',
    name: 'Swedish Site',
    language: 'se',
    sort: true
  });

  const enRoot = await createItem({
    parent: 0,
    type: 'set',
    name: 'English Site',
    language: 'en',
    sort: true
  });

  console.log('\n📚 Creating Swedish pages...');
  
  // Swedish pages
  const seHome = await createItem({
    parent: seRoot.id,
    type: 'page',
    name: 'Hem',
    visible: true,
    template: 'home'
  });

  const seAbout = await createItem({
    parent: seRoot.id,
    type: 'page',
    name: 'Om oss',
    visible: true,
    template: 'about'
  });

  const seTeam = await createItem({
    parent: seAbout.id,
    type: 'page',
    name: 'Vårt team',
    visible: true,
    template: 'team'
  });

  const seServices = await createItem({
    parent: seRoot.id,
    type: 'page',
    name: 'Tjänster',
    visible: true,
    template: 'services'
  });

  const seWebDev = await createItem({
    parent: seServices.id,
    type: 'page',
    name: 'Webbutveckling',
    visible: true,
    template: 'service'
  });

  const seAppDev = await createItem({
    parent: seServices.id,
    type: 'page',
    name: 'Apputveckling',
    visible: true,
    template: 'service'
  });

  const seCloudSolutions = await createItem({
    parent: seServices.id,
    type: 'page',
    name: 'Molnlösningar',
    visible: true,
    template: 'service'
  });

  const seProjects = await createItem({
    parent: seRoot.id,
    type: 'page',
    name: 'Projekt',
    visible: true,
    template: 'projects'
  });

  const seProject1 = await createItem({
    parent: seProjects.id,
    type: 'page',
    name: 'E-handelsplattform',
    visible: true,
    template: 'project'
  });

  const seProject2 = await createItem({
    parent: seProjects.id,
    type: 'page',
    name: 'Mobilapp för logistik',
    visible: true,
    template: 'project'
  });

  const seContact = await createItem({
    parent: seRoot.id,
    type: 'page',
    name: 'Kontakt',
    visible: true,
    template: 'contact'
  });

  const seLocation = await createItem({
    parent: seRoot.id,
    type: 'page',
    name: 'Var vi finns',
    visible: true,
    template: 'location'
  });

  console.log('\n📚 Creating English pages...');

  // English pages
  const enHome = await createItem({
    parent: enRoot.id,
    type: 'page',
    name: 'Home',
    visible: true,
    template: 'home'
  });

  const enAbout = await createItem({
    parent: enRoot.id,
    type: 'page',
    name: 'About Us',
    visible: true,
    template: 'about'
  });

  const enTeam = await createItem({
    parent: enAbout.id,
    type: 'page',
    name: 'Our Team',
    visible: true,
    template: 'team'
  });

  const enServices = await createItem({
    parent: enRoot.id,
    type: 'page',
    name: 'Services',
    visible: true,
    template: 'services'
  });

  const enWebDev = await createItem({
    parent: enServices.id,
    type: 'page',
    name: 'Web Development',
    visible: true,
    template: 'service'
  });

  const enAppDev = await createItem({
    parent: enServices.id,
    type: 'page',
    name: 'App Development',
    visible: true,
    template: 'service'
  });

  const enCloudSolutions = await createItem({
    parent: enServices.id,
    type: 'page',
    name: 'Cloud Solutions',
    visible: true,
    template: 'service'
  });

  const enProjects = await createItem({
    parent: enRoot.id,
    type: 'page',
    name: 'Projects',
    visible: true,
    template: 'projects'
  });

  const enProject1 = await createItem({
    parent: enProjects.id,
    type: 'page',
    name: 'E-commerce Platform',
    visible: true,
    template: 'project'
  });

  const enProject2 = await createItem({
    parent: enProjects.id,
    type: 'page',
    name: 'Logistics Mobile App',
    visible: true,
    template: 'project'
  });

  const enContact = await createItem({
    parent: enRoot.id,
    type: 'page',
    name: 'Contact',
    visible: true,
    template: 'contact'
  });

  const enLocation = await createItem({
    parent: enRoot.id,
    type: 'page',
    name: 'Location',
    visible: true,
    template: 'location'
  });

  console.log('\n✅ Site structure created successfully!');
  console.log('\n📊 Summary:');
  console.log(`   Swedish pages: 13`);
  console.log(`   English pages: 13`);
  console.log(`   Total: 28 items (including 2 root sets)`);
  console.log(`\n🌐 View at: ${API_URL}/${COMPANY}/${PROJECT}?parent=0`);
}

setupSite().catch(console.error);
