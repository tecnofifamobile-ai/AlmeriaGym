/* global chrome */
"use strict";
const APP = "https://almeriagym.example.invalid";
const WA = "https://web.whatsapp.com/";

function origenPermitido(url) {
  try { return [APP, new URL(WA).origin].includes(new URL(url).origin); }
  catch { return false; }
}

async function sincronizar(nombres = false) {
  const { sincronizacion } = await chrome.storage.session.get("sincronizacion");
  if (sincronizacion && Date.now() - sincronizacion.fecha < 60000) throw new Error("Ya hay una sincronización en curso. Espera a que termine.");
  const tabs = await chrome.tabs.query({ url: `${WA}*` });
  const whatsapp = tabs.find(t => t.active) || tabs[0] || await chrome.tabs.create({ url: WA, active: false });
  const token = crypto.randomUUID();
  await chrome.storage.session.set({ sincronizacion: { whatsappId: whatsapp.id, token, fecha: Date.now() } });
  try {
    await chrome.tabs.create({ url: `${APP}/grupos/whatsapp?sincronizar=1&extension=1&syncid=${token}&nombres=${nombres ? 1 : 0}`, active: true });
  } catch (error) { await chrome.storage.session.remove("sincronizacion"); throw error; }
  return { ok: true, mensaje: "Consultando AcroStella. Inicia sesión si hace falta; después abre el WhatsApp, selecciona su lista y pulsa Comparar grupo abierto." };
}

async function datosSincronizados(sender) {
  const url = new URL(sender.url);
  const { sincronizacion } = await chrome.storage.session.get("sincronizacion");
  if (!sincronizacion || url.origin !== APP || url.pathname !== "/grupos/whatsapp" || url.searchParams.get("syncid") !== sincronizacion.token) return { ok: false };
  const whatsapp = await chrome.tabs.get(sincronizacion.whatsappId);
  if (!whatsapp.url?.startsWith(WA)) throw new Error("La pestaña de WhatsApp ya no está abierta. Vuelve a sincronizar.");
  await chrome.tabs.update(whatsapp.id, { active: true });
  await chrome.windows.update(whatsapp.windowId, { focused: true });
  let recibido = false;
  for (let intento = 0; intento < 15 && !recibido; intento++) {
    try { const respuesta = await chrome.tabs.sendMessage(whatsapp.id, { tipo: "comparar-grupos" }); recibido = respuesta?.ok === true; }
    catch { /* WhatsApp o el lector aún están cargando. */ }
    if (!recibido) await new Promise(resolve => setTimeout(resolve, 500));
  }
  await chrome.storage.session.remove("sincronizacion");
  if (!recibido) throw new Error("Recarga WhatsApp Web y abre el panel AcroStella para leer los grupos.");
  return { ok: true };
}

chrome.runtime.onMessage.addListener((mensaje, sender, responder) => {
  if (!sender.tab || !origenPermitido(sender.url)) return false;
  let tarea;
  if (mensaje?.tipo === "sincronizar") tarea = () => sincronizar(mensaje.nombres === true);
  else if (mensaje?.tipo === "datos-sincronizados") tarea = () => datosSincronizados(sender);
  else return false;
  tarea().then(responder).catch(error => responder({ ok: false, error: error.message }));
  return true;
});
chrome.action.onClicked.addListener(() => sincronizar(true).catch(() => chrome.tabs.create({ url: `${APP}/grupos/whatsapp` })));
