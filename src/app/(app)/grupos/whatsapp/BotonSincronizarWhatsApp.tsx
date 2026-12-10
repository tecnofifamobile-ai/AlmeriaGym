"use client";
import { useEffect, useState } from "react";

export function BotonSincronizarWhatsApp() {
  const [estado, setEstado] = useState("");
  const [peticion, setPeticion] = useState<string | null>(null);
  useEffect(() => {
    if (!peticion) return;
    const recibir = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin || event.data?.source !== "acrostella-extension" || event.data.id !== peticion) return;
      setEstado(event.data.ok ? event.data.mensaje : event.data.error || "No se pudo iniciar la sincronización."); setPeticion(null);
    };
    window.addEventListener("message", recibir);
    const tiempo = window.setTimeout(() => { setEstado("La extensión no respondió. Recarga la página y comprueba que está activada."); setPeticion(null); }, 15000);
    window.postMessage({ source: "acrostella-web", tipo: "sincronizar", id: peticion }, window.location.origin);
    return () => { window.removeEventListener("message", recibir); window.clearTimeout(tiempo); };
  }, [peticion]);
  return <div className="space-y-3">
    <button type="button" className="primary-action" disabled={!!peticion} onClick={() => {
      if (!document.documentElement.dataset.acrostellaExtension) { setEstado("Carga la extensión local en Chrome y recarga esta página para conectarla."); return; }
      setEstado("Abriendo la sincronización…"); setPeticion(crypto.randomUUID());
    }}>{peticion ? "Conectando…" : "Sincronizar WhatsApp"}</button>
    {estado && <p role="status" className="text-sm text-slate-600">{estado}</p>}
  </div>;
}
