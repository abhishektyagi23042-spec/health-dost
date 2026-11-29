import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const SUPABASE_BUCKET = import.meta.env.VITE_SUPABASE_BUCKET || 'healthdost-pdfs'

export const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null

function ensureSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.')
  }
  return supabase
}

/**
 * Upload a Blob/File to Supabase Storage at the given path.
 */
export async function uploadStorageFile(path, fileBody, contentType) {
  const client = ensureSupabase()
  const { error } = await client.storage.from(SUPABASE_BUCKET).upload(path, fileBody, {
    contentType,
    upsert: true,
  })
  if (error) throw error
  return path
}

/**
 * Get a temporary signed URL (works for both private and public buckets)
 * with fallback to public URL if signing fails.
 */
export async function getStorageFileUrl(path, expiresInSeconds = 3600) {
  const client = ensureSupabase()
  const { data, error } = await client.storage
    .from(SUPABASE_BUCKET)
    .createSignedUrl(path, expiresInSeconds)
  if (!error && data?.signedUrl) {
    return data.signedUrl
  }
  const { data: pubData } = client.storage.from(SUPABASE_BUCKET).getPublicUrl(path)
  if (pubData?.publicUrl) {
    return pubData.publicUrl
  }
  throw error || new Error('Failed to resolve storage file URL')
}

/**
 * Delete a file from Supabase Storage at the given path.
 */
export async function deleteStorageFile(path) {
  const client = ensureSupabase()
  const { error } = await client.storage.from(SUPABASE_BUCKET).remove([path])
  if (error) throw error
}
