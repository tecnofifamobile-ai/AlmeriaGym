import assert from "node:assert/strict";
import test from "node:test";
import {
  fechaMadridExportacion,
  ultimoJuevesDelMes,
  periodoMaximoExportacion,
  mesesDelGrupo,
} from "../src/lib/grupos/periodosExportacion";

test("el siguiente mes se ofrece desde el último jueves, incluidos cambio de año y febrero bisiesto", () => {
  for (const [year, mes, dia, yearSiguiente, mesSiguiente] of [
    [2026, 10, 29, 2026, 11],
    [2026, 11, 26, 2026, 12],
    [2026, 12, 31, 2027, 1],
    [2024, 2, 29, 2024, 3],
    [2027, 2, 25, 2027, 3],
  ]) {
    const prefijo = `${year}-${String(mes).padStart(2, "0")}-`;
    assert.equal(ultimoJuevesDelMes(year, mes), `${prefijo}${dia}`);
    assert.deepEqual(periodoMaximoExportacion(`${prefijo}${dia - 1}`), {
      year,
      mes,
    });
    assert.deepEqual(periodoMaximoExportacion(`${prefijo}${dia}`), {
      year: yearSiguiente,
      mes: mesSiguiente,
    });
  }
});

test("el desbloqueo sigue la medianoche de Madrid, también en horario de verano", () => {
  const antes = fechaMadridExportacion(new Date("2026-10-28T22:59:59Z"));
  const jueves = fechaMadridExportacion(new Date("2026-10-28T23:00:00Z"));
  assert.equal(antes, "2026-10-28");
  assert.equal(jueves, "2026-10-29");
  assert.equal(periodoMaximoExportacion(antes).mes, 10);
  assert.equal(periodoMaximoExportacion(jueves).mes, 11);
  const verano = fechaMadridExportacion(new Date("2026-04-29T22:00:00Z"));
  assert.equal(verano, "2026-04-30");
  assert.equal(periodoMaximoExportacion(verano).mes, 5);
});

test("Cobros y Asistencias conservan los periodos anteriores, las quincenas y el límite del grupo", () => {
  const grupo = {
    nombre: "Grupo de Escuela",
    fecha_inicio: "2026-09-16",
    fecha_fin: "2027-06-30",
  };
  assert.deepEqual(
    mesesDelGrupo(grupo, "2026-10-28").map((p) => p.mes),
    [9, 10],
  );
  const jueves = mesesDelGrupo(grupo, "2026-10-29");
  assert.deepEqual(
    jueves.map((p) => p.mes),
    [9, 10, 11],
  );
  assert.equal(jueves.at(-1)?.etiqueta, "Noviembre 2026");
  assert.equal(jueves[0].etiqueta, "Segunda quincena · Septiembre 2026");
  assert.equal(
    mesesDelGrupo(grupo, "2026-11-26").at(-1)?.etiqueta,
    "Diciembre 2026",
  );
  assert.equal(
    mesesDelGrupo(grupo, "2026-12-31").at(-1)?.etiqueta,
    "Enero 2027",
  );
  assert.equal(
    mesesDelGrupo(grupo, "2027-06-24").at(-1)?.etiqueta,
    "Junio 2027",
  );
  const previo = {
    nombre: "Grupo de Pretemporada",
    fecha_inicio: "2026-09-01",
    fecha_fin: "2026-09-15",
  };
  assert.equal(mesesDelGrupo(previo, "2026-10-29").length, 1);
  assert.equal(
    mesesDelGrupo(previo, "2026-10-29")[0].etiqueta,
    "Primera quincena · Septiembre 2026",
  );
});
