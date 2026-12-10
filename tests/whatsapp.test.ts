import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createHash, webcrypto } from "node:crypto";
import JSZip from "jszip";
import { CONTACTOS_PROTEGIDOS, normalizarTelefono, prepararExportacionWhatsApp, type GrupoOrigenWhatsApp } from "../src/lib/whatsapp/exportacion";
const script = createRequire(import.meta.url)("../public/acrostella-whatsapp.user.js");
const lectorWhatsApp = createRequire(import.meta.url)("../extensions/acrostella-whatsapp/whatsapp-api.js");
const alumno = (id: string, telefono: string, activo = true) => ({ gimnasta: { id, nombre: "Alumno", apellidos: id, telefono, activo } });
const grupos: GrupoOrigenWhatsApp[] = [
  { id: "club", nombre: "Grupo de Club" },
  { id: "tecnificacion", nombre: "Grupo de Tecnificación", padre_id: "club", dias: ["Martes", "Miércoles", "Jueves"], gimnastas: [alumno("1", "600123456")] },
  { id: "escuela", nombre: "Grupo de Escuela" },
  { id: "mj", nombre: "Escuela M&J", padre_id: "escuela", dias: ["Martes", "Jueves"], horarios: { Martes: { hora_inicio: "16:00", hora_fin: "18:00" } }, gimnastas: [alumno("2", "611222333"), { ...alumno("3", "+34 611 222 333"), horarios: { Jueves: { hora_inicio: "17:00", hora_fin: "18:00" } } }, alumno("4", "622333444", false)] },
  { id: "viejo", nombre: "Grupo de Pretemporada", fecha_fin: "2026-09-15", gimnastas: [alumno("5", "633444555")] },
];

test("la sincronización explica errores HTML y sesiones caducadas sin intentar leerlos como JSON", async () => {
  await assert.rejects(script.leerRespuestaAcroStella(new Response("<!DOCTYPE html>", { status: 404, headers: { "content-type": "text/html" } })), /todavía no está publicado/);
  await assert.rejects(script.leerRespuestaAcroStella(new Response("<!DOCTYPE html>", { status: 500, headers: { "content-type": "text/html" } })), /página de error/);
  await assert.rejects(script.leerRespuestaAcroStella(new Response("", { status: 401 })), /Inicia sesión/);
  const datos = prepararExportacionWhatsApp(grupos, "2026-10-07");
  assert.deepEqual(await script.leerRespuestaAcroStella(Response.json(datos)), JSON.parse(JSON.stringify(datos)));
});

test("teléfonos equivalentes, prefijos internacionales y datos inválidos coinciden en servidor y script", () => {
  for (const valor of ["600123456", "+34 600 123 456", "0034600123456", "3023764435", "+573023764435", "sin teléfono", "", null]) {
    assert.equal(script.normalizarTelefono(valor), normalizarTelefono(valor));
  }
  assert.equal(normalizarTelefono("3023764435"), "3023764435");
});
test("Club prevalece sobre los días; deduplica teléfonos, conserva horarios individuales y excluye bajas e históricos", () => {
  const datos = prepararExportacionWhatsApp(grupos, "2026-10-07");
  const mj = datos.grupos.find(g => g.id === "escuela-mj")!;
  assert.equal(mj.contactos.some(c => c.telefono === "34600123456"), false);
  assert.equal(datos.grupos.find(g => g.id === "temporada")!.contactos.some(c => c.telefono === "34600123456"), true);
  assert.equal(mj.contactos.filter(c => c.telefono === "34611222333").length, 1);
  assert.deepEqual(mj.contactos.find(c => c.telefono === "34611222333")!.asignaciones[1].horario, [{ dia: "Jueves", inicio: "17:00", fin: "18:00" }]);
  for (const grupo of datos.grupos) {
    assert.equal(grupo.contactos.filter(c => c.comun).length, CONTACTOS_PROTEGIDOS.length);
    assert.equal(grupo.contactos.some(c => ["34622333444", "34633444555"].includes(c.telefono)), false);
    assert.equal(grupo.contactos.some(c => c.asignaciones.some(a => a.alumno)), false);
  }
});
test("solo calcula faltantes con lectura completa y conserva los contactos comunes", () => {
  const datos = prepararExportacionWhatsApp(grupos, "2026-10-07");
  const lectura = { telefonos: [...CONTACTOS_PROTEGIDOS.map(c=>c.telefono), "600123456"], completa: true };
  const informe = script.comparar(datos, "escuela-mj", lectura);
  assert.equal(informe.extras.length, 1);
  assert.equal(informe.faltan.length, 1);
  assert.equal(informe.correcta.length, CONTACTOS_PROTEGIDOS.length);
  assert.equal(script.comparar(datos, "escuela-mj", { ...lectura, completa: false }).faltan, null);
});
test("CSV con columnas, comillas y duplicados; filas inválidas bloquean faltantes", () => {
  const lectura = script.leerCSV('Teléfono;Nombre\n"600123456";"Tutor, ejemplo"\n"+34 600 123 456";Otro\n"no identificado";Contacto');
  assert.deepEqual(lectura.telefonos, ["34600123456"]);
  assert.equal(lectura.completa, false);
  assert.equal(lectura.rechazadas, 1);
  assert.deepEqual(script.leerCSV("Numero,ID\n600123456,600123456@c.us").telefonos, ["34600123456"]);
});

