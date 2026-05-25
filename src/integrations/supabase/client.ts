/* eslint-disable @typescript-eslint/no-explicit-any */
// This file handles Supabase client initialization.
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

let rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

// Treat placeholder strings as empty
const isPlaceholderUrl = !rawUrl || rawUrl === 'YOUR_SUPABASE_URL' || rawUrl === 'YOUR_SUPABASE_URL_HERE';
const isPlaceholderKey = !rawKey || rawKey === 'YOUR_SUPABASE_ANON_KEY' || rawKey === 'YOUR_SUPABASE_KEY';

if (!isPlaceholderUrl) {
  // If the user entered just the project reference (e.g., "icixgfoivxcdttbzozhs")
  if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
    if (/^[a-z0-9]{20}$/i.test(rawUrl) || !rawUrl.includes('.')) {
      rawUrl = `https://${rawUrl}.supabase.co`;
    } else {
      rawUrl = `https://${rawUrl}`;
    }
  }

  // Use URL origin to strip any subpaths like '/rest/v1' or trailing slashes
  try {
    const urlObj = new URL(rawUrl);
    rawUrl = urlObj.origin;
  } catch (e) {
    console.error("❌ Erro ao analisar VITE_SUPABASE_URL:", e);
  }
}

const supabaseUrl = rawUrl;
const supabaseKey = rawKey;

// Verify existence of credentials
const hasCredentials = !isPlaceholderUrl && !isPlaceholderKey;

if (!hasCredentials) {
  console.warn(
    '⚠️ Supabase credentials are not configured or are using developer placeholders.\n' +
    'Please set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in your Environment Variables in the settings menu.'
  );
} else {
  console.log('🔌 Supabase Configurado com Sucesso!');
  console.log('🔌 URL Analisada:', supabaseUrl);
  console.log('🔌 Key (6 primeiros caracteres):', supabaseKey ? `${supabaseKey.substring(0, 6)}...` : 'vazia');
}

// -----------------------------------------------------
// 1. MOCK SEEDING AND LOCAL DATABASE MANAGEMENT
// -----------------------------------------------------

// Helper to access LocalStorage objects nicely
const getLocalList = (key: string): any[] => {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(`revu_mock_${key}`);
  return stored ? JSON.parse(stored) : [];
};

const saveLocalList = (key: string, data: any[]) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(`revu_mock_${key}`, JSON.stringify(data));
};

