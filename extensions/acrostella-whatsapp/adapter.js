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
