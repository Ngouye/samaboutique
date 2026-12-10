// Recherche de l'en-tête du tableau de bord marchand.
import { describe, it, expect } from 'vitest';
import { matchOrders, matchProducts } from '../../src/utils/dashboardSearch';

const ORDERS = [
  { id: 'a4f2c3d4-0000-4000-8000-000000000000', customer_name: 'Fatou Diop', customer_phone: '+221 77 123 45 10', delivery_zone: 'Dakar Plateau / Médina' },
  { id: 'b1c2d3e4-0000-4000-8000-000000000001', customer_name: 'Ibrahima Fall', customer_phone: '+221781112233', delivery_zone: 'Pikine' },
];
const PRODUCTS = [
  { id: 'p1', name: 'Robe wax Teranga', category: 'Vêtements', tags: ['cérémonie'] },
  { id: 'p2', name: 'Sac cabas tressé', category: 'Accessoires', tags: [] },
];

describe('Recherche de commandes', () => {
  it('par nom du client, sans accents ni majuscules', () => {
    expect(matchOrders(ORDERS, 'fatou').map((o) => o.customer_name)).toEqual(['Fatou Diop']);
    expect(matchOrders(ORDERS, 'medina')).toHaveLength(1);
  });
  it('par téléphone, quels que soient les espaces', () => {
    expect(matchOrders(ORDERS, '77 123 45').map((o) => o.customer_name)).toEqual(['Fatou Diop']);
    expect(matchOrders(ORDERS, '1112233').map((o) => o.customer_name)).toEqual(['Ibrahima Fall']);
  });
  it('par numéro de commande, avec ou sans #', () => {
    expect(matchOrders(ORDERS, '#B1C2').map((o) => o.customer_name)).toEqual(['Ibrahima Fall']);
    expect(matchOrders(ORDERS, 'a4f2c3')).toHaveLength(1);
  });
  it('rien avant deux caractères', () => {
    expect(matchOrders(ORDERS, 'f')).toEqual([]);
    expect(matchOrders(ORDERS, '  ')).toEqual([]);
  });
});

describe('Recherche de produits', () => {
  it('par nom, catégorie ou mot-clé', () => {
    expect(matchProducts(PRODUCTS, 'tresse').map((p) => p.id)).toEqual(['p2']);
    expect(matchProducts(PRODUCTS, 'vetements').map((p) => p.id)).toEqual(['p1']);
    expect(matchProducts(PRODUCTS, 'ceremonie').map((p) => p.id)).toEqual(['p1']);
    expect(matchProducts(PRODUCTS, 'x')).toEqual([]);
  });
});
