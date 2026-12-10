import type { PanelSnapshot, VerificationPlan, WhatsAppCategory } from './panel-types';

// Display only. No fingerprint/UUID: this can never authorize a worker operation.
export function cachedPreview(snapshot:PanelSnapshot,category:WhatsAppCategory):VerificationPlan | undefined {
  const report=snapshot.reports[category];
  if(!report) return;
  return {id:'cached:'+category,category,requestedAt:report.fecha,status:'loading',readingAt:Date.parse(report.whatsappAt || report.fecha),
    block:'Comprobando la propuesta en Google Cloud. Se muestran los datos guardados; las retiradas aún no están habilitadas.',
    additions:(report.faltan || []).filter(c=>!c.comun).map(c=>({phone:c.telefono,status:'propuesto',manual:c.reincorporacionManual,reason:snapshot.status.pending.find(j=>j.key===`${category}:${c.telefono}`)?.reason})),
    jobs:report.extras.filter(c=>!c.comun && !c.retiradaBloqueada).map(c=>({phone:c.telefono,status:'propuesto',reason:'Identifica a este contacto antes de retirarlo; puede ser otro tutor.'})),
    preserved:report.extras.filter(c=>c.retiradaBloqueada).map(c=>({phone:c.telefono,reason:c.retiradaBloqueada!})),removalLimit:0};
}
