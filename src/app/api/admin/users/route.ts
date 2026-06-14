import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    // 1. Verify admin using Firestore REST API
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const idToken = authHeader.split('Bearer ')[1];
    
    // Decode caller UID from token payload (JWT is header.payload.signature)
    const payloadBase64 = idToken.split('.')[1];
    if (!payloadBase64) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 400 });
    }
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64').toString('utf-8'));
    const callerUid = payload.sub;

    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const callerUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${callerUid}`;
    const callerRes = await fetch(callerUrl, {
      headers: { 'Authorization': `Bearer ${idToken}` }
    });

    if (!callerRes.ok) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const callerData = await callerRes.json();
    const callerRole = callerData.fields?.role?.stringValue;
    if (callerRole !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // 2. Parse request body
    const body = await req.json();
    const { email, password, name, phone, role } = body;

    if (!email || !password || !name) {
      return NextResponse.json({ error: 'E-posta, şifre ve ad soyad alanları zorunludur' }, { status: 400 });
    }

    // 3. Create user in Auth using Firebase Auth REST API
    const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
    const signUpUrl = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`;
    const signUpRes = await fetch(signUpUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        returnSecureToken: true
      })
    });

    const signUpData = await signUpRes.json();
    if (!signUpRes.ok) {
      return NextResponse.json({ error: signUpData.error?.message || 'Kullanıcı oluşturulamadı' }, { status: 400 });
    }

    const createdUid = signUpData.localId;
    const createdIdToken = signUpData.idToken;

    // Set display name in Auth
    const updateUrl = `https://identitytoolkit.googleapis.com/v1/accounts:update?key=${apiKey}`;
    await fetch(updateUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idToken: createdIdToken,
        displayName: name,
        returnSecureToken: false
      })
    });

    // 4. Create user profile in Firestore REST API as the new user (so write rules allow it)
    const profileUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${createdUid}`;
    
    // Firestore REST API requires document fields structure
    const firestoreBody = {
      fields: {
        name: { stringValue: name },
        email: { stringValue: email },
        phone: { stringValue: phone || '' },
        role: { stringValue: role || 'user' },
        createdAt: { 
          timestampValue: new Date().toISOString() 
        },
        addresses: {
          arrayValue: { values: [] }
        },
        loyaltyPoints: { integerValue: '0' }
      }
    };

    const firestoreRes = await fetch(profileUrl, {
      method: 'PATCH', // PATCH creates if it doesn't exist when we specify document ID
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${createdIdToken}`
      },
      body: JSON.stringify(firestoreBody)
    });

    if (!firestoreRes.ok) {
      const fsErr = await firestoreRes.json();
      console.error('[API Create Profile Error]:', fsErr);
      return NextResponse.json({ error: fsErr.error?.message || 'Kullanıcı profili oluşturulamadı' }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      user: { 
        id: createdUid, 
        name, 
        email, 
        phone, 
        role: role || 'user' 
      } 
    });
  } catch (err: any) {
    console.error('[API Admin Create User]:', err);
    return NextResponse.json({ error: err.message || 'Bir hata oluştu' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    // 1. Verify admin
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const idToken = authHeader.split('Bearer ')[1];
    
    const payloadBase64 = idToken.split('.')[1];
    if (!payloadBase64) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 400 });
    }
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64').toString('utf-8'));
    const callerUid = payload.sub;

    const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const callerUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${callerUid}`;
    const callerRes = await fetch(callerUrl, {
      headers: { 'Authorization': `Bearer ${idToken}` }
    });

    if (!callerRes.ok) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const callerData = await callerRes.json();
    const callerRole = callerData.fields?.role?.stringValue;
    if (callerRole !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // 2. Query parameters
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('id');
    if (!userId) {
      return NextResponse.json({ error: 'Kullanıcı ID bulunamadı' }, { status: 400 });
    }

    if (userId === callerUid) {
      return NextResponse.json({ error: 'Kendi hesabınızı silemezsiniz!' }, { status: 400 });
    }

    // 3. Delete from Firestore REST API as the admin
    const profileUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${userId}`;
    const deleteRes = await fetch(profileUrl, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${idToken}` }
    });

    if (!deleteRes.ok) {
      const delErr = await deleteRes.json();
      return NextResponse.json({ error: delErr.error?.message || 'Profil silinemedi' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('[API Admin Delete User]:', err);
    return NextResponse.json({ error: err.message || 'Bir hata oluştu' }, { status: 500 });
  }
}
