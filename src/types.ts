export interface PageItem {
  id: number;
  parent: number;
  index: number;
  type: 'set' | 'page' | 'alias' | 'archive' | 'trash';
  children: number;
  name: string;
  sort: boolean;
  trash: '' | 'trashed' | 'intrash';
  language?: string; // for type 'set'
  visible?: boolean; // for type 'page' and 'alias'
  template?: string; // for type 'page'
}

export interface ApiParams {
  parent?: number;
  target?: number;
  open_root?: boolean;
  open_target?: boolean;
  search?: string;
  limit?: number;
}

export interface ApiResponse {
  items: PageItem[];
}

export interface DynamoDBItem {
  PK: string; // company#project
  SK: string; // item#id
  GSI1PK: string; // parent#parentId
  GSI1SK: string; // index#indexValue
  id: number;
  parent: number;
  index: number;
  type: string;
  children: number;
  name: string;
  sort: boolean;
  trash: string;
  language?: string;
  visible?: boolean;
  template?: string;
  company: string;
  project: string;
}

export interface CreateItemParams {
  company: string;
  project: string;
  parent: number;
  type: 'set' | 'page' | 'alias' | 'archive' | 'trash';
  name: string;
  sort?: boolean;
  language?: string;
  visible?: boolean;
  template?: string;
}

export interface UpdateItemParams {
  company: string;
  project: string;
  id: number;
  parent?: number;
  index?: number;
  type?: 'set' | 'page' | 'alias' | 'archive' | 'trash';
  name?: string;
  sort?: boolean;
  trash?: '' | 'trashed' | 'intrash';
  language?: string;
  visible?: boolean;
  template?: string;
}