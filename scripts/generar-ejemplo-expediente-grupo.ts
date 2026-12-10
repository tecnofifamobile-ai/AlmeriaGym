import { readFile, writeFile } from "node:fs/promises";
import {
  gruposEjemplo,
  matriculasEjemplo,
  emisionGrupoEjemplo,
} from "../tests/fixtures/expediente-grupo";
import { componerExpedienteGrupo } from "../src/lib/grupos/expedienteGrupo";
import { generarPdfGrupo } from "../src/lib/pdf/expediente-grupo";
async function main() {
  const [regular, negrita, escudo] = await Promise.all([
    readFile("docs/plantillas/expediente/fuentes/NotoSans-Regular.ttf"),
    readFile("docs/plantillas/expediente/fuentes/NotoSans-Bold.ttf"),
    readFile("public/logo-cd-stella-maris.png"),
  ]);
  const datos = componerExpedienteGrupo(
    gruposEjemplo,
    matriculasEjemplo,
    "escuela",
    emisionGrupoEjemplo,
    { contactos: false, conservadas: false },
  )!;
  await writeFile(
    "docs/plantillas/expediente/ejemplo-expediente-grupo.pdf",
    await generarPdfGrupo(datos, { regular, negrita, escudo, ejemplo: true }),
  );
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
