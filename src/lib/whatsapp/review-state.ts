import type { PanelSnapshot, VerificationPlan, WhatsAppCategory } from './panel-types';

export function reviewTiming(plan:VerificationPlan | undefined,now:number) {
  const loading=!plan || plan.status==='loading';
  const expired=Boolean(plan?.expiresAt && plan.expiresAt<=now);
  const readingAt=plan?.readingAt;
  const stale=!loading && (typeof readingAt!=='number' || !Number.isFinite(readingAt) || now-readingAt>300000 || readingAt>now+60000);
  return {loading,expired,stale,remainingMinutes:plan?.expiresAt?Math.max(0,Math.ceil((plan.expiresAt-now)/60000)):undefined};
}

// Refresh display-only status without changing immutable manual-return eligibility
// or the authorization fingerprint. Present contacts disappear from the list.
export function currentAdditions(plan:VerificationPlan,snapshot:PanelSnapshot,category:WhatsAppCategory) {
  const present=new Set(snapshot.reports[category]?.presentes.map(c=>c.telefono));
  return (plan.additions || []).filter(j=>!present.has(j.phone)).map(j=>({...j,
    reason:snapshot.status.pending.find(p=>p.key===`${category}:${j.phone}`)?.reason || j.reason}));
}