// Seed initial mockup data if first run
const seedLocalStorage = () => {
  if (typeof window === 'undefined') return;
  
  if (!localStorage.getItem('revu_mock_seeded')) {
    // 1. Seed generic mock users
    const users = [
      { id: 'dev-user-id', email: 'guest@designer.com', fullName: 'Demo Designer' }
    ];
    saveLocalList('users', users);

    // 2. Seed some beautiful mock projects
    const projects = [
      {
        id: 'proj-campanha-mobile',
        title: 'Campanha de App Mobile - Revu',
        description: 'Protótipos de tela e fluxo de onboarding da nova campanha do aplicativo móvel corporativo para revisão do cliente.',
        created_at: new Date(Date.now() - 3600000 * 48).toISOString(), // 2 days ago
        status: 'active',
        share_token: 'token-mobile-app',
        cover_image_url: 'https://images.unsplash.com/photo-1541462608141-275173db0804?w=800&auto=format&fit=crop&q=80',
        user_id: 'dev-user-id'
      },
      {
        id: 'proj-landing-ecommerce',
        title: 'Redesenho da Landing Page E-commerce',
        description: 'Redesenho completo da interface desktop da home e processo de checkout focando em conversão de vendas.',
        created_at: new Date(Date.now() - 3600000 * 24).toISOString(), // 1 day ago
        status: 'active',
        share_token: 'token-ecommerce',
        cover_image_url: 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?w=800&auto=format&fit=crop&q=80',
        user_id: 'dev-user-id'
      }
    ];
    saveLocalList('projects', projects);

    // 3. Seed images for those projects
    const projectImages = [
      {
        id: 'img-mobile-1',
        project_id: 'proj-campanha-mobile',
        image_url: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=1200&auto=format&fit=crop&q=80',
        image_name: '01_Onboarding_Slide.png',
        order_index: 0,
        approved: false,
        created_at: new Date(Date.now() - 3600000 * 48).toISOString()
      },
      {
        id: 'img-mobile-2',
        project_id: 'proj-campanha-mobile',
        image_url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200&auto=format&fit=crop&q=80',
        image_name: '02_Dashboard_Feed.png',
        order_index: 1,
        approved: true,
        approved_at: new Date(Date.now() - 3600000 * 2).toISOString(),
        created_at: new Date(Date.now() - 3600000 * 48).toISOString()
      },
      {
        id: 'img-eco-1',
        project_id: 'proj-landing-ecommerce',
        image_url: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=1200&auto=format&fit=crop&q=80',
        image_name: 'V1_Desktop_Homepage.png',
        order_index: 0,
        approved: false,
        created_at: new Date(Date.now() - 3600000 * 24).toISOString()
      }
    ];
    saveLocalList('project_images', projectImages);

    // 4. Seed annotations/comments on images
    const annotations = [
      {
        id: 'ann-1',
        project_image_id: 'img-mobile-1',
        author_name: 'Felipe Santos',
        author_email: 'felipe@cliente.com',
        author_token: 'visitor-token-felipe',
        content: 'Podemos mudar o título principal para usar fontes mais pesadas e modernas? Sinto que falta peso visual.',
        position_x: 35.5,
        position_y: 28.0,
        created_at: new Date(Date.now() - 3600000 * 12).toISOString()
      },
      {
        id: 'ann-2',
        project_image_id: 'img-mobile-1',
        author_name: 'Ana Carolina (QA)',
        author_email: 'ana@qa.com',
        author_token: 'visitor-token-ana',
        content: 'O espaçamento do botão de Call To Action (Próximo) está quebrado em celulares de tela pequena.',
        position_x: 50.0,
        position_y: 82.5,
        created_at: new Date(Date.now() - 3600000 * 6).toISOString()
      },
      {
        id: 'ann-3',
        project_image_id: 'img-eco-1',
        author_name: 'Marcela Souza',
        author_email: 'marcela@marketing.com',
        author_token: 'visitor-token-marcela',
        content: 'A imagem do banner principal está um pouco genérica. Que tal colocarmos ilustrações estilizadas da marca?',
        position_x: 65.0,
        position_y: 35.0,
        created_at: new Date(Date.now() - 3600000 * 2).toISOString()
      }
    ];
    saveLocalList('annotations', annotations);

    // 5. Seed versions
    const imageVersions = [
      {
        id: 'ver-mobile-1-old',
        project_image_id: 'img-mobile-1',
        image_url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1200&auto=format&fit=crop&q=80',
        version_number: 1,
        replaced_at: new Date(Date.now() - 3600000 * 40).toISOString(),
        is_current: false
      }
    ];
    saveLocalList('project_image_versions', imageVersions);

    // 6. Seed mock favorites and notifications
    saveLocalList('favorites', []);
    saveLocalList('notifications', [
      { id: 'not-1', user_id: 'dev-user-id', content: 'Felipe Santos adicionou um feedback em 01_Onboarding_Slide.png', read: false, created_at: new Date().toISOString() }
    ]);

    localStorage.setItem('revu_mock_seeded', 'true');
  }
};

// Execute seeding immediately if in browser
if (typeof window !== 'undefined') {
  seedLocalStorage();
}

// Helper to push mock notification items
const addMockNotification = (content: string) => {
  const notifications = getLocalList('notifications');
  notifications.unshift({
    id: crypto.randomUUID(),
    user_id: 'dev-user-id',
    content,
    read: false,
    created_at: new Date().toISOString()
  });
  saveLocalList('notifications', notifications);
};

// -----------------------------------------------------
// 2. QUERY BUILDER MOCK IMPLEMENTATION
// -----------------------------------------------------

class MockQueryBuilder {
  private tableName: string;
  private filters: Array<{ column: string; value: any; type?: string }> = [];
  private sortCol: string | null = null;
  private sortAsc: boolean = true;
  private singleMode: boolean = false;
  private insertData: any = null;
  private updateData: any = null;
  private deleteMode: boolean = false;

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  select(fields?: string) {
    return this;
  }

