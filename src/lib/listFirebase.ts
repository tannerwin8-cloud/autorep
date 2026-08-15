
import { adminStorage } from './firebaseAdmin';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

async function listFirebase() {
  try {
    const bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
    console.log('Target Bucket:', bucketName);
    const [files] = await adminStorage!.bucket(bucketName).getFiles({ prefix: 'signatures/' });
    console.log('Firebase signatures count:', files.length);
    console.log('Sample:', files.slice(0, 5).map(f => f.name));
  } catch (e: any) {
    console.error('Firebase error:', e.message);
  }
}

listFirebase();
