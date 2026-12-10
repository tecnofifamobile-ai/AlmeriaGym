import { redirect } from "next/navigation";
import { RestaurarScrollExpediente } from "@/components/gimnastas/EnlaceFichaAlumno";

import { AppHeader } from "@/components/layout/AppHeader";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { publicConfig } from "@/config/unifiedConfig";
import { createClient } from "@/lib/supabase/server";
import {obtenerAcceso} from '@/lib/autorizacion/server';
import {PermisosProvider} from '@/components/auth/PermisosProvider';
import {logoutAction} from '@/app/login/actions';

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(publicConfig.app.loginPath);
  }
  const acceso=await obtenerAcceso();
  if(!acceso?.activo) return <main className="mx-auto max-w-lg p-6"><h1 className="text-2xl font-bold">Acceso no disponible</h1><p className="my-4 text-slate-600">Tu cuenta todavía no tiene acceso activo al club. Contacta con un administrador superior.</p><form action={logoutAction}><button className="secondary-action" type="submit">Cerrar sesión</button></form></main>;

  return (
    <PermisosProvider acceso={acceso}><div className="app-shell flex flex-col text-slate-950">
      <a href="#contenido-principal" className="skip-link">Ir al contenido</a>
      <AppHeader />

      <div className="min-w-0 flex-1 md:pl-20 lg:pl-60">
        <main id="contenido-principal" className="app-content mx-auto w-full max-w-[1440px] px-4 pt-6 sm:px-6 md:px-8 md:pt-8 xl:px-10">
          {children}
        </main>
      </div>

      <MobileBottomNav />
      <RestaurarScrollExpediente />
    </div></PermisosProvider>
  );
}
