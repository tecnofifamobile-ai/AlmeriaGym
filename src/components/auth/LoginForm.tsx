"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "@/app/login/actions";
import { SignIn6 } from "@/components/ui/sign-in-6";

const initialState: LoginState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  return <SignIn6 action={formAction} pending={pending} error={state.error} />;
}
