import { NextResponse } from 'next/server';

// ─── Sabitler ────────────────────────────────────────────────────────────────
const ORDER_STATUS_NEW  = 'Yeni';
const ORDER_STATUS_SENT = 'Gönderildi';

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
async function gql(settings: any, query: string): Promise<any> {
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
    body: JSON.stringify({ query }),
  });

  if (res.status === 401) {
    cachedToken = null;
    return gql(settings, query);
  }

  const json = await res.json();
  if (json.errors) throw new Error(json.errors[0]?.message || 'GraphQL Hatası');
  return json.data;
}

// ─── Yardımcı: Son Sipariş Numarasını Al ─────────────────────────────────────
async function getLatestOrderNumber(settings: any, ticketId: number): Promise<string> {
  try {
    const result = await gql(settings, `{ getTicket(id: ${ticketId}) { orders { number } } }`);
    const nums   = (result?.getTicket?.orders || []).map((o: any) => o.number);
    return nums.length > 0 ? String(Math.max(...nums)) : '';
  } catch { return ''; }
}

// ─── Yardımcı: Mutfağa Yazdır + Durum Değiştir ──────────────────────────────
async function printAndChangeOrderState(settings: any, ticketId: number, suffix: string = '') {
  const jobName = settings.sambaposKitchenPrintJob || 'Siparişleri Mutfağa Yazdır';
  const stateUpdates = [
    `{stateName:"MutfakDurumu", currentState:"Mutfak", state:"Mutfak-${suffix}"}`,
    `{stateName:"MutfakDurumu", currentState:"Bar",    state:"Bar-${suffix}"}`,
    `{stateName:"MutfakDurumu", currentState:"Tatlı",  state:"Tatlı-${suffix}"}`,
    `{stateName:"MutfakDurumu", currentState:"Fırın",  state:"Fırın-${suffix}"}`,
    `{stateName:"MutfakDurumu", currentState:"Çorba",  state:"Çorba-${suffix}"}`,
  ].join(', ');

  const mutation = `mutation m { executePrintJob(name:${JSON.stringify(jobName)}, ticketId:${ticketId}, orderStateFilters:[{stateName:"Status", state:"${ORDER_STATUS_NEW}"}], nextOrderStates:[{stateName:"Status", currentState:"${ORDER_STATUS_NEW}", state:"${ORDER_STATUS_SENT}"} ${stateUpdates}]) { name } }`;
  await gql(settings, mutation);
}

// ─── Yardımcı: POS Ekranını Yenile ──────────────────────────────────────────
async function sendRefreshMessage(settings: any) {
  try { await gql(settings, `mutation { postTicketRefreshMessage(id:0){ id } }`); } catch {}
}

