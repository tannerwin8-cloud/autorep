import { NextResponse } from 'next/server';
import { adminDb, adminMessaging } from '@/lib/firebaseAdmin';

export const dynamic = 'force-dynamic';

/**
 * API route to handle Supabase Database Webhooks and sync data to Firestore.
 * This route should be protected by a secret token in the headers.
 */
export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization');
    const webhookSecret = process.env.SUPABASE_WEBHOOK_SECRET;

    // Basic security check
    if (webhookSecret && authHeader !== `Bearer ${webhookSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await request.json();
    console.log('Received Supabase Webhook Payload:', payload);

    /**
     * Payload structure from Supabase Webhook:
     * {
     *   "type": "INSERT" | "UPDATE" | "DELETE",
     *   "table": "machines",
     *   "schema": "public",
     *   "record": { ... }, // New record
     *   "old_record": { ... } // Old record (for UPDATE/DELETE)
     * }
     */

    const { type, table, record, old_record } = payload;

    if (!adminDb) {
      console.error('Firebase Admin not initialized');
      return NextResponse.json({ error: 'Firebase Admin not initialized' }, { status: 500 });
    }

    const collectionRef = adminDb.collection(table);

    switch (type) {
      case 'INSERT':
      case 'UPDATE':
        // Use ID from Supabase as Document ID in Firestore for consistency
        const docId = record.id.toString();
        await collectionRef.doc(docId).set({
          ...record,
          _synced_at: new Date().toISOString(),
          _source: 'supabase'
        }, { merge: true });

        if (type === 'INSERT' && table === 'notifications' && adminMessaging) {
          const title = record?.title || 'Thông báo';
          const body = record?.message || '';
          const notifType = record?.type || 'info';
          const projectName = record?.project_name || '';

          await adminMessaging.send({
            topic: 'global_notifications',
            notification: {
              title,
              body
            },
            data: {
              type: String(notifType),
              project_name: String(projectName)
            }
          });
        }
        break;

      case 'DELETE':
        const deleteId = old_record.id.toString();
        await collectionRef.doc(deleteId).delete();
        break;

      default:
        console.warn(`Unsupported webhook type: ${type}`);
    }

    return NextResponse.json({ success: true, message: `Synced ${table} ${type}` });
  } catch (error: any) {
    console.error('Sync Error:', error);
    return NextResponse.json({ error: 'Internal Server Error', message: error.message }, { status: 500 });
  }
}
