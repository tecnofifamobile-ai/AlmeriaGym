import { redirect } from "next/navigation";

import "@/components/auth/sign-in-6.css";
import { publicConfig } from "@/config/unifiedConfig";
import { LoginForm } from "@/components/auth/LoginForm";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect(publicConfig.app.defaultRedirectPath);
  }

  return (
    <main className="sign-in-6-theme flex min-h-svh w-full items-center justify-center p-6">
      <div className="w-full max-w-3xl">
        <LoginForm />
      </div>
    </main>
  );
}
