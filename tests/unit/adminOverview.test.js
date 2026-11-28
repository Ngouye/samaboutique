import { describe, expect, it } from 'vitest';
import { activityFeed, basketBuckets, dailyActivity, flowSummary, hourGrid, paymentShares, timeAgo } from '../../src/utils/adminOverview';

const NOW = Date.parse('2026-11-28T15:00:00Z');
const H = 3600e3;
const order = (hoursAgo, extra = {}) => ({ id: `o${hoursAgo}`, created_at: new Date(NOW - hoursAgo * H).toISOString(), status: 'PENDING', total_amount_fcfa: 10000, ...extra });

describe("vue d'ensemble de l'administration", () => {
  it('compte les commandes, les livraisons et le CA jour par jour (heure de Dakar = UTC)', () => {
    const orders = [
      order(1),
      order(2, { status: 'DELIVERED', delivered_at: new Date(NOW - 1 * H).toISOString(), total_amount_fcfa: 12000 }),
      order(30, { status: 'DELIVERED', delivered_at: new Date(NOW - 2 * H).toISOString(), total_amount_fcfa: 8000 }),
    ];
    const days = dailyActivity({ orders, days: 3, now: NOW });
    expect(days.map((d) => d.day)).toEqual(['2026-11-26', '2026-11-27', '2026-11-28']);
    expect(days[2]).toMatchObject({ orders: 2, delivered: 2, revenue: 20000 });
    expect(days[1]).toMatchObject({ orders: 1, delivered: 0, revenue: 0 });
  });

  it('se rabat sur la série de la plateforme sans les commandes', () => {
    const series = [{ day: '2026-11-28', orders_count: 4, delivered_revenue_fcfa: 50000 }];
    const days = dailyActivity({ orders: null, series, days: 2, now: NOW });
    expect(days[1]).toMatchObject({ orders: 4, revenue: 50000, delivered: null });
  });

  it('compare la période à la précédente et regroupe par semaine au-delà de 31 jours', () => {
    const daily = Array.from({ length: 14 }, (_, i) => ({ day: `2026-11-${String(15 + i).padStart(2, '0')}`, orders: i < 7 ? 1 : 2, delivered: 1, revenue: i < 7 ? 1000 : 3000, newMerchants: 0 }));
    const flow = flowSummary(daily, 7);
    expect(flow.buckets).toHaveLength(7);
    expect(flow.orders).toBe(14);
    expect(flow.deltas.orders).toBe(1); // +100 %
    expect(flow.basket).toBe(3000);
    const long = Array.from({ length: 180 }, (_, i) => ({ day: new Date(NOW - (179 - i) * 864e5).toISOString().slice(0, 10), orders: 1, delivered: null, revenue: 0, newMerchants: 0 }));
    const weekly = flowSummary(long, 90);
    expect(weekly.buckets.length).toBe(13);
    expect(weekly.buckets.reduce((s, b) => s + b.orders, 0)).toBe(90);
    expect(weekly.basket).toBeNull();
  });

  it('place chaque commande sur son jour de la semaine et son heure', () => {
    // 28/11/2026 est un samedi ; 15 h UTC
    const { grid, max, peak } = hourGrid([order(0), order(0), order(24)], 7, NOW);
    expect(grid[5][15]).toBe(2); // samedi 15 h
    expect(grid[4][15]).toBe(1); // vendredi 15 h
    expect(max).toBe(2);
    expect(peak).toEqual({ day: 5, hour: 15, value: 2 });
  });

  it('range les paniers par tranche et par mode de paiement', () => {
    const rows = basketBuckets([
      { total_amount_fcfa: 3000, payment_method: 'ON_DELIVERY' },
      { total_amount_fcfa: 5000, payment_method: 'MOBILE_MONEY' },
      { total_amount_fcfa: 70000, payment_method: 'ON_DELIVERY' },
    ]);
    expect(rows[0]).toMatchObject({ cod: 1, online: 0 });
    expect(rows[1]).toMatchObject({ cod: 0, online: 1 });
    expect(rows[4]).toMatchObject({ cod: 1, online: 0 });
  });

  it('garde les 3 moyens de paiement principaux et regroupe le reste', () => {
    const orders = [
      ...Array(5).fill({ payment_method: 'ON_DELIVERY' }),
      ...Array(3).fill({ payment_method: 'MOBILE_MONEY', payment_channel: 'wave' }),
      ...Array(2).fill({ payment_method: 'MOBILE_MONEY', payment_channel: 'orange_money' }),
      { payment_method: 'MOBILE_MONEY', payment_channel: 'free_money' },
      { payment_method: 'MOBILE_MONEY', payment_channel: 'wizall' },
    ];
    const shares = paymentShares(orders);
    expect(shares.map((s) => s.label)).toEqual(['À la livraison', 'Wave', 'Orange Money', 'Autres']);
    expect(shares[3]).toMatchObject({ value: 2, other: true });
  });

  it("trie l'activité récente du plus récent au plus ancien", () => {
    const feed = activityFeed({
      orders: [order(5, { status: 'DELIVERED', delivered_at: new Date(NOW - 1 * H).toISOString(), shop_name: 'Chez Awa' })],
      merchants: [{ id: 'm1', shop_name: 'Tech Plateau', created_at: new Date(NOW - 3 * H).toISOString() }],
      reviews: [{ id: 'r1', rating: 1, created_at: new Date(NOW - 2 * H).toISOString(), product_name: 'Sac' }],
    }, 10);
    expect(feed.map((e) => e.kind)).toEqual(['delivered', 'bad-review', 'shop', 'order']);
  });

  it('écrit le temps écoulé en français', () => {
    expect(timeAgo(NOW - 20e3, NOW)).toBe("à l'instant");
    expect(timeAgo(NOW - 5 * 60e3, NOW)).toBe('il y a 5 min');
    expect(timeAgo(NOW - 3 * H, NOW)).toBe('il y a 3 h');
    expect(timeAgo(NOW - 30 * H, NOW)).toBe('hier');
    expect(timeAgo(NOW - 80 * H, NOW)).toBe('il y a 3 j');
  });
});
