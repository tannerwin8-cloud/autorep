import { createClient } from '@/utils/supabase/client'

// Bridget to the new SSR-friendly client
// This ensures that existing components using 'import { supabase } from "@/lib/supabaseClient"'
// will now use the client that correctly handles Supabase Auth sessions.
export const supabase = createClient()
