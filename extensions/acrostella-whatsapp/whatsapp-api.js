// Puente de lectura en el contexto de WhatsApp. No expone operaciones de alta o retirada.
(function () {
  "use strict";
  const wid = valor => typeof valor === "string" ? valor : valor?._serialized || (valor?.user && valor?.server ? `${valor.user}@${valor.server}` : "");
  const telefonoWid = valor => {
    const coincidencia = wid(valor).match(/^(\d{8,15})@(c\.us|s\.whatsapp\.net)$/);
    return coincidencia?.[1] || null; // Un @lid es un identificador; nunca un teléfono.
  };
  function grupoAbierto(api) {
    const chat = api.chat.getActiveChat(), id = wid(chat?.id);
    if (!id.endsWith("@g.us")) throw new Error("Abre un grupo de WhatsApp, no un chat individual.");
    return { id, nombre: String(chat.groupMetadata?.subject || chat.formattedTitle || chat.name || "").slice(0, 200) };
  }
  async function leerGrupo(api, peticion = {}) {
    const abierto = grupoAbierto(api);
    if (peticion.grupoId && abierto.id !== peticion.grupoId) throw new Error("El grupo abierto no es el WhatsApp vinculado a esta lista de AcroStella.");
    const participantes = await api.group.getParticipants(abierto.id);
    const chat = await api.chat.get(abierto.id);
    if (!Array.isArray(participantes) || participantes.length > 5000) throw new Error("WhatsApp no devolvió una lista de participantes válida.");
    const total = Number(chat?.groupMetadata?.size);
    const contactos = [], pendientes = [], unicos = new Set();
    for (let inicio = 0; inicio < participantes.length; inicio += 4) {
      if (grupoAbierto(api).id !== abierto.id) throw new Error("Cambiaste de chat durante la lectura. Vuelve al grupo y repite la comparación.");
      const bloque = await Promise.all(participantes.slice(inicio, inicio + 4).map(async participante => {
        const id = wid(participante.id);
        let telefono = telefonoWid(participante.id), contacto = participante.contact;
        if (!telefono && id.endsWith("@lid")) {
          try { const entrada = await api.contact.getPnLidEntry(id); telefono = telefonoWid(entrada.phoneNumber); contacto = entrada.contact || contacto; }
          catch { /* Mantener sin resolver; no inventar un teléfono a partir del LID. */ }
        }
        if (!contacto && telefono) {
          try { contacto = await api.contact.get(`${telefono}@c.us`); } catch { /* El nombre es opcional. */ }
        }
        const nombre = String(contacto?.name || contacto?.pushname || contacto?.verifiedName || "").slice(0, 160);
        return { id, telefono, nombre };
      }));
      for (const contacto of bloque) {
        if (!contacto.telefono) pendientes.push({ id: contacto.id, nombre: contacto.nombre });
        else if (!unicos.has(contacto.telefono)) { unicos.add(contacto.telefono); contactos.push(contacto); }
      }
    }
    if (grupoAbierto(api).id !== abierto.id) throw new Error("Cambiaste de chat durante la lectura. Repite en el grupo correcto.");
    const completa = Number.isInteger(total) && total > 0 && total === participantes.length && contactos.length === total && !pendientes.length;
    return { grupoId: abierto.id, nombre: String(chat?.groupMetadata?.subject || abierto.nombre), telefonos: contactos.map(c => c.telefono), contactos, pendientes, total: Number.isInteger(total) ? total : null, completa, fuente: "WhatsApp JS", fecha: new Date().toISOString(), motivo: completa ? "" : `${contactos.length} teléfonos identificados de ${Number.isInteger(total) ? total : "un total sin verificar"}; ${pendientes.length} participantes sin teléfono resuelto.` };
  }
  if (typeof module === "object" && module.exports) { module.exports = { telefonoWid, grupoAbierto, leerGrupo }; return; }
  if (location.origin !== "https://web.whatsapp.com") return;
  async function conTiempo(tarea) {
    let tiempo;
    try { return await Promise.race([tarea(), new Promise((_resolve, reject) => { tiempo = setTimeout(() => reject(new Error("WhatsApp tardó demasiado en devolver el grupo. Vuelve a comparar.")), 20000); })]); }
    finally { clearTimeout(tiempo); }
  }
  let ocupado = false;
  window.addEventListener("message", async event => {
    const m = event.data;
    if (event.source !== window || event.origin !== location.origin || m?.source !== "acrostella-lector" || typeof m.id !== "string" || !/^[a-z\d-]{1,80}$/i.test(m.id) || !["grupo-abierto", "leer-grupo"].includes(m.tipo)) return;
    if (m.grupoId && (typeof m.grupoId !== "string" || !/^[\d-]+@g\.us$/.test(m.grupoId))) return;
    const responder = valor => window.postMessage({ source: "acrostella-lector-respuesta", id: m.id, ...valor }, location.origin);
    if (ocupado) { responder({ ok: false, error: "Ya hay una lectura de WhatsApp en curso." }); return; }
    ocupado = true;
    try {
      const inicio = Date.now();
      while (!globalThis.WPP?.isReady && Date.now() - inicio < 10000) await new Promise(resolve => setTimeout(resolve, 200));
      if (!globalThis.WPP?.isReady) throw new Error("WhatsApp JS aún no está listo. Espera a que cargue WhatsApp y vuelve a comparar.");
      const datos = m.tipo === "grupo-abierto" ? grupoAbierto(globalThis.WPP) : await conTiempo(() => leerGrupo(globalThis.WPP, m));
      responder({ ok: true, datos });
    } catch (e) { responder({ ok: false, error: e.message || "No se pudo leer este grupo de WhatsApp." }); }
    finally { ocupado = false; }
  });
})();
