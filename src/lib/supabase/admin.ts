import 'server-only';
import { createClient } from "@supabase/supabase-js";

import { assertSupabasePublicConfig, serverConfig } from "@/config/unifiedConfig";

export function createServiceClient() {
  assertSupabasePublicConfig();
  const key = serverConfig.supabase.serviceRoleKey;
  if (!key) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY no configurada.");
  }
  return createClient(serverConfig.supabase.supabaseUrl!, key, {auth:{persistSession:false,autoRefreshToken:false}});
}