  insert(data: any) {
    this.insertData = data;
    return this;
  }

  update(data: any) {
    this.updateData = data;
    return this;
  }

  delete() {
    this.deleteMode = true;
    return this;
  }

  order(column: string, options: { ascending?: boolean } = {}) {
    this.sortCol = column;
    this.sortAsc = options.ascending !== false;
    return this;
  }

  eq(column: string, value: any) {
    this.filters.push({ column, value });
    return this;
  }

  neq(column: string, value: any) {
    this.filters.push({ column, value, type: 'neq' });
    return this;
  }

  single() {
    this.singleMode = true;
    return this;
  }

  async then(onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) {
    try {
      const res = await this.execute();
      return onfulfilled ? onfulfilled(res) : res;
    } catch (err) {
      if (onrejected) return onrejected(err);
      throw err;
    }
  }

  async execute() {
    // Read list
    let data = getLocalList(this.tableName);

    // 1. Handle Insertion
    if (this.insertData) {
      const rows = Array.isArray(this.insertData) ? this.insertData : [this.insertData];
      const inserted = rows.map(r => {
        const id = r.id || crypto.randomUUID();
        const obj = {
          id,
          created_at: new Date().toISOString(),
          ...r
        };
        data.push(obj);
        return obj;
      });
      saveLocalList(this.tableName, data);
      
      if (this.tableName === 'annotations') {
        addMockNotification(`Novo feedback adicionado na imagem!`);
      }

      return { data: this.singleMode ? inserted[0] : inserted, error: null };
    }

    // 2. Handle Update
    if (this.updateData) {
      let updatedCount = 0;
      data = data.map(item => {
        let matches = true;
        for (const f of this.filters) {
          if (item[f.column] !== f.value) {
            matches = false;
            break;
          }
        }
        if (matches) {
          updatedCount++;
          return { ...item, ...this.updateData };
        }
        return item;
      });
      saveLocalList(this.tableName, data);
      return { data: updatedCount > 0 ? {} : null, error: null };
    }

    // 3. Handle Delete
    if (this.deleteMode) {
      data = data.filter(item => {
        let matches = true;
        for (const f of this.filters) {
          if (item[f.column] !== f.value) {
            matches = false;
            break;
          }
        }
        return !matches; // Retain items that DO NOT match filters
      });
      saveLocalList(this.tableName, data);
      return { data: null, error: null };
    }

    // 4. Handle SELECT (Read queries)
    let result = [...data];
    for (const f of this.filters) {
      if (f.type === 'neq') {
        result = result.filter(item => item[f.column] !== f.value);
      } else {
        result = result.filter(item => item[f.column] === f.value);
      }
    }

    // Sort order
    if (this.sortCol) {
      result.sort((a, b) => {
        const valA = a[this.sortCol!];
        const valB = b[this.sortCol!];
        if (valA < valB) return this.sortAsc ? -1 : 1;
        if (valA > valB) return this.sortAsc ? 1 : -1;
        return 0;
      });
    }

    if (this.singleMode) {
      const match = result[0];
      return { 
        data: match || null, 
        error: match ? null : { message: "Item não encontrado no banco de dados local." } 
      };
    }

    return { data: result, error: null };
  }
}

// -----------------------------------------------------
// 3. STORAGE MOCK SYSTEM
// -----------------------------------------------------

class MockStorageBuilder {
  private bucket: string;

  constructor(bucket: string) {
    this.bucket = bucket;
  }

  async upload(path: string, file: File | Blob) {
    // Generate a beautiful base64-like data URL or use a beautiful default unsplash photo
    const randomKeywords = ['design', 'app', 'ui', 'website', 'branding', 'dashboard', 'prototype'];
    const randomKw = randomKeywords[Math.floor(Math.random() * randomKeywords.length)];
    const mockUrl = `https://images.unsplash.com/photo-${Math.floor(Math.random() * 50) + 1500000000000}?w=1200&auto=format&fit=crop&q=80&q_kw=${randomKw}`;
    
    // Store url/base64 cache mapped by path
    const fileCache = JSON.parse(localStorage.getItem('revu_storage_cache') || '{}');
    fileCache[path] = mockUrl;
    localStorage.setItem('revu_storage_cache', JSON.stringify(fileCache));
    
    return { data: { path }, error: null };
  }

