import { supabase } from './supabaseClient';

/**
 * Utility for uploading files to Supabase Storage
 */
export async function uploadToSupabase(file: Blob, path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('repairs')
    .upload(path, file, {
      contentType: file.type || 'image/webp',
      upsert: true
    });

  if (error) {
    throw error;
  }

  const { data: { publicUrl } } = supabase.storage
    .from('repairs')
    .getPublicUrl(path);

  return publicUrl;
}

/**
 * Utility for deleting files from Supabase Storage
 */
export async function deleteFromSupabase(path: string): Promise<void> {
  const { error } = await supabase.storage
    .from('repairs')
    .remove([path]);

  if (error) {
    throw error;
  }
}
