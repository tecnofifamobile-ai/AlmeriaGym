// Generado por scripts/generar-extension-whatsapp.mjs; no editar directamente.
/* global chrome, iniciarLector */
// Fuente del adaptador; content.js se genera con npm run extension:build.
"use strict";
globalThis.acrostellaExtension = {};
globalThis.acrostellaExtension.consultarWhatsApp = (tipo, grupoId) => new Promise((resolve, reject) => {
  if (location.origin !== "https://web.whatsapp.com") { reject(new Error("Abre WhatsApp Web para leer el grupo.")); return; }
  const id = crypto.randomUUID();
  const limpiar = () => { window.removeEventListener("message", recibir); clearTimeout(tiempo); };
  const recibir = event => {
    if (event.source !== window || event.origin !== location.origin || event.data?.source !== "acrostella-lector-respuesta" || event.data.id !== id) return;
    limpiar();
    if (event.data.ok) resolve(event.data.datos); else reject(new Error(event.data.error || "No se pudo leer el grupo."));
  };
  const tiempo = setTimeout(() => { limpiar(); reject(new Error("La lectura de WhatsApp JS no respondió. Recarga la extensión y WhatsApp; puedes usar la lectura visual como alternativa.")); }, 35000);
  window.addEventListener("message", recibir);
  window.postMessage({ source: "acrostella-lector", id, tipo, grupoId }, location.origin);
});
const APP_EXTENSION = "https://almeriagym.example.invalid";
const CLAVES_EXTENSION = ["acrostella-datos-v1", "acrostella-whatsapp-config-v1"];
let almacenExtension = {}, iniciadoExtension = false;
const listenersExtension = new Map();

function GM_getValue(clave, defecto) { return almacenExtension[clave] ?? defecto; }
function GM_setValue(clave, valor) {
  if (!CLAVES_EXTENSION.includes(clave)) return;
  almacenExtension[clave] = valor;
  chrome.storage.local.set({ [clave]: valor }).then(async () => {
    if (clave === "acrostella-datos-v1" && location.origin === APP_EXTENSION && new URLSearchParams(location.search).get("extension") === "1") {
      const respuesta = await chrome.runtime.sendMessage({ tipo: "datos-sincronizados" });
      if (respuesta?.error) console.warn(respuesta.error);
    }
  }).catch(error => console.error("No se pudieron guardar los datos locales de AcroStella:", error.message));
}
function GM_deleteValue(clave) { delete almacenExtension[clave]; chrome.storage.local.remove(clave); }
function GM_addValueChangeListener(clave, listener) {
  if (!listenersExtension.has(clave)) listenersExtension.set(clave, []);
  listenersExtension.get(clave).push(listener);
}
function GM_openInTab(url) {
  const destino = new URL(url);
  if (destino.origin !== APP_EXTENSION || destino.pathname !== "/grupos/whatsapp") return;
  chrome.runtime.sendMessage({ tipo: "sincronizar", nombres: destino.searchParams.get("nombres") === "1" }).catch(console.error);
}

chrome.storage.onChanged.addListener((cambios, area) => {
  if (area !== "local") return;
  for (const [clave, cambio] of Object.entries(cambios)) {
    if (!CLAVES_EXTENSION.includes(clave)) continue;
    if (cambio.newValue === undefined) delete almacenExtension[clave]; else almacenExtension[clave] = cambio.newValue;
    for (const listener of listenersExtension.get(clave) || []) listener(clave, cambio.oldValue, cambio.newValue, true);
  }
});

async function activarExtension() {
  if (iniciadoExtension || (location.origin === APP_EXTENSION && location.pathname !== "/grupos/whatsapp")) return;
  iniciadoExtension = true;
  almacenExtension = await chrome.storage.local.get(CLAVES_EXTENSION);
  iniciarLector();
}
chrome.runtime.onMessage.addListener((mensaje, _sender, responder) => {
  if (mensaje?.tipo !== "comparar-grupos" || location.origin !== "https://web.whatsapp.com") return false;
  if (!globalThis.acrostellaExtension.comparar) { responder({ ok: false }); return false; }
  // El cambio de datos y la orden pueden llegar a contextos diferentes en el mismo instante.
  chrome.storage.local.get(CLAVES_EXTENSION).then(nuevo => {
    for (const clave of CLAVES_EXTENSION) {
      const anterior = almacenExtension[clave]; almacenExtension[clave] = nuevo[clave];
      for (const listener of listenersExtension.get(clave) || []) listener(clave, anterior, nuevo[clave], true);
    }
    globalThis.acrostellaExtension.comparar(); responder({ ok: true });
  }).catch(() => responder({ ok: false }));
  return true;
});

if (location.origin === APP_EXTENSION) {
  document.documentElement.dataset.acrostellaExtension = chrome.runtime.getManifest().version;
  window.addEventListener("message", async event => {
    if (event.source !== window || event.origin !== APP_EXTENSION || event.data?.source !== "acrostella-web" || event.data.tipo !== "sincronizar" || typeof event.data.id !== "string" || event.data.id.length > 80) return;
    try {
      const resultado = await chrome.runtime.sendMessage({ tipo: "sincronizar", nombres: true });
      window.postMessage({ source: "acrostella-extension", id: event.data.id, ...resultado }, APP_EXTENSION);
    } catch { window.postMessage({ source: "acrostella-extension", id: event.data.id, ok: false, error: "Recarga AcroStella después de recargar la extensión." }, APP_EXTENSION); }
  });
  const observador = new MutationObserver(() => {
    activarExtension().catch(console.error);
    if (iniciadoExtension) observador.disconnect();
  });
  observador.observe(document.body, { childList: true, subtree: true });
}
activarExtension().catch(console.error);

