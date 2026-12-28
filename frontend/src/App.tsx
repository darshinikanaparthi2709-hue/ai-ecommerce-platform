import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { ShoppingBag, Search, Sparkles, ShoppingCart, ShieldCheck, Moon, Sun, LogOut, Trash2 } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5005/api/v1';
const api = axios.create({ baseURL: API });
api.interceptors.request.use((c) => { const t = localStorage.getItem('nc_token'); if (t) c.headers.Authorization = `Bearer ${t}`; return c; });

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('nc_theme') === 'dark');
  const [token, setToken] = useState(() => localStorage.getItem('nc_token') || '');
  const [products, setProducts] = useState<any[]>([]);
  const [cart, setCart] = useState<Array<{ product: any; qty: number }>>([]);
  const [recs, setRecs] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [shippingAddr, setShippingAddr] = useState('221B Tech Park, Bengaluru');
  const [msg, setMsg] = useState('');
  const [authModal, setAuthModal] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('nc_theme', dark ? 'dark' : 'light'); }, [dark]);
  const loadProducts = () => api.get('/products', { params: { search: search || undefined } }).then((r) => setProducts(r.data.data || [])).catch(() => {});
  const loadAuthData = () => {
    if (!token) return;
    api.get('/recommendations').then((r) => setRecs(r.data.data || [])).catch(() => {});
    api.get('/orders').then((r) => setOrders(r.data.data || [])).catch(() => {});
  };
  useEffect(() => { loadProducts(); }, [search]);
  useEffect(() => { loadAuthData(); }, [token]);

  const addToCart = (product: any) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) { const cp = [...prev]; cp[idx] = { ...cp[idx], qty: cp[idx].qty + 1 }; return cp; }
      return [...prev, { product, qty: 1 }];
    });
    setMsg(`Added ${product.name} to cart.`);
  };

  const checkout = async () => {
    if (!token) { setAuthModal(true); return; }
    try {
      await api.post('/checkout', { shippingAddr, items: cart.map((c) => ({ productId: c.product.id, quantity: c.qty })) });
      setCart([]); setMsg('Order placed in TEST_MODE (no real card charged or stored)!'); loadAuthData(); loadProducts();
    } catch (e) { setMsg(axios.isAxiosError(e) ? e.response?.data?.message || 'Checkout failed' : 'Checkout failed'); }
  };

  const total = cart.reduce((s, c) => s + Number(c.product.price) * c.qty, 0);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-6 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center gap-2.5"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600 text-white"><ShoppingBag className="h-5 w-5" /></div><span className="font-extrabold">NovaCart AI</span></div>
        <div className="flex items-center gap-2">
          <button onClick={() => setDark(!dark)} className="rounded-xl border border-slate-200 p-2 dark:border-slate-700">{dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
          {token ? <button onClick={() => { localStorage.removeItem('nc_token'); setToken(''); }} className="rounded-xl border border-slate-200 p-2 dark:border-slate-700"><LogOut className="h-4 w-4" /></button>
            : <button onClick={() => setAuthModal(true)} className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white">Sign In</button>}
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-6 p-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search catalogue..." className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm dark:border-slate-800 dark:bg-slate-900" />
          </div>
          {msg && <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">{msg}</div>}
          <div className="grid gap-4 sm:grid-cols-2">
            {products.map((p) => (
              <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="font-bold">{p.name}</h3>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{p.description}</p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-lg font-extrabold">${Number(p.price).toFixed(2)}</span>
                  <button onClick={() => addToCart(p)} disabled={p.stockQty <= 0} className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40">
                    {p.stockQty > 0 ? 'Add to Cart' : 'Out of Stock'}
                  </button>
                </div>
              </div>
            ))}
          </div>
          {recs.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 flex items-center gap-2 font-bold"><Sparkles className="h-4 w-4 text-rose-500" />Recommended For You</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {recs.slice(0, 3).map((r) => <div key={r.id} className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800"><b>{r.name}</b><p className="text-slate-500">Affinity Score {r.score}</p></div>)}
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 flex items-center gap-2 font-bold"><ShoppingCart className="h-4 w-4" />Cart ({cart.length})</h2>
            <div className="space-y-2">
              {cart.map((c) => (
                <div key={c.product.id} className="flex items-center justify-between text-sm">
                  <span>{c.product.name} × {c.qty}</span>
                  <button onClick={() => setCart((p) => p.filter((x) => x.product.id !== c.product.id))} className="text-slate-400 hover:text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
              {cart.length === 0 && <p className="text-xs text-slate-500">Your cart is empty.</p>}
            </div>
            <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
              <input value={shippingAddr} onChange={(e) => setShippingAddr(e.target.value)} placeholder="Shipping address" className="mb-3 w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2 text-xs dark:border-slate-700" />
              <div className="mb-3 flex justify-between font-bold"><span>Total</span><span>${total.toFixed(2)}</span></div>
              <button disabled={cart.length === 0} onClick={checkout} className="w-full rounded-xl bg-rose-600 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-40">Checkout (Test Mode)</button>
              <p className="mt-2 flex items-center justify-center gap-1 text-[11px] text-slate-500"><ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />Never stores raw card details</p>
            </div>
          </div>

          {orders.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-2 text-sm font-bold">Recent Orders</h2>
              {orders.slice(0, 3).map((o) => <div key={o.id} className="border-t border-slate-100 py-2 text-xs dark:border-slate-800"><b>${Number(o.totalAmount).toFixed(2)}</b> · {o.status}</div>)}
            </div>
          )}
        </aside>
      </main>

      {authModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={async (e) => { e.preventDefault(); const r = await api.post('/auth/login', { email, password }); localStorage.setItem('nc_token', r.data.data.token); setToken(r.data.data.token); setAuthModal(false); }} className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-6 dark:bg-slate-900">
            <h2 className="text-lg font-bold">Sign in to checkout</h2>
            <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-slate-700" />
            <input required type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-slate-700" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setAuthModal(false)} className="flex-1 rounded-xl border py-2 text-sm">Cancel</button>
              <button className="flex-1 rounded-xl bg-rose-600 py-2 text-sm font-semibold text-white">Sign In</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