  getPublicUrl(path: string) {
    const fileCache = JSON.parse(localStorage.getItem('revu_storage_cache') || '{}');
    const url = fileCache[path] || 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=1200&auto=format&fit=crop&q=80';
    return { data: { publicUrl: url } };
  }

  async createSignedUrl(path: string, expires: number) {
    const fileCache = JSON.parse(localStorage.getItem('revu_storage_cache') || '{}');
    const url = fileCache[path] || 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?w=1200&auto=format&fit=crop&q=80';
    return { data: { signedUrl: url }, error: null };
  }
}

// -----------------------------------------------------
// 4. MOCK CLIENT INTERFACE DEFINITION
// -----------------------------------------------------

const authStateListeners: Array<(event: string, session: any) => void> = [];

const getMockSession = () => {
  if (typeof window === 'undefined') return null;
  const stored = localStorage.getItem('revu_mock_session');
  return stored ? JSON.parse(stored) : null;
};

const triggerAuthListeners = (event: string, session: any) => {
  authStateListeners.forEach(listener => listener(event, session));
};

const mockSupabase = {
  auth: {
    onAuthStateChange: (callback: (event: string, session: any) => void) => {
      authStateListeners.push(callback);
      // Let's immediately call with current session status
      const currentSession = getMockSession();
      // If we are not configured and don't have a session, we can auto-login the developer for supreme user experience!
      if (!currentSession && typeof window !== 'undefined') {
        const autoSession = {
          user: { id: 'dev-user-id', email: 'guest@designer.com', user_metadata: { full_name: 'Demo Designer' } },
          expires_at: 9999999999
        };
        localStorage.setItem('revu_mock_session', JSON.stringify(autoSession));
        setTimeout(() => {
          callback('SIGNED_IN', autoSession);
        }, 100);
      } else {
        setTimeout(() => {
          callback('SIGNED_IN', currentSession);
        }, 100);
      }
      return {
        data: {
          subscription: {
            unsubscribe: () => {
              const idx = authStateListeners.indexOf(callback);
              if (idx !== -1) authStateListeners.splice(idx, 1);
            }
          }
        }
      };
    },

    getSession: async () => {
      let session = getMockSession();
      if (!session && typeof window !== 'undefined') {
        // Auto sign in as designer guest if no setup
        session = {
          user: { id: 'dev-user-id', email: 'guest@designer.com', user_metadata: { full_name: 'Demo Designer' } },
          expires_at: 9999999999
        };
        localStorage.setItem('revu_mock_session', JSON.stringify(session));
      }
      return { data: { session }, error: null };
    },

    getUser: async () => {
      const session = getMockSession();
      return { data: { user: session ? session.user : null }, error: null };
    },

    signUp: async (credentials: any) => {
      const { email, password, options } = credentials;
      const newUser = {
        id: crypto.randomUUID(),
        email,
        user_metadata: {
          full_name: options?.data?.full_name || email.split('@')[0],
        }
      };
      const session = { user: newUser, expires_at: 9999999999 };
      localStorage.setItem('revu_mock_session', JSON.stringify(session));
      triggerAuthListeners('SIGNED_IN', session);
      return { data: { user: newUser, session }, error: null };
    },

    signInWithPassword: async (credentials: any) => {
      const { email } = credentials;
      const mockUser = {
        id: 'dev-user-id',
        email: email || 'guest@designer.com',
        user_metadata: {
          full_name: email ? email.split('@')[0] : 'Demo Designer'
        }
      };
      const session = { user: mockUser, expires_at: 9999999999 };
      localStorage.setItem('revu_mock_session', JSON.stringify(session));
      triggerAuthListeners('SIGNED_IN', session);
      return { data: { user: mockUser, session }, error: null };
    },

    signOut: async () => {
      localStorage.removeItem('revu_mock_session');
      triggerAuthListeners('SIGNED_OUT', null);
      return { error: null };
    }
  },

  from: (tableName: string) => {
    return new MockQueryBuilder(tableName);
  },

  storage: {
    from: (bucket: string) => {
      return new MockStorageBuilder(bucket);
    }
  },

  channel: (channelName: string) => {
    return {
      on: (event: string, filter: any, callback: any) => {
        return {
          subscribe: () => ({ unsubscribe: () => {} })
        };
      },
      subscribe: () => ({ unsubscribe: () => {} })
    };
  },

  removeChannel: (channel: any) => {},

  // -----------------------------------------------------
  // 5. STUNNING RPC POSTGRES FUNCTIONS EMULATOR
  // -----------------------------------------------------
  rpc: (funcName: string, params: any = {}) => {
    return {
      single: async () => {
        const result = await emulateRpcSelection(funcName, params);
        return { data: result[0] || null, error: result.length > 0 ? null : { message: 'Item RPC not found' } };
      },
      async then(onfulfilled?: (value: any) => any, onrejected?: (reason: any) => any) {
        try {
          const data = await emulateRpcSelection(funcName, params);
          const res = { data, error: null };
          return onfulfilled ? onfulfilled(res) : res;
        } catch (err) {
          if (onrejected) return onrejected(err);
          throw err;
        }
      }
    };
  }
};

