import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { collection, doc, getDocs, getDoc, query, where, setDoc, addDoc } from 'firebase/firestore';

// ─── OAuth Token Önbelleği ───────────────────────────────────────────────────
let cachedToken: string | null = null;
let tokenExpiry: number = 0;

async function getAccessToken(settings: any): Promise<string> {
  const now = Date.now();
  if (cachedToken && now < tokenExpiry) return cachedToken;

  const baseUrl   = settings.sambaposUrl?.replace(/\/$/, '') || '';
  const tokenUrl  = `${baseUrl}/Token`;

  const params = new URLSearchParams();
  params.append('grant_type',    'password');
  params.append('username',      settings.sambaposUsername     || 'pda');
  params.append('password',      settings.sambaposPassword     || '');
  params.append('client_id',     settings.sambaposClientId     || 'pda');
  params.append('client_secret', settings.sambaposClientSecret || 'test');
  params.append('device_id',     'NEXTJS_SERVER');

  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'ngrok-skip-browser-warning': 'true' },
    body: params,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`SambaPOS OAuth token alınamadı: ${res.status} - ${text}`);
  }

  const data = await res.json();
  cachedToken  = data.access_token;
  tokenExpiry  = now + (data.expires_in || 3600) * 1000 - 60_000;
  return cachedToken!;
}

// ─── GraphQL Yardımcısı ──────────────────────────────────────────────────────
async function gql(settings: any, queryStr: string): Promise<any> {
  const baseUrl = settings.sambaposUrl?.replace(/\/$/, '') || '';
  const gqlUrl  = `${baseUrl}/api/graphql/`;
  const token   = await getAccessToken(settings);

  const res = await fetch(gqlUrl, {
    method: 'POST',
    headers: {
      'Content-Type':                'application/json',
      'Authorization':               `Bearer ${token}`,
      'ngrok-skip-browser-warning':  'true',
    },
    body: JSON.stringify({ query: queryStr }),
  });

  if (res.status === 401) {
    cachedToken = null;
    return gql(settings, queryStr);
  }

  const json = await res.json();
  if (json.errors) throw new Error(json.errors[0]?.message || 'GraphQL Hatası');
  return json.data;
}