// ─── Ana POST Handler ────────────────────────────────────────────────────────
export async function POST(request: Request) {
  let mutation = '';
  try {
    const { order, settings } = await request.json();

    if (!order?.id) {
      return NextResponse.json({ success: false, error: 'Sipariş ID bulunamadı.' }, { status: 400 });
    }

    if (!settings?.sambaposEnabled)
      return NextResponse.json({ success: false, error: 'SambaPOS entegrasyonu devre dışı.' }, { status: 400 });
    if (!settings?.sambaposUrl)
      return NextResponse.json({ success: false, error: 'SambaPOS URL tanımlı değil.' }, { status: 400 });



    const isPickup = order.orderType === 'takeaway';
    const isTable = order.orderType === 'table';

    let ticketType = '';
    let department = '';
    let entityType = '';
    let paketState = '';

    if (isPickup) {
      ticketType = settings.sambaposPickupTicketType || 'Gel-Al';
      department = settings.sambaposPickupDepartment || 'Gel-Al';
      entityType = settings.sambaposPickupEntityType || 'Müşteriler';
      paketState = settings.sambaposPickupState || 'Geldi';
    } else if (isTable) {
      ticketType = settings.sambaposTableTicketType || 'Masa';
      department = settings.sambaposTableDepartment || 'Masa Servisi';
      entityType = settings.sambaposTableEntityType || 'Masalar';
      paketState = settings.sambaposTableState || '';
    } else {
      // Delivery
      ticketType = settings.sambaposTicketType || 'Paket Servis';
      department = settings.sambaposDepartment || 'Paket Servis';
      entityType = settings.sambaposEntityType || 'Müşteriler';
      paketState = settings.sambaposDeliveryState || 'Bekliyor';
    }

    const posUser    = settings.sambaposPosUser          || 'Administrator';
    const terminal   = settings.sambaposPosTerminal      || 'Sunucu';

    // ── 1. Müşteri / Masa Entity ───────────────────────────────────────────
    const customerFullName = `${order.userName || order.userId}-${order.userPhone || ''}`;
    const entityName = isTable ? (order.tableNo || 'Masa') : customerFullName;
    const customerAddress  = order.deliveryAddress || '';
    const customerName     = order.userName  || 'Misafir';
    const customerPhone    = order.userPhone || '';

    if (!isTable) {
      const entityCheck = await gql(settings,
        `{ isEntityExists(type:${JSON.stringify(entityType)}, name:${JSON.stringify(customerFullName)}) }`
      );

      if (!entityCheck?.isEntityExists) {
        await gql(settings,
          `mutation { addEntity(entity:{ entityType:${JSON.stringify(entityType)}, name:${JSON.stringify(customerFullName)}, customData:[{name:"Müşteri Adı", value:${JSON.stringify(customerName)}},{name:"Telefon", value:${JSON.stringify(customerPhone)}},{name:"Adres", value:${JSON.stringify(customerAddress)}}] }){ name } }`
        );
      }
    }

    // ── 2. Order Satırları ────────────────────────────────────────────────
    const ordersGql = (order.items || []).map((item: any) => {
      const regularTags = (item.selectedTags || []).filter((t: any) => t.groupName !== 'Note');
      const tagsStr = regularTags
        .map((t: any) => `{tagName:${JSON.stringify(t.groupName)},tag:${JSON.stringify(t.tagName)},price:${Number(t.price)||0},quantity:${Number(t.quantity)||1}}`)
        .join(',');

      const price   = Number(item.price)    || 0;
      const qty     = Number(item.quantity) || 1;
      // Porsiyon: Firebase'de portionName yoksa boş string dene — SambaPOS ilk porsiyonu seçer
      const portion = item.portionName || item.portion || '';

      // Ürün adındaki " (Normal)" gibi porsiyon uzantısını temizle
      const cleanName = item.name.split(' (')[0].trim();

      return `{ name:${JSON.stringify(cleanName)}, quantity:${qty}, price:${price}${portion ? `, portion:${JSON.stringify(portion)}` : ''}${tagsStr ? `, tags:[${tagsStr}]` : ''} }`;
    }).join(',');

    // ── 3. addTicket Mutation ───────────────────────────────────────────
    const statesGql = [
      `{stateName:"Durum",state:"Ödenmedi"}`,
      `{stateName:"Kaynak",state:"Online"}`
    ];
    if (paketState) {
      statesGql.push(`{stateName:"Paket",state:${JSON.stringify(paketState)}}`);
    }

    mutation = `mutation { addTicket(ticket:{ type:${JSON.stringify(ticketType)}, department:${JSON.stringify(department)}, user:${JSON.stringify(posUser)}, terminal:${JSON.stringify(terminal)}, entities:[{entityType:${JSON.stringify(entityType)}, name:${JSON.stringify(entityName)}}], states:[${statesGql.join(',')}], tags:[{tagName:"Adres", tag:${JSON.stringify(customerAddress)}},{tagName:"Ödeme Türü", tag:${JSON.stringify(order.paymentType||'Nakit')}},{tagName:"Servis Tipi", tag:${JSON.stringify(order.orderType||'delivery')}}], orders:[${ordersGql}] }){ id } }`;

    console.log('[SambaPOS] Mutation:', mutation);
    const result = await gql(settings, mutation);

    if (!result?.addTicket?.id)
      throw new Error('SambaPOS bilet oluşturulamadı – boş yanıt döndü.');

    const ticketId: number = result.addTicket.id;



    // ── 3.5 Table Entity State Güncellemesi ────────────────────────────
    if (isTable) {
      try {
        const updateTableStateMutation = `mutation { updateEntityState(entityTypeName: ${JSON.stringify(entityType)}, entityName: ${JSON.stringify(entityName)}, stateName: "Status", state: "Masada") { id } }`;
        console.log('[SambaPOS] Updating Table Entity State:', updateTableStateMutation);
        await gql(settings, updateTableStateMutation);
      } catch (tableStateErr: any) {
        console.warn('[SambaPOS] Table entity state update failed (non-critical):', tableStateErr.message);
      }
    }

    // ── 4. Mutfağa Yazdır + Refresh ────────────────────────────────────
    try {
      const sfx = await getLatestOrderNumber(settings, ticketId);
      await printAndChangeOrderState(settings, ticketId, sfx);
      await sendRefreshMessage(settings);
    } catch (printErr: any) {
      console.warn('[SambaPOS] Print/refresh (non-critical):', printErr.message);
    }

    return NextResponse.json({ success: true, ticketId });

  } catch (err: any) {
    console.error('[SambaPOS] Error:', err.message);
    return NextResponse.json(
      { success: false, error: err.message, debug_mutation: mutation },
      { status: 500 }
    );
  }
}