test("el informe solo muestra la lista seleccionada y los extras son participantes reales de ese WhatsApp", () => {
  const datos = prepararExportacionWhatsApp(grupos, "2026-10-07", true);
  const lecturas = {
    "escuela-mj": { idAcrostella: "escuela-mj", telefonos: ["611222333", "699888777", "600123456"], contactos: [{ telefono: "34699888777", nombre: "Contacto guardado" }], completa: true },
    temporada: { idAcrostella: "temporada", telefonos: ["600123456"], completa: true },
  };
  const informes = script.informesDeGrupo(datos, "escuela-mj", lecturas);
  assert.equal(informes.length, 1);
  assert.equal(informes[0].grupo, "Escuela martes y jueves");
  assert.deepEqual(informes[0].extras.map((c: { telefono: string }) => c.telefono), ["34699888777", "34600123456"]);
  assert.equal(informes[0].extras[0].nombreWhatsApp, "Contacto guardado");
  assert.equal(informes[0].extras[1].relacionado[0].grupo, "Temporada (Club)");
  assert.equal(informes[0].extras[1].relacionado[0].contacto.asignaciones[0].alumno, "Alumno 1");
  assert.equal(informes[0].correcta[0].asignaciones[0].alumno, "Alumno 2");
  assert.equal(informes[0].faltan.some((c: { telefono: string }) => c.telefono === "34600123456"), false);
  assert.deepEqual(script.informesDeGrupo(datos, "escuela-lx", lecturas), []);
  assert.throws(() => script.comparar(datos, "escuela-mj", lecturas.temporada), /pertenece a otro grupo/);
});

test("WhatsApp JS lee el grupo exacto, resuelve nombres y LID y no consulta toda la agenda", async () => {
  const chat = { id: { _serialized: "123-456@g.us" }, groupMetadata: { subject: "Escuela martes y jueves", size: 2 } };
  const llamadas: string[] = [];
  const api = {
    chat: { getActiveChat: () => chat, get: async () => chat },
    group: { getParticipants: async (id: string) => { llamadas.push(id); return [{ id: { _serialized: "34611222333@c.us" }, contact: { name: "Tutor guardado" } }, { id: { _serialized: "999999999999@lid" } }]; } },
    contact: { getPnLidEntry: async (id: string) => { llamadas.push(id); return { phoneNumber: { _serialized: "34600123456@c.us" }, contact: { name: "Otro tutor" } }; }, get: async () => undefined },
  };
  const lectura = await lectorWhatsApp.leerGrupo(api, { grupoId: "123-456@g.us" });
  assert.equal(lectura.completa, true);
  assert.equal(lectura.nombre, "Escuela martes y jueves");
  assert.deepEqual(lectura.telefonos, ["34611222333", "34600123456"]);
  assert.equal(lectura.contactos[0].nombre, "Tutor guardado");
  assert.deepEqual(llamadas, ["123-456@g.us", "999999999999@lid"]);
  await assert.rejects(lectorWhatsApp.leerGrupo(api, { grupoId: "otro@g.us" }), /no es el WhatsApp vinculado/);
  assert.equal(llamadas.length, 2);
  api.contact.getPnLidEntry = async () => ({}) as never;
  const parcial = await lectorWhatsApp.leerGrupo(api);
  assert.equal(parcial.completa, false);
  assert.equal(parcial.pendientes.length, 1);
  assert.equal(lectorWhatsApp.telefonoWid("999999999999@lid"), null);
  assert.deepEqual(parcial.telefonos, ["34611222333"]);
  chat.groupMetadata.size = 3;
  assert.equal((await lectorWhatsApp.leerGrupo(api)).completa, false);
  let veces = 0;
  api.chat.getActiveChat = () => ++veces === 1 ? chat : { ...chat, id: { _serialized: "otro@g.us" } };
  await assert.rejects(lectorWhatsApp.leerGrupo(api), /Cambiaste de chat/);
});

