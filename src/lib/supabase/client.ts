"use client";

import { createBrowserClient } from "@supabase/ssr";

import { assertSupabasePublicConfig, publicConfig } from "@/config/unifiedConfig";

export function createClient() {
  assertSupabasePublicConfig();

  return createBrowserClient(
    publicConfig.supabase.supabaseUrl!,
    publicConfig.supabase.supabaseAnonKey!,
  );
}
