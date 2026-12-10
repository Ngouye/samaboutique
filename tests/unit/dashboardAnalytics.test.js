// Tableau de bord marchand : ventes réparties par moyen de paiement (courbe « Aperçu des performances »).
import { describe, it, expect } from 'vitest';
import { computeAnalytics, payGroupOf, PAY_GROUPS } from '../../src/components/dashboard/analytics';

const NOW = new Date('2026-12-10T15:00:00');
const at = (daysAgo, hour = 10) => {
  const d = new Date(NOW);
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};
const order = (extra) => ({ id: Math.random().toString(16), status: 'DELIVERED', total_amount_fcfa: 10000, created_at: at(1), delivered_at: at(1, 12), cart_items: [], ...extra });

describe('Moyen de paiement d’une commande', () => {
  it('Wave et Orange Money à part, acompte et espèces ensemble', () => {
    expect(payGroupOf({ payment_method: 'MOBILE_MONEY', payment_channel: 'wave' })).toBe('wave');
    expect(payGroupOf({ payment_method: 'MOBILE_MONEY', payment_channel: 'orange_money' })).toBe('orange_money');
    expect(payGroupOf({ payment_method: 'ON_DELIVERY' })).toBe('cash');
    expect(payGroupOf({ payment_method: 'DEPOSIT', payment_channel: 'wave' })).toBe('cash');
    expect(payGroupOf({ payment_method: 'MOBILE_MONEY', payment_channel: 'free_money' })).toBe('other');
    expect(payGroupOf({ payment_method: 'MOBILE_MONEY' })).toBe('other');
    expect(payGroupOf({})).toBe('cash');
  });
});

describe('Chiffre d’affaires par moyen de paiement', () => {
  it('ne compte que les commandes livrées de la période, au jour de la livraison', () => {
    const orders = [
      order({ payment_method: 'MOBILE_MONEY', payment_channel: 'wave', total_amount_fcfa: 12000 }),
      order({ payment_method: 'MOBILE_MONEY', payment_channel: 'orange_money', total_amount_fcfa: 8000 }),
      order({ payment_method: 'ON_DELIVERY', total_amount_fcfa: 5000 }),
      order({ payment_method: 'DEPOSIT', total_amount_fcfa: 3000 }),
      order({ payment_method: 'ON_DELIVERY', total_amount_fcfa: 99000, status: 'CANCELLED' }),
      order({ payment_method: 'ON_DELIVERY', total_amount_fcfa: 77000, created_at: at(20), delivered_at: at(20, 12) }),
    ];
    const a = computeAnalytics(orders, [], 7, NOW);
    expect(a.payTotals).toEqual({ payWave: 12000, payOrange: 8000, payCash: 8000, payOther: 0 });
    const total = PAY_GROUPS.reduce((n, g) => n + a.payTotals[g.key], 0);
    expect(total).toBe(a.revenue);
    const yesterday = a.series[a.series.length - 2];
    expect(yesterday.payWave).toBe(12000);
    expect(yesterday.revenue).toBe(28000);
  });
});
