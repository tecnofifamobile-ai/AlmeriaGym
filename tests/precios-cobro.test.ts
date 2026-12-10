import assert from "node:assert/strict";
import test from "node:test";
import { calcularPrecioCobro, clasificarGimnastaCobro } from "../src/lib/excel/precios-cobro";
import { prepararCobroPorHorarios } from "../src/lib/excel/cobro-horarios";
import { gruposEnFecha, type CambioHorarioGuardado } from "../src/lib/grupos/cambiosHorario";

const base = { minutosSemanales: 600, mes: 9, year: 2026, esGrupoPretemporada: false };

const horarioAnterior = { Lunes: { hora_inicio: "16:00", hora_fin: "18:00" }, Miércoles: { hora_inicio: "16:00", hora_fin: "18:00" } };
const horarioNuevo = { Lunes: { hora_inicio: "17:00", hora_fin: "18:00" }, Miércoles: { hora_inicio: "17:00", hora_fin: "18:00" } };
const cambioHorario: CambioHorarioGuardado = {
  id: "cambio", asignacion_id: "matricula", gimnasta_id: "sara", grupo_origen_id: "escuela", grupo_destino_id: "escuela",
  grupo_origen_nombre: "Escuela", grupo_destino_nombre: "Escuela", nombre: "Sara", apellidos: "Apellido de ejemplo",
  fecha_inicio: "2026-10-05", horario_anterior: horarioAnterior, horario_nuevo: horarioNuevo,
  estado: "pendiente", ultimo_error: null, created_at: "2026-10-05T10:00:00Z",
};
const gruposHorario = [{ id: "escuela", dias: ["Lunes", "Miércoles"], horarios: horarioAnterior,
  gimnastas: [{ id: "matricula", grupo_id: "escuela", gimnasta_id: "sara", horarios: horarioAnterior }] }];

test("el combinado cobra septiembre con las horas anteriores y octubre con las nuevas desde el día uno", () => {
  const resultado = prepararCobroPorHorarios(gruposHorario, [{ ...cambioHorario, fecha_inicio: "2026-10-01" }], new Set(["escuela"]), 9, 2026);
  const cuotasPorHorario = resultado.cuotasPorGimnasta.get("sara")!;
  assert.deepEqual(cuotasPorHorario, { septiembre: 27, octubre: 30, mes: 27 });
  assert.equal(calcularPrecioCobro({ ...base, cuotasPorHorario }), "57 €");
  assert.equal(calcularPrecioCobro({ ...base, cuotasPorHorario, comienzaOctubre: true }), "30 €");
  assert.equal(calcularPrecioCobro({ ...base, cuotasPorHorario, noAsisteOctubre: true }), "27 €");
  assert.deepEqual(resultado.horariosIniciales.get("sara")?.get(9)?.horarios, horarioAnterior);
  assert.deepEqual(resultado.horariosIniciales.get("sara")?.get(10)?.horarios, horarioNuevo);
});

test("los cambios del 1 al 10 cobran tarifa nueva y del 11 al final conservan la anterior", () => {
  for (const estado of ["pendiente", "aplicado"] as const) {
    for (const dia of [1, 2, 10, 11, 16, 31]) {
    const cambio = { ...cambioHorario, estado, fecha_inicio: `2026-10-${String(dia).padStart(2, "0")}` };
    const grupos = estado === "aplicado" ? gruposEnFecha(gruposHorario, [{ ...cambio, estado: "pendiente" }], "2026-10-31") : gruposHorario;
    const resultado = prepararCobroPorHorarios(grupos, [cambio], new Set(["escuela"]), 9, 2026);
    assert.equal(calcularPrecioCobro({ ...base, cuotasPorHorario: resultado.cuotasPorGimnasta.get("sara") }), dia <= 10 ? "57 €" : "81 €");
    const octubre = prepararCobroPorHorarios(grupos, [cambio], new Set(["escuela"]), 10, 2026);
    assert.equal(calcularPrecioCobro({ ...base, mes: 10, cuotasPorHorario: octubre.cuotasPorGimnasta.get("sara") }), dia <= 10 ? "30 €" : "54 €");
    }
  }
});

test("los traslados facturan la categoría vigente al día 10 sin duplicar las horas", () => {
  const traslado = { ...cambioHorario, grupo_destino_id: "club", grupo_destino_nombre: "Club", fecha_inicio: "2026-10-01" };
  const grupos = [...gruposHorario, { ...gruposHorario[0], id: "club", gimnastas: [] }];
  const origen = prepararCobroPorHorarios(grupos, [traslado], new Set(["escuela"]), 9, 2026);
  const destino = prepararCobroPorHorarios(grupos, [traslado], new Set(["club"]), 9, 2026);
  assert.equal(calcularPrecioCobro({ ...base, cuotasPorHorario: origen.cuotasPorGimnasta.get("sara") }), "27 €");
  assert.equal(calcularPrecioCobro({ ...base, cuotasPorHorario: destino.cuotasPorGimnasta.get("sara") }), "30 €");
  const categoria = prepararCobroPorHorarios(grupos, [traslado], new Set(["escuela", "club"]), 9, 2026);
  assert.equal(categoria.grupos.flatMap(g => g.gimnastas).length, 1);
  assert.equal(calcularPrecioCobro({ ...base, cuotasPorHorario: categoria.cuotasPorGimnasta.get("sara") }), "57 €");
});