test("la extensión solo inicia la comparación para el origen, token y pestaña de WhatsApp esperados", async () => {
  type Mensaje = { tipo: string; nombres?: boolean };
  type Respuesta = { ok: boolean };
  let listener!: (mensaje: Mensaje, sender: { tab: { id: number }; url: string }, responder: (respuesta: Respuesta) => void) => boolean;
  const sesion: Record<string, { whatsappId: number; token: string; fecha: number }> = {};
  const creadas: { url: string }[] = [], comparadas: number[] = [], activadas: number[] = [];
  const whatsapp = { id: 42, windowId: 7, active: true, url: "https://web.whatsapp.com/" };
  const chrome = {
    storage: { session: {
      get: async () => sesion,
      set: async (valor: typeof sesion) => { Object.assign(sesion, valor); },
      remove: async (clave: string) => { delete sesion[clave]; },
    } },
    tabs: {
      query: async () => [whatsapp],
      create: async (tab: { url: string }) => { creadas.push(tab); return { id: 99 }; },
      get: async () => whatsapp,
      update: async (id: number) => { activadas.push(id); },
      sendMessage: async (id: number, mensaje: Mensaje) => { assert.equal(mensaje.tipo, "comparar-grupos"); comparadas.push(id); return { ok: true }; },
    },
    windows: { update: async () => {} },
    runtime: { onMessage: { addListener: (fn: typeof listener) => { listener = fn; } } },
    action: { onClicked: { addListener: () => {} } },
  };
  runInNewContext(readFileSync(new URL("../extensions/acrostella-whatsapp/background.js", import.meta.url), "utf8"), { chrome, URL, crypto: webcrypto, setTimeout });
  const enviar = (tipo: string, url: string) => new Promise<Respuesta>(resolve => {
    if (!listener({ tipo }, { tab: { id: 99 }, url }, resolve)) resolve({ ok: false });
  });
  assert.equal((await enviar("sincronizar", "https://ejemplo.invalid/")).ok, false);
  assert.equal(creadas.length, 0);
  assert.equal((await enviar("sincronizar", "https://almeriagym.example.invalid/grupos/whatsapp")).ok, true);
  const destino = new URL(creadas[0].url);
  assert.equal(destino.origin, "https://almeriagym.example.invalid");
  assert.equal(destino.searchParams.get("syncid"), sesion.sincronizacion.token);
  assert.equal((await enviar("datos-sincronizados", "https://almeriagym.example.invalid/grupos/whatsapp?syncid=incorrecto")).ok, false);
  assert.equal(comparadas.length, 0);
  assert.equal((await enviar("datos-sincronizados", destino.href)).ok, true);
  assert.deepEqual(activadas, [42]);
  assert.deepEqual(comparadas, [42]);
  assert.equal(sesion.sincronizacion, undefined);
});

test("la extensión empaquetada contiene el lector y adaptador actuales", () => {
  const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const lector = leer("../public/acrostella-whatsapp.user.js").replace(/^\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==\s*/, "");
  const esperado = `// Generado por scripts/generar-extension-whatsapp.mjs; no editar directamente.\n${leer("../extensions/acrostella-whatsapp/adapter.js")}\nfunction iniciarLector() {\n${lector}\n}\n`;
  assert.equal(leer("../extensions/acrostella-whatsapp/content.js"), esperado);
});

test("el ZIP instalable contiene los scripts del manifiesto y licencias, sin datos privados", async () => {
  const bytes = readFileSync(new URL("../public/descargas/acrostella-whatsapp.zip", import.meta.url));
  const meta = JSON.parse(readFileSync(new URL("../public/descargas/acrostella-whatsapp-version.json", import.meta.url), "utf8"));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), meta.sha256);
  const zip = await JSZip.loadAsync(bytes);
  const rutas = Object.keys(zip.files);
  assert.equal(rutas.length, 11);
  for (const ruta of rutas) {
    assert.match(ruta, /^acrostella-whatsapp\/(?:[\w.-]+|vendor\/[\w.-]+)$/);
    assert.doesNotMatch(ruta, /(?:\.env|credential|alumnos|matriculas|\.git)/i);
    const contenido = await zip.file(ruta)!.async("nodebuffer");
    assert.equal(createHash("sha256").update(contenido).digest("hex"), meta.archivos[ruta.replace("acrostella-whatsapp/", "")]);
  }
  const manifest = JSON.parse(await zip.file("acrostella-whatsapp/manifest.json")!.async("string"));
  assert.equal(manifest.version, meta.version);
  for (const archivo of [manifest.background.service_worker, ...manifest.content_scripts.flatMap((cs: { js: string[] }) => cs.js)]) {
    assert.ok(zip.file(`acrostella-whatsapp/${archivo}`), `Falta ${archivo}`);
  }
  assert.ok(zip.file("acrostella-whatsapp/vendor/LICENSE-wa-js"));
  assert.ok(zip.file("acrostella-whatsapp/Actualizar.cmd"));
});
