import { PanelFestivos } from "@/components/configuracion/PanelFestivos";
import { FestivoRepository } from "@/repositories/FestivoRepository";
import { logoutAction } from "@/app/login/actions";
import { AppIcon } from "@/components/ui/AppIcon";
import { PageHeader } from "@/components/ui/PageHeader";
import {Puede} from '@/components/auth/PermisosProvider';

export const metadata = {
  title: "Configuración | Planificador ACRO",
};

export default async function ConfiguracionPage() {
  const festivos = await FestivoRepository.listar();
  return (
    <div className="app-form-width space-y-6 animate-panel-in">
      <PageHeader eyebrow="Preferencias" title="Configuración" icon="settings" description="Cuenta y sesión de AcroStella." />
      <Puede permiso="configuracion.festivos"><PanelFestivos festivos={festivos} /></Puede>
      <div className="surface-card p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-[#071a33]"><AppIcon name="user" className="h-5 w-5" /></span>
          <div><p className="text-xs font-medium text-slate-500">Sesión actual</p><h2 className="card-title">Cuenta</h2></div>
        </div>
        <p className="mb-6 text-sm text-slate-500">
          Puedes cerrar tu sesión en este dispositivo.
        </p>

        <form action={logoutAction}>
          <button
            type="submit"
            className="danger-action w-full sm:w-auto"
          >
            <AppIcon name="logout" className="h-4 w-4" /> Cerrar sesión
          </button>
        </form>
      </div>
    </div>
  );
}
