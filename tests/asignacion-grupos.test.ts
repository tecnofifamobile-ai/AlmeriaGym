import assert from "node:assert/strict";
import test from "node:test";
import { leerHorarioAsignacion } from "../src/lib/grupos/horarioAsignacion";
import { normalizarHoraHorario } from "../src/lib/grupos/horaHorario";
import { errorEsperadoEdicionAsignacion } from "../src/lib/grupos/errorEdicionAsignacion";
import {
  compararGimnastasPorApellido,
  compararGimnastasPorNombre,
  nombreControlAsistencia,
  nombrePaseLista,
} from "../src/lib/asistencia/controlListados";

const grupo = {
  dias: ["Lunes", "Miércoles"],
  horarios: { Lunes: { hora_inicio: "16:00", hora_fin: "18:00" } },
};

function formulario(dias: string[], horarios: unknown) {
  const datos = new FormData();
  datos.set("modo_horario", "personalizado");
  dias.forEach(dia => datos.append("dias", dia));
  datos.set("horarios", JSON.stringify(horarios));
  return datos;
}

test("heredar horario no genera una copia individual del horario del grupo", () => {
  const datos = new FormData();
  datos.set("modo_horario", "grupo");
  assert.equal(leerHorarioAsignacion(datos, grupo), null);
  assert.equal(leerHorarioAsignacion(new FormData(), grupo), null);
});

test("un horario individual solo conserva los días seleccionados sin modificar el grupo", () => {
  const original = structuredClone(grupo);
  const horario = { hora_inicio: "17:00", hora_fin: "18:00" };
  const datos = formulario(["Lunes"], { Lunes: horario, Miércoles: horario });
  assert.deepEqual(leerHorarioAsignacion(datos, grupo), { Lunes: horario });
  assert.deepEqual(grupo, original);
});

test("rechaza días ajenos al grupo, selección vacía y horas incompletas o invertidas", () => {
  assert.throws(() => leerHorarioAsignacion(formulario(["Martes"], { Martes: { hora_inicio: "16:00", hora_fin: "18:00" } }), grupo), /no es un día/);
  assert.throws(() => leerHorarioAsignacion(formulario([], {}), grupo), /al menos un día/);
  assert.throws(() => leerHorarioAsignacion(formulario(["Lunes"], { Lunes: { hora_inicio: "25:00", hora_fin: "18:00" } }), grupo));
  assert.throws(() => leerHorarioAsignacion(formulario(["Lunes"], { Lunes: { hora_inicio: "18:00", hora_fin: "16:00" } }), grupo), /posterior/);
  assert.throws(() => leerHorarioAsignacion(formulario(["Lunes"], {}), grupo), /posterior/);
});

test("permite tramos diferentes por día y días guardados en horarios del grupo", () => {
  const datos = formulario(["Lunes", "Miércoles"], {
    Lunes: { hora_inicio: "16:00", hora_fin: "17:00" },
    Miércoles: { hora_inicio: "17:00", hora_fin: "18:00" },
  });
  assert.deepEqual(Object.keys(leerHorarioAsignacion(datos, grupo)!), ["Lunes", "Miércoles"]);
  assert.deepEqual(Object.keys(leerHorarioAsignacion(datos, { horarios: { Lunes: {}, Miércoles: {} } })!), ["Lunes", "Miércoles"]);
});

test("editar un horario histórico admite segundos cero junto con días nuevos sin segundos", () => {
  const historico = { hora_inicio: "18:00:00", hora_fin: "20:00:00" };
  const datos = formulario(["Lunes", "Miércoles"], {
    Lunes: historico,
    Miércoles: { hora_inicio: "18:00", hora_fin: "20:00" },
  });
  const original = datos.get("horarios");
  assert.deepEqual(leerHorarioAsignacion(datos, grupo), {
    Lunes: { hora_inicio: "18:00", hora_fin: "20:00" },
    Miércoles: { hora_inicio: "18:00", hora_fin: "20:00" },
  });
  assert.equal(datos.get("horarios"), original);
  assert.equal(normalizarHoraHorario("18:00:00"), "18:00");
  assert.equal(normalizarHoraHorario("18:00"), "18:00");
});

test("la compatibilidad histórica no redondea segundos ni admite horas inválidas", () => {
  for (const inicio of ["18:00:30", "25:00:00", "18:60:00", "18:00:00texto"]) {
    assert.equal(normalizarHoraHorario(inicio), inicio);
    assert.throws(() => leerHorarioAsignacion(formulario(["Lunes"], {
      Lunes: { hora_inicio: inicio, hora_fin: "20:00" },
    }), grupo));
  }
  assert.throws(() => leerHorarioAsignacion(formulario(["Lunes"], {
    Lunes: { hora_inicio: "20:00:00", hora_fin: "18:00:00" },
  }), grupo), /posterior/);
});

test("los rechazos esperados se pueden mostrar sin exponer errores internos de base de datos", () => {
  const mensaje = "El gimnasta ya pertenece a otro grupo de esa categoría";
  assert.equal(errorEsperadoEdicionAsignacion({ code: "P0001", message: mensaje }), mensaje);
  assert.equal(errorEsperadoEdicionAsignacion(new Error(mensaje)), mensaje);
  assert.equal(errorEsperadoEdicionAsignacion({ message: "permission denied for private_table" }), null);
  assert.equal(errorEsperadoEdicionAsignacion(null), null);
});

test("la ordenación por nombre en grupos no modifica la ordenación por apellido del Excel", () => {
  const lista = [
    { nombre: "Zaira", apellidos: "Abad de ejemplo" },
    { nombre: "Álvaro", apellidos: "Zúñiga" },
    { nombre: "Álvaro", apellidos: "Álvarez" },
  ];
  assert.deepEqual([...lista].sort(compararGimnastasPorNombre).map(g => g.apellidos), ["Álvarez", "Zúñiga", "Abad de ejemplo"]);
  assert.deepEqual([...lista].sort(compararGimnastasPorApellido).map(g => g.apellidos), ["Abad de ejemplo", "Álvarez", "Zúñiga"]);
});

test("el pase de lista muestra el nombre primero y el Excel conserva apellido y coma", () => {
  const gimnasta = { nombre: "Responsable", apellidos: "Apellido de ejemplo", en_prueba: true };
  assert.equal(nombrePaseLista(gimnasta), "[PRUEBA] | Responsable Apellido de ejemplo");
  assert.equal(nombreControlAsistencia(gimnasta), "[PRUEBA] | Apellido de ejemplo, Responsable");
  assert.equal(nombrePaseLista({ nombre: " Alumna de ejemplo ", apellidos: " Apellido de ejemplo " }), "Alumna de ejemplo Apellido de ejemplo");
  assert.equal(nombrePaseLista({ nombre: "Responsable" }), "Responsable");
});