// RPC Emulator helper matching the queries executed in pages
async function emulateRpcSelection(funcName: string, params: any): Promise<any[]> {
  const projects = getLocalList('projects');
  const images = getLocalList('project_images');
  const annotations = getLocalList('annotations');
  const favorites = getLocalList('favorites');
  const versions = getLocalList('project_image_versions');

  switch (funcName) {
    case 'get_project_by_share_token': {
      const tok = params.p_share_token;
      return projects.filter(p => p.share_token === tok);
    }
    
    case 'get_project_images_by_share_token': {
      const tok = params.p_share_token;
      const proj = projects.find(p => p.share_token === tok);
      if (!proj) return [];
      return images.filter(img => img.project_id === proj.id);
    }

    case 'get_favorites_by_share_token': {
      const tok = params.p_share_token;
      const author = params.p_author_token;
      const proj = projects.find(p => p.share_token === tok);
      if (!proj) return [];
      const imageIds = images.filter(img => img.project_id === proj.id).map(i => i.id);
      return favorites.filter(f => imageIds.includes(f.project_image_id) && f.author_token === author);
    }

    case 'toggle_favorite_with_share_token': {
      const imageId = params.p_project_image_id;
      const authorToken = params.p_author_token;
      
      const favList = [...favorites];
      const matchIndex = favList.findIndex(f => f.project_image_id === imageId && f.author_token === authorToken);
      
      let isAdded = false;
      if (matchIndex !== -1) {
        favList.splice(matchIndex, 1);
      } else {
        favList.push({
          id: crypto.randomUUID(),
          project_image_id: imageId,
          author_token: authorToken,
          created_at: new Date().toISOString()
        });
        isAdded = true;
      }
      
      saveLocalList('favorites', favList);
      return [isAdded]; // true if added, false if removed
    }

    case 'get_annotations_by_share_token': {
      const imageId = params.p_project_image_id;
      return annotations.filter(ann => ann.project_image_id === imageId);
    }

    case 'add_annotation_with_share_token': {
      const annList = [...annotations];
      const newAnn = {
        id: crypto.randomUUID(),
        project_image_id: params.p_project_image_id,
        author_name: params.p_author_name,
        author_email: params.p_author_email || '',
        author_token: params.p_author_token,
        content: params.p_content,
        position_x: params.p_position_x,
        position_y: params.p_position_y,
        created_at: new Date().toISOString()
      };
      
      annList.push(newAnn);
      saveLocalList('annotations', annList);
      addMockNotification(`${params.p_author_name} comentou no projeto: "${params.p_content.substring(0, 30)}..."`);
      return [newAnn];
    }

    case 'update_annotation_with_token': {
      let annList = [...annotations];
      annList = annList.map(ann => {
        if (ann.id === params.p_annotation_id && ann.author_token === params.p_author_token) {
          return { ...ann, content: params.p_content };
        }
        return ann;
      });
      saveLocalList('annotations', annList);
      return [{}];
    }

    case 'delete_annotation_with_token': {
      let annList = [...annotations];
      annList = annList.filter(ann => !(ann.id === params.p_annotation_id && ann.author_token === params.p_author_token));
      saveLocalList('annotations', annList);
      return [{}];
    }

    case 'get_image_versions_by_share_token': {
      const imageId = params.p_project_image_id;
      return versions.filter(v => v.project_image_id === imageId);
    }

    case 'restore_image_version_with_share_token':
    case 'restore_image_version': {
      const imgId = params.p_image_id;
      const verId = params.p_version_id;
      
      // Swap version: find selected inactive version, set current image url to it, and swap current image details
      const imgList = [...images];
      const verList = [...versions];
      
      const imgIndex = imgList.findIndex(i => i.id === imgId);
      const verIndex = verList.findIndex(v => v.id === verId);
      
      if (imgIndex !== -1 && verIndex !== -1) {
        const img = imgList[imgIndex];
        const ver = verList[verIndex];
        
        const oldUrl = img.image_url;
        img.image_url = ver.image_url;
        ver.image_url = oldUrl;
        
        imgList[imgIndex] = img;
        verList[verIndex] = ver;
        
        saveLocalList('project_images', imgList);
        saveLocalList('project_image_versions', verList);
        addMockNotification(`Versão restaurada na imagem do projeto.`);
      }
      return [{}];
    }

    case 'approve_image_with_share_token': {
      const imageId = params.p_image_id;
      const approved = params.p_approved;
      
      const imgList = [...images];
      const imgIndex = imgList.findIndex(i => i.id === imageId);
      if (imgIndex !== -1) {
        imgList[imgIndex] = {
          ...imgList[imgIndex],
          approved,
          approved_at: approved ? new Date().toISOString() : null
        };
        saveLocalList('project_images', imgList);
        addMockNotification(`Plataforma: Imagem do projeto foi ${approved ? 'APROVADA' : 'REJEITADA'}.`);
      }
      return [{}];
    }

    default:
      return [];
  }
}

