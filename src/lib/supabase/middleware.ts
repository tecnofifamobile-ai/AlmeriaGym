import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { assertSupabasePublicConfig, publicConfig } from "@/config/unifiedConfig";
import {permisoRuta,puede,type AccesoUsuario} from '@/lib/autorizacion/permisos';

const protectedRoutes = ["/dashboard", "/gimnastas", "/grupos", "/conjuntos", "/planificacion", "/competiciones", "/modificaciones", "/asistencia", "/configuracion", "/usuarios", "/sin-acceso"];

function isProtectedRoute(pathname: string): boolean {
  return protectedRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

export async function updateSession(request: NextRequest) {
  assertSupabasePublicConfig();

  let response = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    publicConfig.supabase.supabaseUrl!,
    publicConfig.supabase.supabaseAnonKey!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          response = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (!user && isProtectedRoute(pathname)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = publicConfig.app.loginPath;
    redirectUrl.searchParams.set("redirectedFrom", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  if (user && pathname === publicConfig.app.loginPath) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = publicConfig.app.defaultRedirectPath;
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }
  if(user && isProtectedRoute(pathname) && pathname!=='/sin-acceso') {
    const {data,error}=await supabase.rpc('mi_acceso');
    const acceso=data as AccesoUsuario | null;
    const permiso=permisoRuta(pathname);
    if(error || !acceso?.activo || permiso && !puede(acceso,permiso)) {
      const url=request.nextUrl.clone();url.pathname='/sin-acceso';url.search='';
      const denied=NextResponse.redirect(url);
      response.cookies.getAll().forEach(cookie=>denied.cookies.set(cookie));
      return denied;
    }
  }

  return response;
}
