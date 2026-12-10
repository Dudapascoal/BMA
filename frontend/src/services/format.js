const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const percentage = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 2 });
export const formatNumber = (value) => (value == null ? '—' : number.format(Number(value)));
export const formatMoney = (value) => (value == null ? '—' : money.format(Number(value)));
export const formatPercent = (value) => (value == null ? '—' : percentage.format(Number(value)));
export const formatCompact = (value) => compact.format(Number(value));
export const formatDate = (value) =>
  /^\d{4}-\d{2}-\d{2}/.test(value || '') ? value.slice(0, 10).split('-').reverse().join('/') : '—';
export const normalize = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export const isCritical = (item) =>
  normalize(item.classificacaoGiro) === 'slow_moving' ||
  Number(item.diasSemMovimento) >= 90 ||
  Number(item.nivelObsolescenciaPct) >= 50;
export const formatPlanCode = (plan) =>
  plan.id.startsWith('demo-')
    ? 'PA-' + plan.id.slice(5).padStart(3, '0')
    : 'PA-' + plan.id.replace('plano:', '').slice(0, 6).toUpperCase();
