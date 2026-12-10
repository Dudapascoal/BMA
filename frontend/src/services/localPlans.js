export const plansStorageKey = 'bma.planos.v1';

export function readPlans() {
  const saved = localStorage.getItem(plansStorageKey);
  if (!saved) return [];
  const plans = JSON.parse(saved);
  if (!Array.isArray(plans)) throw new Error('Os planos salvos não puderam ser lidos.');
  return plans;
}

export function savePlan(plan) {
  const plans = readPlans();
  const entry = { ...plan, atualizadoEm: new Date().toISOString() };
  const next = [entry, ...plans.filter(({ id }) => id !== entry.id)];
  localStorage.setItem(plansStorageKey, JSON.stringify(next));
  return next;
}