// Use standard values or safe fallbacks to avoid startup crashes on real client initialization
const finalUrl = hasCredentials ? supabaseUrl : 'https://placeholder.supabase.co';
const finalKey = hasCredentials ? supabaseKey : 'placeholder-anon-key';

export const isSupabaseConfigured = hasCredentials;

export const supabase = (isSupabaseConfigured 
  ? createClient<Database>(finalUrl, finalKey, {
      auth: {
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
        persistSession: true,
        autoRefreshToken: true,
      }
    })
  : mockSupabase) as any;

export async function safeUpload(
  bucketName: string,
  path: string,
  file: File | Blob,
  options?: any
): Promise<{ data: any; error: any }> {
  // If we are using mockSupabase, call mock directly
  if (!isSupabaseConfigured) {
    return supabase.storage.from(bucketName).upload(path, file);
  }

  // 1. First, try uploading.
  const { data, error } = await supabase.storage.from(bucketName).upload(path, file, options);

  // 2. If it fails because of bucket_not_found or Bucket not found, let's attempt to create the bucket
  if (error && (error.message?.includes('not found') || error.message?.includes('not_found') || error.message?.includes('Bucket not found'))) {
    console.log(`Bucket '${bucketName}' não existe. Tentando criar...`);
    try {
      const isPublic = bucketName === 'project-images';
      const { error: createError } = await supabase.storage.createBucket(bucketName, {
        public: isPublic,
      });

      if (!createError) {
        console.log(`Bucket '${bucketName}' criado com sucesso programaticamente! Tentando upload novamente...`);
        // Retry upload
        return await supabase.storage.from(bucketName).upload(path, file, options);
      } else {
        console.warn(`Tentativa de criação do bucket '${bucketName}' falhou com erro:`, createError);
      }
    } catch (createException) {
      console.warn(`Exceção ao tentar criar bucket '${bucketName}':`, createException);
    }

    // If bucket creation didn't succeed, we enrich the error with clear instructions
    return {
      data: null,
      error: {
        message: `O bucket '${bucketName}' não foi encontrado no seu Supabase.\n\n👉 Para corrigir isso, vá até o painel do Supabase, acesse a aba "Storage" na barra lateral esquerda, e clique em "New Bucket" para criar:\n1. Um bucket Público chamado "project-images"\n2. Um bucket Privado chamado "project-images-private"\n\nDepois disso, tente fazer o upload novamente!`
      }
    };
  }

  return { data, error };
}
