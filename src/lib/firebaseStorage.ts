import { uploadToSupabase, deleteFromSupabase } from './supabaseStorage';

/**
 * Legacy Firebase Storage helper redirected to use Supabase Storage
 */
export async function uploadToFirebase(file: Blob, path: string): Promise<string> {
  console.log("Redirecting uploadToFirebase call to Supabase Storage:", path);
  return uploadToSupabase(file, path);
}

/**
 * Legacy Firebase Storage helper redirected to use Supabase Storage
 */
export async function deleteFromFirebase(path: string): Promise<void> {
  console.log("Redirecting deleteFromFirebase call to Supabase Storage:", path);
  return deleteFromSupabase(path);
}
