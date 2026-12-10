import { readFile, writeFile } from "node:fs/promises";
import {
  expedienteEjemplo,
  fechaEjemplo,
} from "../tests/fixtures/ficha-alumno";
import { seleccionarFichaPdf } from "../src/lib/pdf/ficha-alumno";
import { generarPdfExpediente } from "../src/lib/pdf/expediente";

async function main() {
  const [regular, negrita, escudo] = await Promise.all([
    readFile("docs/plantillas/expediente/fuentes/NotoSans-Regular.ttf"),
    readFile("docs/plantillas/expediente/fuentes/NotoSans-Bold.ttf"),
    readFile("public/logo-cd-stella-maris.png"),
  ]);
  const bytes = await generarPdfExpediente(
    seleccionarFichaPdf(expedienteEjemplo, fechaEjemplo, true),
    { regular, negrita, escudo, ejemplo: true },
  );
  await writeFile("docs/plantillas/expediente/ejemplo-expediente.pdf", bytes);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
