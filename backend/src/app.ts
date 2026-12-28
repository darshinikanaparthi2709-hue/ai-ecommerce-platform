import crypto from 'crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

dotenv.config();
const PORT = Number(process.env.PORT || 5005);
const SECRET = process.env.JWT_ACCESS_SECRET || 'dev-novacart-secret';
const prisma = new PrismaClient();
export const app = express();
app.use(helmet());
app.use(cors({ origin: (process.env.CORS_ORIGIN || 'http://localhost:5177').split(','), credentials: true }));
app.use(express.json());

export function recommendProducts(
  historyTags: string[],
  candidates: Array<{ id: string; name: string; tags: string[]; ratingAvg: number; stockQty: number }>,
  excludeIds: Set<string>,
) {
  const tagFreq = new Map<string, number>();
  for (const t of historyTags) tagFreq.set(t.toLowerCase(), (tagFreq.get(t.toLowerCase()) ?? 0) + 1);
  return candidates
    .filter((c) => c.stockQty > 0 && !excludeIds.has(c.id))
    .map((c) => {
      const affinity = c.tags.reduce((s, t) => s + (tagFreq.get(t.toLowerCase()) ?? 0), 0);
      return { ...c, score: Number((affinity * 2 + c.ratingAvg * 0.6).toFixed(2)) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
}

const auth = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) { res.status(401).json({ success: false, message: 'Unauthorized' }); return; }
  try { (req as any).user = jwt.verify(h.slice(7), SECRET); next(); }
  catch { res.status(401).json({ success: false, message: 'Invalid token' }); }
};

app.get('/api/v1/health', async (_req, res) => {
  let db = 'disconnected';
  try { await prisma.$queryRaw`SELECT 1`; db = 'connected'; } catch {}
  res.json({ success: true, service: 'novacart-backend', status: 'ok', database: db, paymentMode: 'TEST_MODE' });
});

app.post('/api/v1/auth/register', async (req, res) => {
  const d = z.object({ email: z.string().email(), password: z.string().min(8), fullName: z.string().min(2) }).parse(req.body);
  const exists = await prisma.user.findUnique({ where: { email: d.email } });
  if (exists) { res.status(409).json({ success: false, message: 'Email exists' }); return; }
  const user = await prisma.user.create({ data: { email: d.email, passwordHash: await bcrypt.hash(d.password, 10), fullName: d.fullName } });
  res.status(201).json({ success: true, data: { token: jwt.sign({ sub: user.id, role: user.role, email: user.email }, SECRET, { expiresIn: '24h' }), user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role } } });
});

app.post('/api/v1/auth/login', async (req, res) => {
  const d = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: d.email } });
  if (!user || !(await bcrypt.compare(d.password, user.passwordHash))) { res.status(401).json({ success: false, message: 'Invalid credentials' }); return; }
  res.json({ success: true, data: { token: jwt.sign({ sub: user.id, role: user.role, email: user.email }, SECRET, { expiresIn: '24h' }), user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role } } });
});

app.get('/api/v1/products', async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const products = await prisma.product.findMany({
    where: { isActive: true, ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}) },
    include: { category: true, _count: { select: { reviews: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: products });
});

app.post('/api/v1/products', auth, async (req, res) => {
  if ((req as any).user.role !== 'ADMIN') { res.status(403).json({ success: false, message: 'Admin only' }); return; }
  const d = z.object({ name: z.string().min(2), description: z.string().min(5), price: z.number().nonnegative(), stockQty: z.number().int().min(0), tags: z.array(z.string()).default([]) }).parse(req.body);
  res.status(201).json({ success: true, data: await prisma.product.create({ data: d }) });
});

app.get('/api/v1/recommendations', auth, async (req, res) => {
  const userId = (req as any).user.sub as string;
  const [orders, allProducts] = await Promise.all([
    prisma.order.findMany({ where: { userId }, include: { items: { include: { product: true } } } }),
    prisma.product.findMany({ where: { isActive: true } }),
  ]);
  const excludeIds = new Set<string>();
  const tags: string[] = [];
  for (const o of orders) for (const i of o.items) { excludeIds.add(i.productId); tags.push(...((i.product.tags as string[]) || [])); }
  const recs = recommendProducts(tags, allProducts.map((p) => ({ id: p.id, name: p.name, tags: (p.tags as string[]) || [], ratingAvg: Number(p.ratingAvg), stockQty: p.stockQty })), excludeIds);
  res.json({ success: true, data: recs, engineUsed: 'engine:tag-affinity-recommender-v1' });
});

app.post('/api/v1/checkout', auth, async (req, res) => {
  const userId = (req as any).user.sub as string;
  const d = z.object({ shippingAddr: z.string().min(5), items: z.array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1) })).min(1) }).parse(req.body);
  // Test-mode payment only — never accepts or stores raw card details
  const result = await prisma.$transaction(async (tx) => {
    let total = 0;
    const orderLines: Array<{ productId: string; quantity: number; unitPrice: number }> = [];
    for (const item of d.items) {
      const p = await tx.product.findUnique({ where: { id: item.productId } });
      if (!p || p.stockQty < item.quantity) throw new Error(`Insufficient stock for ${p?.name || 'product'}`);
      await tx.product.update({ where: { id: p.id }, data: { stockQty: { decrement: item.quantity } } });
      const unitPrice = Number(p.price);
      total += unitPrice * item.quantity;
      orderLines.push({ productId: p.id, quantity: item.quantity, unitPrice });
    }
    const order = await tx.order.create({
      data: {
        userId,
        totalAmount: total,
        shippingAddr: d.shippingAddr,
        items: { create: orderLines },
        payment: { create: { provider: 'TEST_MODE', paymentRef: `test_${crypto.randomBytes(8).toString('hex')}`, amount: total, status: 'SUCCEEDED' } },
      },
      include: { items: true, payment: true },
    });
    return order;
  });
  res.status(201).json({ success: true, data: result });
});

app.get('/api/v1/orders', auth, async (req, res) => {
  const userId = (req as any).user.sub as string;
  const orders = await prisma.order.findMany({ where: { userId }, include: { items: { include: { product: true } }, payment: true }, orderBy: { createdAt: 'desc' } });
  res.json({ success: true, data: orders });
});

if (process.env.NODE_ENV !== 'test') app.listen(PORT, () => console.log(`NovaCart API on :${PORT}`));