function iniciarLector() {
/* global GM_getValue, GM_setValue, GM_deleteValue, GM_addValueChangeListener, GM_openInTab */
(function () {
  "use strict";
  const APP = "https://almeriagym.example.invalid";
  const DATA = "acrostella-datos-v1";
  const KEY = "acrostella-whatsapp-config-v1";

  function normalizarTelefono(valor) {
    const original = String(valor || "").trim();
    if (!original || !/^[+\d\s().-]+$/.test(original)) return null;
    let numero = original.replace(/\D/g, "");
    const internacional = original.startsWith("+") || original.startsWith("00");
    if (original.startsWith("00")) numero = numero.slice(2);
    if (!internacional && /^[6789]\d{8}$/.test(numero)) numero = `34${numero}`;
    return /^\d{8,15}$/.test(numero) ? numero : null;
  }

  function validarDatos(datos) {
    const ids = ["escuela-mj", "escuela-lx", "escuela-v", "temporada"];
    if (!datos || datos.version !== 1 || !Number.isFinite(Date.parse(datos.generadoEn)) || !Array.isArray(datos.grupos) || datos.grupos.length !== 4) throw new Error("Carga el JSON descargado desde AcroStella.");
    const vistos = new Set();
    for (const grupo of datos.grupos) {
      if (!ids.includes(grupo.id) || vistos.has(grupo.id) || typeof grupo.nombre !== "string" || !Array.isArray(grupo.contactos)) throw new Error("Los grupos del archivo no son válidos.");
      vistos.add(grupo.id);
      for (const contacto of grupo.contactos) {
        if (!contacto || !normalizarTelefono(contacto.telefono) || !Array.isArray(contacto.asignaciones)) throw new Error("El archivo contiene un contacto inválido.");
        for (const asignacion of contacto.asignaciones) {
          if (!asignacion || typeof asignacion.grupo !== "string" || !Array.isArray(asignacion.horario)) throw new Error("El archivo contiene un horario inválido.");
        }
      }
    }
    return datos;
  }

  function comparar(datos, grupoId, lectura) {
    validarDatos(datos);
    const grupo = datos.grupos.find(g => g.id === grupoId);
    if (!grupo) throw new Error("Selecciona un grupo de AcroStella.");
    if (lectura.idAcrostella && lectura.idAcrostella !== grupoId) throw new Error("Esta lectura pertenece a otro grupo de AcroStella. Vuelve a leer el grupo seleccionado.");
    const presentes = new Set((lectura.telefonos || []).map(normalizarTelefono).filter(Boolean));
    const nombresWhatsApp = new Map((lectura.contactos || []).map(c => [normalizarTelefono(c.telefono), c.nombre]));
    const esperados = new Map(grupo.contactos.map(c => [normalizarTelefono(c.telefono), c]));
    const pendientes = new Set((datos.sinClasificar || []).map(c => normalizarTelefono(c.telefono)).filter(Boolean));
    const correcta = [], extras = [], revisar = [];
    for (const telefono of presentes) {
      if (esperados.has(telefono)) correcta.push(esperados.get(telefono));
      else {
        const relacionado = datos.grupos.filter(g => g.contactos.some(c => normalizarTelefono(c.telefono) === telefono)).map(g => ({ grupo: g.nombre, contacto: g.contactos.find(c => normalizarTelefono(c.telefono) === telefono) }));
        (pendientes.has(telefono) ? revisar : extras).push({ telefono, relacionado, nombreWhatsApp: nombresWhatsApp.get(telefono) || "" });
      }
    }
    return { grupo: grupo.nombre, completa: lectura.completa === true, faltan: lectura.completa === true ? grupo.contactos.filter(c => !presentes.has(normalizarTelefono(c.telefono))) : null, extras, revisar, correcta, totalLeidos: presentes.size, advertencias: datos.avisos || [] };
  }

  function informesDeGrupo(datos, grupoId, lecturas) {
    const lectura = lecturas[grupoId];
    return datos && lectura ? [{ ...comparar(datos, grupoId, lectura), lectura }] : [];
  }

  function leerCSV(texto) {
    const fuente = String(texto).replace(/^\uFEFF/, "");
    const primera = fuente.split(/\r?\n/).find(l => l.trim()) || "";
    const separador = (primera.match(/;/g) || []).length > (primera.match(/,/g) || []).length ? ";" : ",";
    const filas = []; let fila = [], valor = "", comillas = false;
    for (let i = 0; i < fuente.length; i++) {
      const c = fuente[i];
      if (c === '"') { if (comillas && fuente[i + 1] === '"') { valor += '"'; i++; } else comillas = !comillas; }
      else if (!comillas && c === separador) { fila.push(valor.trim()); valor = ""; }
      else if (!comillas && (c === "\n" || c === "\r")) { fila.push(valor.trim()); if (fila.some(Boolean)) filas.push(fila); fila = []; valor = ""; if (c === "\r" && fuente[i + 1] === "\n") i++; }
      else valor += c;
    }
    if (comillas) throw new Error("El CSV tiene comillas sin cerrar.");
    fila.push(valor.trim()); if (fila.some(Boolean)) filas.push(fila);
    if (!filas.length) throw new Error("El archivo está vacío.");
    const columna = filas[0].findIndex(c => /phone|tel[eé]fono|n[uú]mero|mobile/i.test(c));
    const tieneCabecera = columna >= 0 || (filas[0].length === 1 && /^(contactos?|participants?|participantes?)$/i.test(filas[0][0]));
    const contactos = new Set(); let rechazadas = 0;
    for (const celdas of filas.slice(tieneCabecera ? 1 : 0)) {
      const jid = celdas.find(c => /^\d{8,15}@(c\.us|s\.whatsapp\.net)$/.test(c));
      const candidato = columna >= 0 ? celdas[columna] : jid ? jid.split("@")[0] : celdas.length === 1 ? celdas[0] : null;
      const numero = normalizarTelefono(candidato);
      if (numero) contactos.add(numero); else rechazadas++;
    }
    if (!contactos.size) throw new Error("No se encontraron teléfonos. Usa una columna «Teléfono» o un número por línea.");
    return { telefonos: [...contactos], completa: rechazadas === 0, rechazadas, fuente: "CSV" };
  }

  async function leerRespuestaAcroStella(respuesta) {
    if (respuesta.status === 401 || respuesta.status === 403 || (respuesta.redirected && /\/login(?:[/?]|$)/.test(respuesta.url))) {
      throw new Error("Inicia sesión en AcroStella y vuelve a pulsar Actualizar AcroStella.");
    }
    if (!(respuesta.headers.get("content-type") || "").includes("application/json")) {
      throw new Error(respuesta.status === 404
        ? "El comparador todavía no está publicado en AcroStella. Espera a que termine la publicación y vuelve a actualizar."
        : "AcroStella devolvió una página de error. Recarga la aplicación y vuelve a actualizar; se conservan los datos anteriores.");
    }
    let nuevo;
    try { nuevo = await respuesta.json(); }
    catch { throw new Error("AcroStella devolvió datos incompletos. Vuelve a actualizar; se conservan los datos anteriores."); }
    if (!respuesta.ok) throw new Error(nuevo.error || "No se pudieron consultar los datos de AcroStella. Inténtalo de nuevo.");
    return validarDatos(nuevo);
  }

  // La misma lógica se ejecuta en las pruebas, sin abrir WhatsApp.
  if (typeof module === "object" && module.exports) {
    module.exports = { normalizarTelefono, validarDatos, comparar, informesDeGrupo, leerCSV, leerRespuestaAcroStella };
    return;
  }

  if (document.getElementById("acrostella-comparador")) return;

  const espera = ms => new Promise(resolve => setTimeout(resolve, ms));
  const visible = e => e && e.getClientRects().length > 0;
  const limpio = t => String(t || "").replace(/\s+/g, " ").trim();
  const crear = (tag, contenido, padre) => { const e = document.createElement(tag); if (contenido != null) e.textContent = contenido; if (padre) padre.append(e); return e; };
  let datos = GM_getValue(DATA, null), config = GM_getValue(KEY, { vinculos: {}, propio: "" }), lecturas = {}, parado = false, ocupado = false;
  const host = crear("div"); host.id = "acrostella-comparador"; document.body.append(host);
  const sombra = host.attachShadow({ mode: "open" });
  const estilo = crear("style", null, sombra);
  estilo.textContent = `:host{all:initial;position:fixed;right:16px;bottom:22px;z-index:2147483000;font:14px/1.5 system-ui,sans-serif;color:#071a33}*{box-sizing:border-box}button,input,select{font:inherit}button{cursor:pointer;border:1px solid #dfe7e3;border-radius:10px;background:#fff;padding:9px 12px;color:#071a33;min-height:40px}button:disabled{opacity:.5;cursor:wait}.verde{background:#087b59;color:white}.panel{width:min(580px,calc(100vw - 32px));max-height:85dvh;overflow:auto;background:#fff;border:1px solid #dfe7e3;border-radius:18px;box-shadow:0 12px 50px #071a3333;padding:20px}h2{font-size:19px;margin:0}h3{font-size:15px;margin:18px 0 8px}p{margin:8px 0;color:#607086}label{display:block;margin:12px 0 6px}input:not([type=checkbox]),select{width:100%;border:1px solid #dfe7e3;border-radius:8px;padding:8px;min-width:0}.fila{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}table{border-collapse:collapse;width:100%;font-size:12px}td,th{border-bottom:1px solid #dfe7e3;text-align:left;padding:8px;vertical-align:top;overflow-wrap:anywhere}th{font-weight:600}.aviso{background:#fffbeb;padding:10px;border-radius:8px;color:#854d0e}.estado{white-space:pre-line}.cabecera{display:flex;align-items:center;justify-content:space-between;gap:8px}.oculto{display:none}a{color:#087b59}`;
  const botonAbrir = crear("button", "AcroStella", sombra); botonAbrir.className = "verde";
  const panel = crear("section", null, sombra); panel.className = "panel oculto";
  const cabecera = crear("div", null, panel); cabecera.className = "cabecera";
  crear("h2", "Comparar WhatsApp", cabecera);
  const cerrar = crear("button", "Cerrar", cabecera);
  botonAbrir.onclick = () => { panel.classList.remove("oculto"); botonAbrir.classList.add("oculto"); };
  cerrar.onclick = () => { panel.classList.add("oculto"); botonAbrir.classList.remove("oculto"); };
  const estado = crear("p", "", panel); estado.className = "estado"; estado.setAttribute("role", "status");
  const mensaje = texto => { estado.textContent = texto; };
  function estadoDatos() { mensaje(datos ? `Datos de AcroStella: ${new Date(datos.generadoEn).toLocaleString("es-ES")}${!datos.incluyeNombres ? "\nActualiza AcroStella con los nombres incluidos para identificar a los gimnastas." : ""}${Date.now() - Date.parse(datos.generadoEn) > 86400000 ? "\nActualiza los datos: tienen más de un día." : ""}` : "Carga los datos actuales de AcroStella para empezar."); }
  const acciones = crear("div", null, panel); acciones.className = "fila";
  const actualizar = crear("button", "Actualizar AcroStella", acciones);
  const importar = crear("button", "Cargar JSON", acciones);
  const entradaJSON = crear("input", null, panel); entradaJSON.type = "file"; entradaJSON.accept = ".json,application/json"; entradaJSON.hidden = true;
  const opcionesNombres = crear("label", null, panel);
  const nombres = crear("input", null, opcionesNombres); nombres.type = "checkbox"; nombres.checked = true;
  opcionesNombres.append(" Incluir nombres de alumnos (si están registrados)");
  importar.onclick = () => entradaJSON.click();
  entradaJSON.onchange = async () => {
    try { const archivo = entradaJSON.files[0]; if (!archivo) return; if (archivo.size > 2e6) throw new Error("El archivo es demasiado grande."); datos = validarDatos(JSON.parse(await archivo.text())); GM_setValue(DATA, datos); estadoDatos(); rellenarGrupos(); }
    catch (e) { mensaje(e.message); } finally { entradaJSON.value = ""; }
  };
  actualizar.onclick = () => {
    if (location.origin === APP) sincronizar();
    else { GM_openInTab(`${APP}/grupos/whatsapp?sincronizar=1&nombres=${nombres.checked ? 1 : 0}`, { active: true, insert: true }); mensaje("Se abrió AcroStella. Inicia sesión si hace falta y vuelve a esta pestaña."); }
  };
  async function sincronizar() {
    try {
      mensaje("Consultando las matrículas actuales…");
      const incluir = new URLSearchParams(location.search).get("nombres") === "1" || nombres.checked;
      const respuesta = await fetch(`/api/whatsapp?nombres=${incluir ? 1 : 0}`, { credentials: "same-origin", cache: "no-store" });
      const nuevo = await leerRespuestaAcroStella(respuesta);
      datos = nuevo; GM_setValue(DATA, datos); estadoDatos(); rellenarGrupos();
      if (location.origin === APP) mensaje("Datos actualizados. Vuelve a WhatsApp Web para comparar los grupos.");
    } catch (e) { mensaje(e.message); }
  }
  GM_addValueChangeListener(DATA, (_key, _anterior, nuevo) => { datos = nuevo; estadoDatos(); rellenarGrupos(); mostrarVinculo(); mostrarInformes(); });
  const etiquetaGrupo = crear("label", "Grupo de AcroStella", panel);
  const selector = crear("select", null, panel); selector.id = "grupo"; etiquetaGrupo.htmlFor = selector.id;
  function rellenarGrupos() {
    const anterior = selector.value || config.seleccion; selector.replaceChildren();
    for (const grupo of datos?.grupos || []) { const opcion = crear("option", grupo.nombre, selector); opcion.value = grupo.id; }
    if ((datos?.grupos || []).some(g => g.id === anterior)) selector.value = anterior;
  }
  const vinculado = crear("p", "", panel);
  const mostrarVinculo = () => { vinculado.textContent = config.vinculos[selector.value] ? `WhatsApp vinculado: ${config.vinculos[selector.value]}` : "Abre el WhatsApp correspondiente y pulsa «Comparar grupo abierto»."; };
  selector.onchange = () => { config.seleccion = selector.value; GM_setValue(KEY, config); mostrarVinculo(); mostrarInformes(); };
  const controles = crear("div", null, panel); controles.className = "fila";
  const vincular = crear("button", "Vincular grupo abierto", controles);
  const leer = crear("button", "Comparar grupo abierto", controles); leer.className = "verde";
  const parar = crear("button", "Detener", controles); parar.disabled = true;
  parar.onclick = () => { parado = true; mensaje("Deteniendo la lectura…"); };
  const propioLabel = crear("label", "Tu número de WhatsApp (para identificar «Tú» en la lista)", panel);
  const propio = crear("input", null, panel); propio.type = "tel"; propio.id = "propio"; propio.value = config.propio || ""; propioLabel.htmlFor = propio.id;
  propio.onchange = () => { config.propio = propio.value; GM_setValue(KEY, config); };
  GM_addValueChangeListener(KEY, (_key, _anterior, nuevo) => {
    config = nuevo || { vinculos: {}, propio: "" }; propio.value = config.propio || ""; mostrarVinculo();
  });
  const csvFila = crear("div", null, panel); csvFila.className = "fila";
  const importarCSV = crear("button", "Cargar CSV de este grupo", csvFila);
  const leerVisual = crear("button", "Lectura visual alternativa", csvFila);
  const csv = crear("input", null, panel); csv.type = "file"; csv.accept = ".csv,.txt,text/csv,text/plain"; csv.hidden = true;
  importarCSV.onclick = () => csv.click();
  csv.onchange = async () => {
    try { if (!datos) throw new Error("Carga primero AcroStella."); const grupoId = selector.value, archivo = csv.files[0]; if (!archivo) return; if (archivo.size > 2e6) throw new Error("El CSV es demasiado grande."); lecturas[grupoId] = { ...leerCSV(await archivo.text()), idAcrostella: grupoId, nombre: archivo.name, fecha: new Date().toISOString() }; mostrarInformes(); mensaje(`CSV leído.${lecturas[grupoId].rechazadas ? " Hay filas sin identificar; no se calculan faltantes." : ""}`); }
    catch (e) { mensaje(e.message); } finally { csv.value = ""; }
  };
  const pie = crear("p", "Compara los grupos y prepara las altas pendientes. Tú confirmas cada incorporación en WhatsApp. No envía mensajes ni confirma altas o retiradas. Una lectura incompleta no declara faltantes.", panel); pie.className = "aviso";
  const informes = crear("div", null, panel);
  const salidaFila = crear("div", null, panel); salidaFila.className = "fila";
  const descargar = crear("button", "Descargar informe", salidaFila);
  const borrar = crear("button", "Borrar datos locales", salidaFila);
  borrar.onclick = () => { GM_deleteValue(DATA); GM_deleteValue(KEY); datos = null; config = { vinculos: {}, propio: "" }; propio.value = ""; lecturas = {}; informesActuales = []; informes.replaceChildren(); rellenarGrupos(); mostrarVinculo(); estadoDatos(); };
  let informesActuales = [];
  const formato = c => c.asignaciones?.map(a => [a.alumno ? `Contacto de ${a.alumno}` : "", a.grupo, a.horario.map(h => `${h.dia} ${h.inicio || "?"}–${h.fin || "?"}`).join("; ")].filter(Boolean).join(" · ")).join(" / ") || c.referencia || (c.comun ? "Contacto común" : "Sin identificar");
  const formatoExtra = c => [c.relacionado.map(r => `Corresponde a ${r.grupo}: ${formato(r.contacto)}`).join(" / ") || "Sin matrícula identificada en los grupos de AcroStella", c.nombreWhatsApp ? `Nombre en WhatsApp: ${c.nombreWhatsApp}` : ""].filter(Boolean).join(" · ");
  function tabla(padre, titulo, filas, detalle, grupoId) {
    crear("h3", `${titulo} (${filas.length})`, padre);
    if (!filas.length) { crear("p", "Ninguno.", padre); return; }
    const t = crear("table", null, padre), head = crear("tr", null, crear("thead", null, t)); crear("th", "Teléfono", head); crear("th", "Alumno / grupo / horario", head);
    const cuerpo = crear("tbody", null, t);
    for (const fila of filas) {
      const tr = crear("tr", null, cuerpo); crear("td", `+${fila.telefono}`, tr); const contenido = crear("td", detalle(fila), tr);
      if (grupoId && location.origin !== APP) {
        const alta = crear("button", "Añadir a WhatsApp", contenido);
        alta.onclick = () => ejecutar(() => prepararAlta(grupoId, fila.telefono));
      }
    }
  }
  function mostrarInformes() {
    informes.replaceChildren(); informesActuales = informesDeGrupo(datos, selector.value, lecturas);
    for (const informe of informesActuales) {
      const lectura = informe.lectura;
      crear("h2", informe.grupo, informes);
      crear("p", `WhatsApp leído: ${lectura.nombre}`, informes);
      crear("p", `${informe.totalLeidos} teléfonos leídos · ${lectura.fuente} · ${new Date(lectura.fecha).toLocaleString("es-ES")}`, informes);
      if (informe.completa) tabla(informes, "Faltan los números", informe.faltan, formato, selector.value);
      else { const aviso = crear("p", `Lectura incompleta: faltantes sin determinar. ${lectura.motivo || `${lectura.rechazadas || 0} filas sin identificar.`}`, informes); aviso.className = "aviso"; }
      tabla(informes, "Los números extras son", informe.extras, formatoExtra);
      tabla(informes, "Los números correctos son", informe.correcta, formato);
      if (informe.revisar.length) tabla(informes, "Revisar clasificación", informe.revisar, () => "Su matrícula no se ha podido asignar a uno de los cuatro WhatsApp.");
    }
    if (datos && !informesActuales.length) crear("p", "Sin lectura para esta lista. Abre su WhatsApp y pulsa «Comparar grupo abierto».", informes);
  }
  descargar.onclick = () => {
    if (!informesActuales.length) { mensaje("Lee un grupo o carga su CSV primero."); return; }
    const escapar = t => String(t || "").replace(/\|/g, "\\|").replace(/[\r\n]/g, " ");
    let md = `# Comparación de WhatsApp\n\nDatos de AcroStella: ${datos.generadoEn}\n\n`;
    const lista = (titulo, filas, detalle) => { md += `### ${titulo}\n\n| Teléfono | Alumno / grupo / horario |\n|---|---|\n`; for (const c of filas) md += `| +${c.telefono} | ${escapar(detalle(c))} |\n`; if (!filas.length) md += "\nNinguno.\n"; md += "\n"; };
    for (const informe of informesActuales) {
      md += `## ${escapar(informe.grupo)}\n\nWhatsApp: ${escapar(informe.lectura.nombre)}\n\nLectura: ${escapar(informe.lectura.fuente)} · ${informe.lectura.fecha}\n\n`;
      if (informe.completa) lista("Faltan los números:", informe.faltan, formato); else md += "**Lectura incompleta: no se calculan faltantes.**\n\n";
      lista("Los números extras son:", informe.extras, formatoExtra);
      lista("Los números correctos son:", informe.correcta, formato);
      if (informe.revisar.length) lista("Pendientes de clasificación:", informe.revisar, () => "Revisar matrícula en AcroStella");
    }
    const enlace = crear("a", null, sombra); enlace.href = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" })); enlace.download = "comparacion-whatsapp.md"; enlace.click(); setTimeout(() => { URL.revokeObjectURL(enlace.href); enlace.remove(); }, 1000);
  };

  function nombreChat() {
    const header = document.querySelector("#main header");
    const titulo = header?.querySelector('[data-testid="conversation-info-header-chat-title"], span[title]');
    return limpio(titulo?.getAttribute("title") || titulo?.textContent);
  }
  function panelInfo(tipo = "grupo") {
    const patron = tipo === "grupo" ? /^(info\.? del grupo|informaci[oó]n del grupo|group info)$/i : /^(info\.? del contacto|informaci[oó]n del contacto|contact info)$/i;
    const titulo = [...document.querySelectorAll('h1,h2,span,div,[role="heading"]')].find(e => !e.children.length && visible(e) && patron.test(limpio(e.textContent)));
    if (!titulo) return null;
    let padre = titulo, candidato = null;
    for (let i = 0; i < 16 && padre?.parentElement; i++, padre = padre.parentElement) {
      if (padre.id === "main" || padre.id === "side" || padre === document.body || padre.querySelector("#main, #side")) break;
      if (tipo === "grupo" ? /\d+\s*(participantes?|miembros?|members?)/i.test(padre.textContent) : /tel[eé]fono|phone|\+\d/.test(padre.textContent)) candidato = padre;
    }
    return candidato;
  }
  function telefonosEnFila(fila) {
    const encontrados = new Set();
    for (const nodo of [fila, ...fila.querySelectorAll("[title],[data-id],a[href]")]) {
      const valores = [nodo.getAttribute("title"), nodo.getAttribute("data-id"), nodo.getAttribute("href")];
      for (const valor of valores.filter(Boolean)) {
        const jid = valor.match(/(?:^|:)(\d{8,15})@(?:c\.us|s\.whatsapp\.net)(?:$|:)/);
        const directo = normalizarTelefono(valor.replace(/^tel:/, ""));
        if (jid) encontrados.add(normalizarTelefono(jid[1]));
        if (directo) encontrados.add(directo);
      }
    }
    const numeros = fila.textContent.match(/\+\d(?:[\d ()-]{6,}\d)|\b[6789](?:[ .()-]*\d){8}\b|\b34[6789]\d{8}\b/g) || [];
    for (const numero of numeros) encontrados.add(normalizarTelefono(numero));
    if (/^(t[uú]|you)(?:\s|$)/i.test(limpio(fila.textContent)) && normalizarTelefono(config.propio)) encontrados.add(normalizarTelefono(config.propio));
    encontrados.delete(null); return [...encontrados];
  }
  function filasParticipantes(info) {
    const explicitas = [...info.querySelectorAll('[role="listitem"],[data-testid="participant"],[data-testid="participant-row"]')].filter(visible);
    if (explicitas.length) return explicitas.filter(e => !explicitas.some(otro => otro !== e && e.contains(otro)));
    // Alternativa conservadora: filas con avatar y nombre dentro del panel de grupo.
    return [...info.querySelectorAll('[role="button"]')].filter(e => visible(e) && e.querySelector('img,[data-icon="default-user"]') && e.querySelector("span[title]"));
  }
  async function hasta(buscar, limite = 5000) {
    const inicio = Date.now();
    while (Date.now() - inicio < limite && !parado) { const valor = buscar(); if (valor) return valor; await espera(150); }
    return null;
  }
  async function abrirInfo() {
    const anterior = panelInfo(); if (anterior) return anterior;
    const titulo = document.querySelector('#main header [data-testid="conversation-info-header-chat-title"], #main header span[title]');
    if (!titulo) throw new Error("Abre el grupo de WhatsApp y su información antes de leerlo.");
    titulo.click();
    const info = await hasta(() => panelInfo());
    if (!info) throw new Error("No se encontró la información del grupo. Ábrela manualmente y vuelve a leer.");
    return info;
  }
  async function resolverFila(fila) {
    const numeros = telefonosEnFila(fila); if (numeros.length) return numeros;
    const objetivo = fila.querySelector("span[title]"); if (!objetivo) return [];
    objetivo.click();
    let contacto = await hasta(() => panelInfo("contacto"), 1200);
    if (!contacto) {
      const opcion = [...document.querySelectorAll('[role="menuitem"],[role="button"]')].find(e => visible(e) && /^(info\.? del contacto|informaci[oó]n del contacto|contact info)$/i.test(limpio(e.textContent)));
      if (opcion) { opcion.click(); contacto = await hasta(() => panelInfo("contacto"), 2000); }
    }
    if (!contacto) { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); return []; }
    const leidos = telefonosEnFila(contacto);
    const volver = [...contacto.querySelectorAll('button,[role="button"]')].find(e => /back|volver|atr[aá]s|cerrar|close/i.test(e.getAttribute("aria-label") || "") || e.querySelector('[data-icon="back"],[data-icon="x"]'));
    if (!volver) throw new Error("Cierra la información del contacto y vuelve a leer el grupo. Se conserva lo leído.");
    volver.click();
    if (!await hasta(() => panelInfo(), 2500)) throw new Error("Vuelve a abrir la información del grupo para continuar.");
    return leidos;
  }
  async function capturarVisual(grupoId) {
    const nombre = nombreChat(), esperado = config.vinculos[grupoId];
    if (!esperado || nombre !== esperado) throw new Error("Vincula primero el grupo abierto con su categoría. El nombre debe coincidir.");
    let info = await abrirInfo();
    const cantidad = info.textContent.match(/(\d+)\s*(participantes?|miembros?|members?)/i);
    const total = cantidad ? Number(cantidad[1]) : null;
    const resultado = { telefonos: [], idAcrostella: grupoId, completa: false, fuente: "WhatsApp Web visual", nombre, fecha: new Date().toISOString(), motivo: "Lectura en curso" };
    lecturas[grupoId] = resultado;
    const vistos = new Set(), pendientes = new Set(), intentados = new Set(); let estable = 0;
    try {
      for (let paso = 0; paso < 80 && !parado; paso++) {
        info = panelInfo(); if (!info) break;
        const filas = filasParticipantes(info), antes = vistos.size;
        if (!filas.length) { resultado.motivo = "No se reconoció la lista de participantes. Usa el CSV o vuelve a abrir la información del grupo."; break; }
        for (const fila of filas) {
          if (parado) break;
          const clave = fila.getAttribute("data-id") || limpio(fila.querySelector("span[title]")?.getAttribute("title") || fila.textContent);
          let telefonos = telefonosEnFila(fila);
          if (!telefonos.length && !intentados.has(clave)) { intentados.add(clave); telefonos = await resolverFila(fila); }
          if (telefonos.length) { for (const telefono of telefonos) vistos.add(telefono); pendientes.delete(clave); } else pendientes.add(clave);
          resultado.telefonos = [...vistos];
        }
        mensaje(`${nombre}: ${vistos.size}${total ? ` de ${total}` : ""} teléfonos leídos${pendientes.size ? ` · ${pendientes.size} contactos sin número` : ""}.`);
        if (total && vistos.size === total && !pendientes.size) { resultado.completa = true; resultado.motivo = ""; break; }
        info = panelInfo(); if (!info) break;
        const mas = [...info.querySelectorAll('button,[role="button"]')].find(e => visible(e) && /^(ver todos|ver m[aá]s|mostrar todos|view all|show all|show more)(?:\s.*)?$/i.test(limpio(e.textContent)));
        if (mas) { mas.click(); await espera(450); }
        const fila = filasParticipantes(panelInfo() || info)[0];
        let scroll = fila?.parentElement;
        while (scroll && info.contains(scroll) && scroll.scrollHeight <= scroll.clientHeight + 20) scroll = scroll.parentElement;
        if (!scroll || !info.contains(scroll)) scroll = info;
        const tope = scroll.scrollTop;
        scroll.scrollTop = Math.min(scroll.scrollHeight, scroll.scrollTop + Math.max(300, scroll.clientHeight * 0.8));
        scroll.dispatchEvent(new Event("scroll", { bubbles: true }));
        await espera(500);
        estable = antes === vistos.size && tope === scroll.scrollTop ? estable + 1 : 0;
        if (estable >= 3) break;
      }
    } finally {
      resultado.telefonos = [...vistos];
      if (!resultado.completa) resultado.motivo = parado ? "Lectura detenida." : resultado.motivo === "Lectura en curso" ? `${vistos.size} teléfonos identificados${total ? ` de ${total} participantes` : "; no se pudo verificar el total"}. ${pendientes.size} contactos sin teléfono visible.` : resultado.motivo;
      mostrarInformes();
    }
    return resultado;
  }
  async function vincularAbierto(grupoId, abierto) {
    if (Object.entries(config.vinculosIds || {}).some(([id, jid]) => id !== grupoId && jid === abierto.id)) throw new Error("Este WhatsApp ya está vinculado a otra lista de AcroStella.");
    config.vinculos[grupoId] = abierto.nombre;
    config.vinculosIds = { ...config.vinculosIds, [grupoId]: abierto.id };
    config.seleccion = grupoId; GM_setValue(KEY, config); mostrarVinculo();
  }
  async function capturar(grupoId) {
    if (!globalThis.acrostellaExtension?.consultarWhatsApp) return capturarVisual(grupoId);
    const consulta = globalThis.acrostellaExtension.consultarWhatsApp;
    mensaje("Detectando el grupo abierto con WhatsApp JS…");
    const abierto = await consulta("grupo-abierto");
    const idEsperado = config.vinculosIds?.[grupoId], nombreEsperado = config.vinculos[grupoId];
    if ((idEsperado && idEsperado !== abierto.id) || (!idEsperado && nombreEsperado && nombreEsperado !== abierto.nombre)) throw new Error(`Abre «${nombreEsperado}» o vincula explícitamente este WhatsApp con la lista seleccionada.`);
    await vincularAbierto(grupoId, abierto);
    mensaje(`Leyendo solo «${abierto.nombre}»…`);
    const resultado = await consulta("leer-grupo", abierto.id);
    if (parado) { mensaje("Lectura detenida; no se sustituye la comparación anterior."); return true; }
    if (resultado.grupoId !== abierto.id) throw new Error("La lectura no pertenece al grupo abierto. Repite la comparación.");
    lecturas[grupoId] = { ...resultado, idAcrostella: grupoId }; mostrarInformes();
    return resultado;
  }
  function escribirBusqueda(campo, valor) {
    campo.focus();
    if (campo instanceof HTMLInputElement) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(campo, valor); campo.dispatchEvent(new Event("input", { bubbles: true })); }
    else { const seleccion = window.getSelection(), rango = document.createRange(); rango.selectNodeContents(campo); seleccion.removeAllRanges(); seleccion.addRange(rango); document.execCommand("insertText", false, valor); campo.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: valor })); }
  }
  async function abrirGrupo(nombre) {
    if (nombreChat() === nombre) return;
    const lado = document.querySelector("#side"), campo = lado?.querySelector('input[type="text"],input[type="search"],[contenteditable="true"][role="textbox"]');
    if (!campo) throw new Error("No se reconoció la búsqueda de chats. Abre el grupo manualmente y usa «Leer este grupo».");
    escribirBusqueda(campo, nombre);
    const encontrar = () => { const lista = [...lado.querySelectorAll("span[title]")].filter(e => visible(e) && e.getAttribute("title") === nombre); return lista.length === 1 ? lista[0] : null; };
    const chat = await hasta(encontrar); if (!chat) throw new Error(`No se encontró un único chat «${nombre}». Revisa la vinculación.`);
    chat.click(); if (!await hasta(() => nombreChat() === nombre)) throw new Error("No se abrió el grupo esperado.");
    escribirBusqueda(campo, "");
  }
  async function prepararAlta(grupoId, telefono) {
    const nombre = config.vinculos[grupoId], numero = normalizarTelefono(telefono);
    if (!nombre || !numero) throw new Error("Vincula el grupo y comprueba el número antes de preparar el alta.");
    const infoActual = panelInfo();
    if (infoActual && nombreChat() !== nombre) {
      const cerrarInfo = [...infoActual.querySelectorAll('button,[role="button"]')].find(e => /cerrar|close|back|volver/i.test(e.getAttribute("aria-label") || "") || e.querySelector('[data-icon="x"],[data-icon="back"]'));
      if (cerrarInfo) { cerrarInfo.click(); await espera(300); }
    }
    if (nombreChat() !== nombre) await abrirGrupo(nombre);
    if (globalThis.acrostellaExtension?.consultarWhatsApp && config.vinculosIds?.[grupoId]) {
      const abierto = await globalThis.acrostellaExtension.consultarWhatsApp("grupo-abierto");
      if (abierto.id !== config.vinculosIds[grupoId]) throw new Error("Este chat tiene un identificador diferente al grupo vinculado. Abre el WhatsApp correcto antes de preparar el alta.");
    }
    const info = panelInfo() || await abrirInfo();
    const añadir = [...info.querySelectorAll('button,[role="button"]')].find(e => visible(e) && /^(a[nñ]adir|agregar|add) (miembros?|participantes?|members?|participants?)$/i.test(limpio(e.getAttribute("aria-label") || e.textContent)));
    if (!añadir) throw new Error(`No se encontró «Añadir participantes» en «${nombre}». Revisa tus permisos y abre esa opción manualmente. Número: +${numero}.`);
    añadir.click();
    const buscarPanel = () => {
      const dialogo = [...document.querySelectorAll('[role="dialog"]')].find(e => visible(e) && /a[nñ]adir|agregar|add/i.test(e.textContent) && e.querySelector('input,[contenteditable="true"][role="textbox"]'));
      if (dialogo) return dialogo;
      const titulo = [...document.querySelectorAll('h1,h2,span,div,[role="heading"]')].find(e => !e.children.length && visible(e) && /^(a[nñ]adir|agregar|add) (miembros?|participantes?|members?|participants?)$/i.test(limpio(e.textContent)));
      let padre = titulo?.parentElement;
      while (padre && padre !== document.body && padre.id !== "side" && !padre.querySelector("#side")) {
        if (padre.querySelector('input,[contenteditable="true"][role="textbox"]')) return padre;
        padre = padre.parentElement;
      }
      return null;
    };
    const dialogo = await hasta(buscarPanel, 3500);
    const campo = dialogo?.querySelector('input[type="text"],input[type="search"],input:not([type]),[contenteditable="true"][role="textbox"]');
    if (!campo) throw new Error(`WhatsApp cambió su pantalla de alta. Busca manualmente +${numero} en «${nombre}». No se ha añadido a nadie.`);
    escribirBusqueda(campo, `+${numero}`);
    // Solo preseleccionar cuando el teléfono exacto es visible; nunca confirmar el alta.
    const opcion = await hasta(() => [...dialogo.querySelectorAll('[role="listitem"],[role="option"]')].find(e => visible(e) && telefonosEnFila(e).includes(numero)), 2500);
    if (opcion && opcion.getAttribute("aria-selected") !== "true" && !opcion.querySelector('input:checked,[aria-checked="true"]')) opcion.click();
    mensaje(`Alta preparada en «${nombre}» para +${numero}. ${opcion ? "Comprueba el contacto y confirma tú en WhatsApp." : "El número está en la búsqueda. Selecciona el contacto y confirma tú en WhatsApp."}`);
    return true;
  }
  async function ejecutar(tarea) {
    if (ocupado) return;
    if (!datos) { mensaje("Carga primero los datos de AcroStella."); return; }
    ocupado = true; parado = false;
    for (const b of [leer, leerVisual, vincular, importarCSV, importar, actualizar, borrar, selector]) b.disabled = true;
    parar.disabled = false;
    try { const preparado = await tarea(); if (!parado && preparado !== true) mensaje("Lectura terminada. Revisa el informe y las indicaciones de lectura incompleta."); }
    catch (e) { mensaje(e.message); }
    finally { ocupado = false; parar.disabled = true; for (const b of [leer, leerVisual, vincular, importarCSV, importar, actualizar, borrar, selector]) b.disabled = false; }
  }
  vincular.onclick = () => ejecutar(async () => {
    if (!selector.value) { mensaje("Carga los datos de AcroStella primero."); return; }
    if (globalThis.acrostellaExtension?.consultarWhatsApp) { await vincularAbierto(selector.value, await globalThis.acrostellaExtension.consultarWhatsApp("grupo-abierto")); mensaje("Grupo abierto vinculado a la lista seleccionada."); return true; }
    const nombre = nombreChat(); if (!nombre) { mensaje("Abre un grupo de WhatsApp primero."); return; }
    if (Object.entries(config.vinculos).some(([id, n]) => id !== selector.value && n === nombre)) { mensaje("Este WhatsApp ya está vinculado a otra categoría."); return; }
    config.vinculos[selector.value] = nombre; GM_setValue(KEY, config); mostrarVinculo();
  });
  leer.onclick = () => ejecutar(() => capturar(selector.value));
  leerVisual.onclick = () => ejecutar(() => capturarVisual(selector.value));
  // La extensión usa el mismo lector y reglas; solo sustituye el almacenamiento de Tampermonkey.
  if (globalThis.acrostellaExtension) {
    globalThis.acrostellaExtension.comparar = async () => {
      panel.classList.remove("oculto"); botonAbrir.classList.add("oculto");
      if (!datos) { mensaje("Sincroniza primero las matrículas de AcroStella."); return; }
      mostrarInformes(); mensaje("Datos actualizados. Abre el WhatsApp, selecciona su lista de AcroStella y pulsa «Comparar grupo abierto».");
    };
    globalThis.acrostellaExtension.abrir = () => { panel.classList.remove("oculto"); botonAbrir.classList.add("oculto"); };
  }
  estadoDatos(); rellenarGrupos(); mostrarVinculo();
  if (location.origin === APP) {
    for (const e of [selector, etiquetaGrupo, vinculado, controles, propio, propioLabel, csvFila]) e.hidden = true;
    if (new URLSearchParams(location.search).get("sincronizar") === "1") { panel.classList.remove("oculto"); botonAbrir.classList.add("oculto"); sincronizar(); }
  }
})();

}