export async function POST(request: Request) {
  try {
    const { type, settings: clientSettings, products } = await request.json();

    // Load settings from Firestore if not passed by client
    let settings = clientSettings;
    if (!settings) {
      const settingsSnap = await getDoc(doc(db, 'settings', 'restaurant'));
      if (settingsSnap.exists()) {
        settings = settingsSnap.data();
      }
    }

    if (!settings?.sambaposEnabled || !settings?.sambaposUrl) {
      return NextResponse.json(
        { success: false, error: 'SambaPOS entegrasyonu ayarlarda etkinleştirilmemiş veya URL girilmemiş.' },
        { status: 400 }
      );
    }

    if (type === 'menu') {
      const menuName = settings.sambaposMenuName || 'Menu';
      const menuQuery = `{
        getMenu(name: ${JSON.stringify(menuName)}) {
          categories {
            name
            menuItems {
              name
              product {
                name
                portions {
                  name
                  price
                }
                tags {
                  name
                  value
                }
              }
            }
          }
        }
      }`;

      console.log(`[SambaPOS Proxy API] Menü çekiliyor: ${menuName}`);
      const data = await gql(settings, menuQuery);
      const spCategories = data?.getMenu?.categories || [];

      if (spCategories.length === 0) {
        return NextResponse.json(
          { success: false, error: `SambaPOS'ta '${menuName}' adında bir menü bulunamadı veya içi boş.` },
          { status: 404 }
        );
      }

      return NextResponse.json({ success: true, categories: spCategories });
    } else if (type === 'tags') {
      if (!Array.isArray(products) || products.length === 0) {
        return NextResponse.json({ success: false, error: 'Ürün listesi boş veya geçersiz.' }, { status: 400 });
      }

      console.log(`[SambaPOS Proxy API] Ekstra etiketleri/seçenekleri güncelleniyor. Toplam ürün: ${products.length}`);
      
      const results: Record<string, any> = {};
      const batchSize = 15;
      for (let i = 0; i < products.length; i += batchSize) {
        const batch = products.slice(i, i + batchSize);

        let queryStr = 'query {\n';
        batch.forEach((item, itemIdx) => {
          const globalIdx = i + itemIdx;
          const portions = item.portions || [{ name: 'Normal' }];
          portions.forEach((port: any, portIdx: number) => {
            const alias = `alias_${globalIdx}_${portIdx}`;
            queryStr += `  ${alias}: getOrderTagGroups(productName: ${JSON.stringify(item.name)}, portion: ${JSON.stringify(port.name)}) {\n`;
            queryStr += '    name\n';
            queryStr += '    min\n';
            queryStr += '    max\n';
            queryStr += '    tags {\n';
            queryStr += '      name\n';
            queryStr += '      price\n';
            queryStr += '    }\n';
            queryStr += '  }\n';
          });
        });
        queryStr += '}';

        const batchResult = await gql(settings, queryStr);
        Object.assign(results, batchResult);
      }

      return NextResponse.json({ success: true, tagsData: results });
    } else if (type === 'sync') {
      const menuName = settings.sambaposMenuName || 'Menu';
      const menuQuery = `{
        getMenu(name: ${JSON.stringify(menuName)}) {
          categories {
            name
            menuItems {
              name
              product {
                name
                portions {
                  name
                  price
                }
                tags {
                  name
                  value
                }
              }
            }
          }
        }
      }`;

      console.log(`[SambaPOS Menu Sync] Menü çekiliyor: ${menuName}`);
      const menuData = await gql(settings, menuQuery);
      const spCategories = menuData?.getMenu?.categories || [];

      if (spCategories.length === 0) {
        return NextResponse.json(
          { success: false, error: `SambaPOS'ta '${menuName}' adında bir menü bulunamadı veya içi boş.` },
          { status: 404 }
        );
      }

      // Collect all products to fetch their tags
      const allProducts: any[] = [];
      spCategories.forEach((cat: any) => {
        cat.menuItems?.forEach((item: any) => {
          if (item.product) {
            allProducts.push(item.product);
          }
        });
      });

      console.log(`[SambaPOS Menu Sync] Ekstra etiketler çekiliyor: Toplam ürün: ${allProducts.length}`);
      const tagsResults: Record<string, any> = {};
      const batchSize = 15;
      
      for (let i = 0; i < allProducts.length; i += batchSize) {
        const batch = allProducts.slice(i, i + batchSize);
        let queryStr = 'query {\n';
        batch.forEach((item, itemIdx) => {
          const globalIdx = i + itemIdx;
          const portions = item.portions || [{ name: 'Normal' }];
          portions.forEach((port: any, portIdx: number) => {
            const alias = `alias_${globalIdx}_${portIdx}`;
            queryStr += `  ${alias}: getOrderTagGroups(productName: ${JSON.stringify(item.name)}, portion: ${JSON.stringify(port.name)}) {\n`;
            queryStr += '    name\n';
            queryStr += '    min\n';
            queryStr += '    max\n';
            queryStr += '    tags {\n';
            queryStr += '      name\n';
            queryStr += '      price\n';
            queryStr += '    }\n';
            queryStr += '  }\n';
          });
        });
        queryStr += '}';

        try {
          const batchResult = await gql(settings, queryStr);
          Object.assign(tagsResults, batchResult);
        } catch (tagErr) {
          console.warn('[SambaPOS Menu Sync] Etiket bilet sorgu hatası:', tagErr);
        }
      }

      // Fetch existing categories from Firestore
      const catSnap = await getDocs(collection(db, 'categories'));
      const existingCats = new Map<string, { id: string; order: number }>();
      catSnap.forEach(d => {
        const data = d.data();
        existingCats.set(data.name, { id: d.id, order: data.order });
      });

      // Fetch existing menu items from Firestore
      const itemSnap = await getDocs(collection(db, 'menuItems'));
      const existingItems = new Map<string, { id: string; categoryId: string; image?: string; description?: string; tags?: string[] }>();
      itemSnap.forEach(d => {
        const data = d.data();
        existingItems.set(data.name, {
          id: d.id,
          categoryId: data.categoryId,
          image: data.image,
          description: data.description,
          tags: data.tags
        });
      });

      let categoriesSynced = 0;
      let itemsAdded = 0;
      let itemsUpdated = 0;

      let productGlobalIdx = 0;

      // Process and save categories & items
      for (let catIdx = 0; catIdx < spCategories.length; catIdx++) {
        const spCat = spCategories[catIdx];
        let catId = '';
        const existingCat = existingCats.get(spCat.name);

        if (existingCat) {
          catId = existingCat.id;
          await setDoc(doc(db, 'categories', catId), {
            name: spCat.name,
            order: catIdx,
            active: true
          }, { merge: true });
        } else {
          const newCatRef = await addDoc(collection(db, 'categories'), {
            name: spCat.name,
            order: catIdx,
            active: true
          });
          catId = newCatRef.id;
        }
        categoriesSynced++;

        const menuItems = spCat.menuItems || [];
        for (let itemIdx = 0; itemIdx < menuItems.length; itemIdx++) {
          const spItem = menuItems[itemIdx];
          if (!spItem.product) continue;

          const spProd = spItem.product;
          
          // Map portions with their fetched order tag groups
          const portionsMapped = (spProd.portions || []).map((port: any, portIdx: number) => {
            const alias = `alias_${productGlobalIdx}_${portIdx}`;
            const spTagGroups = tagsResults[alias] || [];
            
            const orderTagGroupsMapped = spTagGroups.map((group: any) => ({
              id: group.name,
              name: group.name,
              min: group.min || 0,
              max: group.max || 1,
              tags: (group.tags || []).map((t: any) => ({
                id: t.name,
                name: t.name,
                price: t.price || 0
              }))
            }));

            return {
              name: port.name,
              price: port.price,
              orderTagGroups: orderTagGroupsMapped
            };
          });

          // Base price is the price of the first portion
          const basePrice = portionsMapped[0]?.price || 0;

          const existingItem = existingItems.get(spProd.name);
          if (existingItem) {
            // Update existing menu item, keeping custom content intact
            await setDoc(doc(db, 'menuItems', existingItem.id), {
              name: spProd.name,
              price: basePrice,
              portions: portionsMapped,
              categoryId: catId,
              order: itemIdx,
              active: true
            }, { merge: true });
            itemsUpdated++;
          } else {
            // Create new menu item
            await addDoc(collection(db, 'menuItems'), {
              name: spProd.name,
              description: '',
              price: basePrice,
              image: '',
              tags: [],
              portions: portionsMapped,
              categoryId: catId,
              order: itemIdx,
              active: true
            });
            itemsAdded++;
          }

          productGlobalIdx++;
        }
      }

      // Update sync log in settings
      await setDoc(doc(db, 'settings', 'restaurant'), {
        sambaposLastSync: new Date().toISOString(),
        sambaposSyncStatus: 'success'
      }, { merge: true });

      return NextResponse.json({
        success: true,
        summary: {
          categoriesSynced,
          itemsAdded,
          itemsUpdated
        }
      });
    } else {
      return NextResponse.json({ success: false, error: 'Geçersiz istek tipi.' }, { status: 400 });
    }
  } catch (err: any) {
    console.error('[SambaPOS Proxy API] Hata:', err.message);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
