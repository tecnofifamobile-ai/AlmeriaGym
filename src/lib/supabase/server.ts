import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { assertSupabasePublicConfig, publicConfig } from "@/config/unifiedConfig";

export async function createClient() {
  assertSupabasePublicConfig();

  const cookieStore = await cookies();


  return createServerClient(
    publicConfig.supabase.supabaseUrl!,
    publicConfig.supabase.supabaseAnonKey!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Server Components cannot write cookies; proxy refreshes them.
          }
        },
      },
    },
  );
}
