"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { publicConfig } from "@/config/unifiedConfig";
import { createClient } from "@/lib/supabase/server";
import { loginSchema } from "@/validators/auth.schema";

export type LoginState = {
  error?: string;
};

export async function loginAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa las credenciales.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    Sentry.captureException(error);
    return {
      error: "No se ha podido iniciar sesión. Revisa el email y la contraseña.",
    };
  }

  revalidatePath("/", "layout");
  redirect(publicConfig.app.defaultRedirectPath);
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    Sentry.captureException(error);
    throw error;
  }

  redirect(publicConfig.app.loginPath);
}
