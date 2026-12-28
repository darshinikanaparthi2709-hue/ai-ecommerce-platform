import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, recommendProducts } from '../src/app';

describe('NovaCart AI Backend', () => {
  it('health reports TEST_MODE payment safety', async () => {
    const r = await request(app).get('/api/v1/health');
    expect(r.status).toBe(200);
    expect(r.body.paymentMode).toBe('TEST_MODE');
  });
  it('recommends in-stock unseen products matching user affinity tags', () => {
    const recs = recommendProducts(['wireless', 'audio'], [
      { id: '1', name: 'Studio Headphones', tags: ['wireless', 'audio'], ratingAvg: 4.8, stockQty: 10 },
      { id: '2', name: 'Running Shoes', tags: ['fitness'], ratingAvg: 4.9, stockQty: 5 },
      { id: '3', name: 'Sold Out Earbuds', tags: ['wireless', 'audio'], ratingAvg: 5.0, stockQty: 0 },
    ], new Set());
    expect(recs[0].name).toBe('Studio Headphones');
    expect(recs.some((p) => p.id === '3')).toBe(false);
  });
});