test("los cambios cancelados y bloqueados no cambian tarifas y los meses históricos mantienen sus horas", () => {
  for (const estado of ["cancelado", "bloqueado"] as const) {
    const resultado = prepararCobroPorHorarios(gruposHorario, [{ ...cambioHorario, estado }], new Set(["escuela"]), 10, 2026);
    assert.equal(resultado.cuotasPorGimnasta.get("sara")?.mes, 54);
  }
  const futuro = { ...cambioHorario, fecha_inicio: "2026-11-01" };
  assert.equal(prepararCobroPorHorarios(gruposHorario, [futuro], new Set(["escuela"]), 10, 2026).cuotasPorGimnasta.get("sara")?.mes, 54);
  const actual = gruposEnFecha(gruposHorario, [cambioHorario], "2026-10-05");
  assert.equal(prepararCobroPorHorarios(actual, [{ ...cambioHorario, estado: "aplicado" }], new Set(["escuela"]), 11, 2026).cuotasPorGimnasta.get("sara")?.mes, 30);
});

test("septiembre-octubre suma media cuota de septiembre y cuota completa de octubre", () => {
  assert.equal(calcularPrecioCobro(base), "143 €");
});

test("la baja de octubre cobra solo la segunda quincena de septiembre", () => {
  assert.equal(calcularPrecioCobro({ ...base, noAsisteOctubre: true }), "48 €");
});

test("una prueba retirada que empieza en octubre cobra solo octubre", () => {
  assert.equal(calcularPrecioCobro({ ...base, comienzaOctubre: true }), "95 €");
});

test("Pretemporada es un control separado y octubre conserva la mensualidad normal", () => {
  assert.equal(calcularPrecioCobro({ ...base, esGrupoPretemporada: true }), "40 €");
  assert.equal(calcularPrecioCobro({ ...base, mes: 10, noAsisteOctubre: true, comienzaOctubre: true }), "95 €");
});

test("una gimnasta archivada en octubre aparece con * en septiembre, pero sin marca en octubre", () => {
  const datos = {
    year: 2026,
    mes: 9,
    esGrupoPretemporada: false,
    activo: false,
    fechaInactivacion: "2026-10-03",
    noAsisteOctubreManual: false,
    fuePruebaEnElMes: false,
    sigueEnPrueba: false,
    presencias: 0,
  };
  assert.deepEqual(clasificarGimnastaCobro(datos), {
    incluir: true,
    noAsisteOctubre: true,
    comienzaOctubre: false,
    esPruebaSinCobro: false,
  });
  assert.equal(clasificarGimnastaCobro({ ...datos, mes: 10 }).noAsisteOctubre, false);
  assert.equal(clasificarGimnastaCobro({ ...datos, fechaInactivacion: "2026-08-31" }).incluir, false);
});

test("las pruebas con tres presencias pagan octubre, con dos o menos no cobran y con cuatro cobran el periodo", () => {
  const datos = {
    year: 2026,
    mes: 9,
    esGrupoPretemporada: false,
    activo: true,
    fechaInactivacion: null,
    noAsisteOctubreManual: false,
    fuePruebaEnElMes: true,
    sigueEnPrueba: false,
    presencias: 2,
  };
  assert.equal(clasificarGimnastaCobro(datos).comienzaOctubre, false);
  assert.equal(clasificarGimnastaCobro(datos).esPruebaSinCobro, true);
  assert.equal(clasificarGimnastaCobro({ ...datos, sigueEnPrueba: true }).esPruebaSinCobro, true);
  for (const presencias of [3, 4]) {
    const clasificacion = clasificarGimnastaCobro({ ...datos, presencias });
    assert.equal(clasificacion.comienzaOctubre, presencias === 3);
    assert.equal(clasificacion.esPruebaSinCobro, false);
    assert.equal(calcularPrecioCobro({ ...base, comienzaOctubre: clasificacion.comienzaOctubre }), presencias === 3 ? "95 €" : "143 €");
  }
  assert.equal(clasificarGimnastaCobro({ ...datos, presencias: 3, sigueEnPrueba: true }).esPruebaSinCobro, false);
  assert.equal(clasificarGimnastaCobro({ ...datos, presencias: 3, sigueEnPrueba: true }).comienzaOctubre, true);
  assert.equal(clasificarGimnastaCobro({ ...datos, presencias: 4 }).comienzaOctubre, false);
});
