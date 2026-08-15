import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import * as admin from 'firebase-admin';

export const dynamic = 'force-dynamic';

function getFirebaseAdmin() {
  if (!admin.apps.length) {
    try {
      const serviceAccount = JSON.parse(
        process.env.FIREBASE_SERVICE_ACCOUNT_KEY || '{}'
      );

      if (Object.keys(serviceAccount).length > 0) {
        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
          storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
        });
      }
    } catch (error) {
      console.error('Firebase Admin init error:', error);
    }
  }

  if (!admin.apps.length) {
    return null;
  }

  return {
    auth: admin.auth(),
    db: admin.firestore()
  };
}

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Missing Supabase environment variables');
  }
  return createClient(url, key);
}

export async function GET() {
  try {
    const supabase = getSupabaseClient();
    const { count, error } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true });

    if (error) throw error;

    return NextResponse.json({
      totalSupabaseUsers: count,
      message: 'POST với body { "password": "your_password" } để migrate'
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { password } = await req.json();

    if (!password) {
      return NextResponse.json({ error: 'Password required' }, { status: 400 });
    }

    const firebaseAdmin = getFirebaseAdmin();
    if (!firebaseAdmin) {
      return NextResponse.json({ error: 'Firebase Admin not initialized' }, { status: 500 });
    }

    const { auth: adminAuth, db: adminDb } = firebaseAdmin;
    const supabase = getSupabaseClient();
    const { data: users, error } = await supabase.from('users').select('*');

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const results = {
      total: users?.length || 0,
      migrated: 0,
      skipped: 0,
      errors: [] as string[]
    };

    for (const user of users || []) {
      try {
        const email = user.username.includes('@')
          ? user.username
          : `${user.username}@vincons.com`;

        try {
          await adminAuth.getUserByEmail(email);
          results.skipped++;
          console.log(`⏭️ ${email} - đã tồn tại`);
          continue;
        } catch (e: any) {
          if (e.code !== 'auth/user-not-found') throw e;
        }

        const userRecord = await adminAuth.createUser({
          email: email,
          password: password,
          displayName: user.name || user.username
        });

        await adminDb.collection('users').doc(userRecord.uid).set({
          ...user,
          email: email,
          firebaseUid: userRecord.uid,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        results.migrated++;
        console.log(`✅ ${email} - đã migrate`);

      } catch (err: any) {
        results.errors.push(`${user.username}: ${err.message}`);
        console.log(`❌ ${user.username}: ${err.message}`);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Đã migrate ${results.migrated}/${results.total} users`,
      results
    });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
