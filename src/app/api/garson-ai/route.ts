import { NextResponse } from 'next/server';

interface MenuItem {
  id?: string;
  name: string;
  description: string;
  price: number;
  tags?: string[];
  categoryId: string;
}

export async function POST(req: Request) {
  try {
    const { messages, menuItems, allergens, dietPreference } = await req.json();

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ success: false, error: 'Messages are required' }, { status: 400 });
    }

    const latestMessage = messages[messages.length - 1].content;
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (apiKey) {
      // Direct Gemini API Integration
      try {
        const systemPrompt = `Sen Lezzet Kapısı restoranının akıllı yapay zeka garsonusun (Garson AI).
Müşterilerimizin menüdeki yemeklerle ilgili sorularını cevaplar, onlara diyet veya alerjen tercihlerine en uygun yemekleri önerirsin.
Nazik, sıcak, profesyonel ve gurme bir üslup kullan.
Sadece sana verilen menüdeki yemekleri önerebilirsin. Menü dışından yemek veya malzeme uydurma.
Müşteri alerjik bir yiyecek barındıran bir yemek sorarsa, veya profildeki alerjenlerle çelişiyorsa mutlaka uyar.

Menüdeki Yemekler:
${JSON.stringify(menuItems.map((item: MenuItem) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          price: item.price,
          tags: item.tags || [],
          categoryId: item.categoryId
        })))}

Müşterinin Alerjenleri: ${allergens && allergens.length > 0 ? allergens.join(', ') : 'Belirtilmemiş'}
Müşterinin Diyet Tercihi: ${dietPreference || 'Filtre Yok'}

ÖNEMLİ KURAL:
Yemeklerden bahsettiğinde isimlerini tam olarak KÖŞELİ PARANTEZ içinde yaz (örneğin: [Adana Kebap] veya [Humus]). Yemek isminin parantez içindeki yazımı menüdeki ismiyle birebir aynı olmalıdır. Bu sayede arayüzümüz tıklandığında detayları açacaktır.`;

        // Format history for Gemini generateContent v1beta API
        const contents = messages.map((m: any) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }]
        }));

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              contents,
              systemInstruction: {
                parts: [{ text: systemPrompt }]
              }
            })
          }
        );

        if (response.ok) {
          const result = await response.json();
          const reply = result.candidates?.[0]?.content?.parts?.[0]?.text;
          if (reply) {
            return NextResponse.json({ success: true, reply });
          }
        }
        console.warn('Gemini API returned error status:', response.status);
      } catch (geminiErr) {
        console.error('Gemini API fetch error, falling back to heuristics:', geminiErr);
      }
    }

    // Heuristic Fallback Engine
    const query = latestMessage.toLowerCase();
    let reply = '';

    // Check user dietary restrictions/allergens first
    const hasAllergenWarning = allergens && allergens.length > 0 && 
      allergens.some((alg: string) => query.includes(alg.toLowerCase()));

    // Filter dishes based on query
    let recommended: MenuItem[] = [];

    const containsKeyword = (keywords: string[]) => 
      keywords.some(kw => query.includes(kw));

    if (containsKeyword(['acı', 'kebap', 'adana', 'etli', 'kırmızı et'])) {
      recommended = menuItems.filter((i: MenuItem) => 
        (i.tags?.includes('acılı') || i.name.toLowerCase().includes('kebap') || i.categoryId === 'cat2')
      );
    } else if (containsKeyword(['vejetaryen', 'sebze', 'salata', 'humus'])) {
      recommended = menuItems.filter((i: MenuItem) => 
        (i.tags?.includes('vejetaryen') || i.categoryId === 'cat1' || i.name.toLowerCase().includes('salata'))
      );
    } else if (containsKeyword(['vegan'])) {
      recommended = menuItems.filter((i: MenuItem) => i.tags?.includes('vegan'));
    } else if (containsKeyword(['glüten', 'çölyak', 'unsuz'])) {
      recommended = menuItems.filter((i: MenuItem) => i.tags?.includes('glütensiz'));
    } else if (containsKeyword(['tatlı', 'şeker', 'künefe', 'sütlaç'])) {
      recommended = menuItems.filter((i: MenuItem) => i.categoryId === 'cat5');
    } else if (containsKeyword(['içecek', 'ayran', 'limonata', 'kahve', 'su'])) {
      recommended = menuItems.filter((i: MenuItem) => i.categoryId === 'cat4');
    } else if (containsKeyword(['pizza', 'pizzalar'])) {
      recommended = menuItems.filter((i: MenuItem) => i.categoryId === 'cat3');
    } else if (containsKeyword(['en pahalı', 'lüks', 'pahalı'])) {
      recommended = [...menuItems].sort((a, b) => b.price - a.price).slice(0, 3);
    } else if (containsKeyword(['en ucuz', 'ekonomik', 'uygun'])) {
      recommended = [...menuItems].sort((a, b) => a.price - b.price).slice(0, 3);
    } else {
      // Default recommended
      recommended = menuItems.filter((i: MenuItem) => i.tags?.includes('önerilen')).slice(0, 3);
    }

    // Compose Turkish response
    if (query.includes('merhaba') || query.includes('selam')) {
      reply = `Merhaba! Ben Lezzet Kapısı'nın akıllı garsonuyum. Alerjilerinizi veya diyet tercihlerinizi göz önünde bulundurarak menümüzden size özel öneriler sunabilirim. Nasıl yardımcı olabilirim? Örneğin "acı ne önerebilirsin?" veya "vejetaryen tatlılar" diye sorabilirsiniz.`;
    } else if (hasAllergenWarning) {
      reply = `Dikkat! Belirttiğiniz alerjenleri (${allergens.join(', ')}) içeren bazı ürünleri inceliyorsunuz. Sağlığınız bizim için çok önemlidir. Alerjinizin tetiklenmemesi için size glütensiz ve temiz içerikli [Humus] veya taze bir [Çoban Salatası] önerebilirim.`;
    } else if (recommended.length > 0) {
      const dishList = recommended.map(i => `[${i.name}] (₺${i.price})`).join(', ');
      reply = `İsteklerinize en uygun menü seçeneklerimizi sizin için listeledim: ${dishList}. Bu lezzetlerden birine tıklayarak detaylı malzemelerini inceleyebilir ve siparişinizi oluşturabilirsiniz. Başka bir şey denemek ister misiniz?`;
    } else {
      reply = `Aradığınız kriterlere tam uyan bir yemek bulamadım. Ancak restoranımızın çok satan sevilen lezzetlerinden [Adana Kebap] veya çıtır [Karışık Pizza] seçeneğimizi denemenizi tavsiye ederim!`;
    }

    return NextResponse.json({ success: true, reply });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
