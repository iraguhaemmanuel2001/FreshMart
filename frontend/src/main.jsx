import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

function App() {
  const [products, setProducts] = useState([]);
  const [branches, setBranches] = useState([]);
  const [reports, setReports] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      setError('');
      const [p, b, r] = await Promise.all([
        fetch('/api/products'), fetch('/api/branches'), fetch('/api/reports/daily-sales')
      ]);
      if (![p,b,r].every(x => x.ok)) throw new Error('API request failed. Check that the backend and database are running.');
      setProducts(await p.json()); setBranches(await b.json()); setReports(await r.json());
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const totalStock = products.reduce((sum, p) => sum + Number(p.stock), 0);
  const totalSales = reports.reduce((sum, r) => sum + Number(r.total_sales), 0);

  return <main>
    <header><div><div className="eyebrow">SUPERMARKET OPERATIONS</div><h1>FreshMart</h1><p>Management dashboard · Kigali, Rwanda</p></div><button onClick={load}>Refresh data</button></header>
    {error && <div className="alert">{error}</div>}
    <section className="metrics">
      <article><span>Products</span><strong>{products.length}</strong></article>
      <article><span>Total stock units</span><strong>{totalStock}</strong></article>
      <article><span>Branches</span><strong>{branches.length}</strong></article>
      <article><span>Today's sales</span><strong>{totalSales.toLocaleString()} RWF</strong></article>
    </section>
    <section className="panel"><div className="section-head"><div><h2>Product inventory</h2><p>Stock overview across FreshMart branches</p></div><span className="pill">LIVE API</span></div>
      {loading ? <p>Loading data...</p> : <div className="table-wrap"><table><thead><tr><th>SKU</th><th>Product</th><th>Category</th><th>Branch</th><th>Price (RWF)</th><th>Stock</th></tr></thead>
      <tbody>{products.map(p => <tr key={p.id}><td>{p.sku}</td><td>{p.name}</td><td>{p.category}</td><td>{p.branch_name || '—'}</td><td>{Number(p.price).toLocaleString()}</td><td><span className={p.stock < 10 ? 'low' : 'stock'}>{p.stock}</span></td></tr>)}</tbody></table></div>}
    </section>
    <section className="panel"><h2>Daily sales by branch</h2><div className="branch-grid">{reports.map(r => <article key={r.branch}><h3>{r.branch}</h3><strong>{Number(r.total_sales).toLocaleString()} RWF</strong><p>{r.transactions} transactions</p></article>)}</div></section>
    <footer>FreshMart · Three-branch supermarket demo · API-powered dashboard</footer>
  </main>;
}
createRoot(document.getElementById('root')).render(<App />);
