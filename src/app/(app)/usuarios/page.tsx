import {UsuarioRepository} from '@/repositories/UsuarioRepository';
import {exigirPermiso} from '@/lib/autorizacion/server';
import {GestionUsuariosPanel} from '@/components/usuarios/GestionUsuariosPanel';
export const metadata={title:'Gestión de usuarios | AcroStella'};
export default async function UsuariosPage() {
  const actor=await exigirPermiso('usuarios.ver');
  const datos=await UsuarioRepository.listar();
  return <GestionUsuariosPanel actor={actor} datos={datos}/>;
}
