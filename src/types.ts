export interface Category {
  id: string;
  name: string;
}

export interface Download {
  filename?: string | null;
  path?: string | null;
  size?: number | null;
  displaySize?: string | null;
  sha256?: string | null;
  extension?: string | null;
  architecture?: string | null;
  version?: string | null;
  addedAt?: string;
  direct?: boolean;
  available: boolean;
  downloadType: 'local' | 'release' | 'external' | 'unavailable';
}

export interface Tool {
  id: string;
  name: string;
  description: string;
  fullDescription?: string;
  category: string;
  developer?: string;
  platform?: string;
  architecture?: string;
  version?: string;
  license?: string;
  notes?: string;
  icon?: string;
  glyph?: string;
  website?: string | null;
  addedAt?: string;
  downloads: Download[];
  available: boolean;
}

export interface Catalog {
  categories: Category[];
  tools: Tool[];
  updatedAt?: string;
}
