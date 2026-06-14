import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const { text, targetLangs = ['en', 'de', 'ru', 'ar'] } = await req.json();
    if (!text) {
      return NextResponse.json({ success: false, error: 'Text is required' }, { status: 400 });
    }

    const translations: Record<string, string> = {};

    const promises = targetLangs.map(async (lang: string) => {
      try {
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=tr|${lang}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (data && data.responseData && data.responseData.translatedText) {
            translations[lang] = data.responseData.translatedText;
          }
        }
      } catch (err) {
        console.warn(`Translation error for ${lang}:`, err);
      }
    });

    await Promise.all(promises);

    return NextResponse.json({ success: true, translations });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
