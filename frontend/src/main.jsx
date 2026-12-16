import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const money = (value) => Number(value || 0).toLocaleString('en-US');

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: options.body ? { 'Content-Type': 'application/json', ...options.headers } : options.headers
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'The request failed.');
  return body;
}

function App() {
  const [view, setView] = useState('dashboard');
  const [products, setProducts] = useState([]);
  const [branches, setBranches] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [sales, setSales] = useState([]);
  const [reports, setReports] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [systemOnline, setSystemOnline] = useState(false);
  const [branchFilter, setBranchFilter] = useState('');
  const [inventorySearch, setInventorySearch] = useState('');
  const [reportDate, setReportDate] = useState('');

  async function load() {
    try {
      setError('');
      const [nextProducts, nextBranches, nextCustomers, nextSuppliers, nextOrders, nextSales, nextReports] =
        await Promise.all([
          api('/api/products'),
          api('/api/branches'),
          api('/api/customers'),
          api('/api/suppliers'),
          api('/api/supplier-orders'),
          api('/api/sales'),
          api('/api/reports/daily-sales')
        ]);
      setProducts(nextProducts);
      setBranches(nextBranches);
      setCustomers(nextCustomers);
      setSuppliers(nextSuppliers);
      setOrders(nextOrders);
      setSales(nextSales);
      setReports(nextReports);
      setSystemOnline(true);
    } catch (e) {
      setError(e.message);
      setSystemOnline(false);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function refreshReports(date = reportDate) {
    setReports(await api(`/api/reports/daily-sales${date ? `?date=${encodeURIComponent(date)}` : ''}`));
  }

  async function run(action, successMessage) {
    try {
      setError('');
      await action();
      setNotice(successMessage);
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  const filteredProducts = useMemo(
    () => products.filter((product) => {
      const matchesBranch = !branchFilter || String(product.branch_id) === branchFilter;
      const query = inventorySearch.trim().toLowerCase();
      const matchesSearch = !query || [product.name, product.sku, product.category, product.branch_name]
        .some((value) => String(value || '').toLowerCase().includes(query));
      return matchesBranch && matchesSearch;
    }),
    [products, branchFilter, inventorySearch]
  );
  const totalStock = products.reduce((sum, product) => sum + Number(product.stock), 0);
  const totalSales = reports.reduce((sum, report) => sum + Number(report.total_sales), 0);

  return (
    <div className="app-shell">
      <aside>
        <div className="brand"><span>FM</span><div><strong>FreshMart</strong><small>Management System</small></div></div>
        <nav>
          {[
            ['dashboard', 'Overview'],
            ['pos', 'Point of sale'],
            ['inventory', 'Inventory'],
            ['suppliers', 'Supplier orders'],
            ['loyalty', 'Loyalty'],
            ['reports', 'Sales reports']
          ].map(([id, label]) => (
            <button key={id} className={view === id ? 'active' : ''} onClick={() => setView(id)}>{label}</button>
          ))}
        </nav>
        <div className="branch-note"><b>3 branches</b><span>Kigali, Rwanda</span></div>
      </aside>

      <main>
        <header>
          <div><p className="eyebrow">SUPERMARKET MANAGEMENT</p><h1>{view === 'dashboard' ? 'Operations overview' : {
            pos: 'Point of sale', inventory: 'Inventory control', suppliers: 'Supplier ordering',
            loyalty: 'Customer loyalty', reports: 'Daily sales reports'
          }[view]}</h1></div>
          <div className="header-actions">
            <span className={`status-pill ${systemOnline ? 'online' : 'offline'}`}>
              <i></i>{systemOnline ? 'System online' : 'System offline'}
            </span>
            <button className="secondary" onClick={load}>Refresh dataS</button>
          </div>
        </header>

        {error && <div className="alert" role="alert">
          <div><strong>Unable to connect to the backend.</strong><span>{error}</span></div>
          <button className="small" onClick={load}>Try again</button>
        </div>}
        {notice && <div className="notice" onClick={() => setNotice('')}>{notice} <span>×</span></div>}

        {loading ? <div className="panel loading">Loading FreshMart data…</div> : (
          <>
            {view === 'dashboard' && <Dashboard products={products} branches={branches} reports={reports}
              totalStock={totalStock} totalSales={totalSales} onOpen={setView} />}
            {view === 'pos' && <Pos branches={branches} products={products} customers={customers} run={run} />}
            {view === 'inventory' && <Inventory branches={branches} products={filteredProducts}
              branchFilter={branchFilter} setBranchFilter={setBranchFilter}
              inventorySearch={inventorySearch} setInventorySearch={setInventorySearch} run={run} />}
            {view === 'suppliers' && <Suppliers branches={branches} suppliers={suppliers}
              products={products} orders={orders} run={run} />}
            {view === 'loyalty' && <Loyalty customers={customers} run={run} />}
            {view === 'reports' && <Reports reports={reports} sales={sales} reportDate={reportDate}
              setReportDate={setReportDate} refreshReports={refreshReports} />}
          </>
        )}
      </main>
    </div>
  );
}

function Dashboard({ products, branches, reports, totalStock, totalSales, onOpen }) {
  const lowStockProducts = products.filter((product) => Number(product.stock) < 10);

  return <>
    <section className="metrics">
      <article><span>Total products</span><strong>{products.length}</strong><small>Across all branches</small></article>
      <article><span>Total stock units</span><strong>{totalStock}</strong><small>Units available</small></article>
      <article><span>Active branches</span><strong>{branches.length}</strong><small>Serving Kigali</small></article>
      <article><span>Today&apos;s sales</span><strong>{money(totalSales)} <em>RWF</em></strong><small>All branches</small></article>
    </section>
    <section className="grid-two">
      <div className="panel">
        <div className="section-head"><div><h2>Branch performance</h2><p>Today&apos;s sales by location</p></div></div>
        <div className="branch-list">{reports.map((report) => <div key={report.branch}>
          <span>{report.branch}</span><b>{money(report.total_sales)} RWF</b><small>{report.transactions} transactions</small>
        </div>)}</div>
      </div>
      <div className="panel action-panel">
        <h2>Quick actions</h2><p>Start a common supermarket workflow.</p>
        <button onClick={() => onOpen('pos')}>New sale</button>
        <button onClick={() => onOpen('inventory')}>Manage stock</button>
        <button onClick={() => onOpen('suppliers')}>Create supplier order</button>
      </div>
    </section>
    <section className="panel">
      <div className="section-head"><div><h2>Low-stock watch</h2><p>Products with fewer than 10 units</p></div>
      <span className="count-badge">{lowStockProducts.length} items</span></div>
      <ProductTable products={lowStockProducts} />
    </section>
  </>;
}

function Pos({ branches, products, customers, run }) {
  const [branchId, setBranchId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [cart, setCart] = useState([]);
  const branchProducts = products.filter((product) => String(product.branch_id) === branchId);
  const total = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

  function addProduct(product) {
    setCart((current) => {
      const existing = current.find((item) => item.product_id === product.id);
      if (existing) return current.map((item) => item.product_id === product.id
        ? { ...item, quantity: Math.min(item.quantity + 1, product.stock) } : item);
      return [...current, { product_id: product.id, name: product.name, price: product.price, quantity: 1, stock: product.stock }];
    });
  }

  function updateQuantity(productId, quantity) {
    setCart((current) => current.map((item) => item.product_id === productId
      ? { ...item, quantity: Math.max(1, Math.min(Number(quantity) || 1, item.stock)) } : item));
  }

  async function checkout() {
    if (!branchId || cart.length === 0) throw new Error('Select a branch and add at least one product.');
    await run(() => api('/api/sales', {
      method: 'POST',
      body: JSON.stringify({
        branch_id: Number(branchId),
        customer_id: customerId ? Number(customerId) : null,
        items: cart.map(({ product_id, quantity }) => ({ product_id, quantity }))
      })
    }), `Sale completed for ${money(total)} RWF.`);
    setCart([]);
  }

  return <section className="pos-layout">
    <div className="panel">
      <div className="section-head"><div><h2>Product selection</h2><p>Choose a branch, then add items to the basket</p></div></div>
      <label>Branch<select value={branchId} onChange={(event) => { setBranchId(event.target.value); setCart([]); }}>
        <option value="">Select branch</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
      </select></label>
      <div className="product-picker">{branchProducts.map((product) => <button key={product.id}
        disabled={Number(product.stock) === 0} onClick={() => addProduct(product)}>
        <span>{product.name}<small>{product.category}</small></span><b>{money(product.price)} RWF</b><em>{product.stock} left</em>
      </button>)}</div>
      {!branchId && <p className="empty">Select a branch to view its products.</p>}
    </div>
    <div className="panel checkout">
      <h2>Current sale</h2>
      <label>Loyalty customer<select value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
        <option value="">Guest checkout</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>
          {customer.full_name} · {customer.loyalty_points} pts
        </option>)}
      </select></label>
      <div className="cart">{cart.map((item) => <div key={item.product_id}>
        <span>{item.name}<small>{money(item.price)} RWF each</small></span>
        <input aria-label={`Quantity for ${item.name}`} type="number" min="1" max={item.stock}
          value={item.quantity} onChange={(event) => updateQuantity(item.product_id, event.target.value)} />
        <b>{money(item.price * item.quantity)}</b>
      </div>)}</div>
      {!cart.length && <p className="empty">The basket is empty.</p>}
      <div className="total"><span>Total</span><strong>{money(total)} RWF</strong></div>
      <button className="primary full" onClick={checkout}>Complete sale</button>
    </div>
  </section>;
}

function Inventory({ branches, products, branchFilter, setBranchFilter, inventorySearch, setInventorySearch, run }) {
  const [form, setForm] = useState({ sku: '', name: '', category: '', price: '', stock: '', branch_id: '' });
  const [editing, setEditing] = useState({});
  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  async function createProduct() {
    await run(() => api('/api/products', { method: 'POST', body: JSON.stringify({
      ...form, price: Number(form.price), stock: Number(form.stock),
      branch_id: form.branch_id ? Number(form.branch_id) : null
    }) }), 'Product added to inventory.');
    setForm({ sku: '', name: '', category: '', price: '', stock: '', branch_id: '' });
  }

  async function save(product) {
    const changes = editing[product.id];
    await run(() => api(`/api/products/${product.id}`, { method: 'PATCH', body: JSON.stringify({
      price: Number(changes.price), stock: Number(changes.stock)
    }) }), `${product.name} updated.`);
  }

  return <>
    <section className="panel">
      <div className="section-head"><div><h2>Add product</h2><p>Register a new item and opening stock</p></div></div>
      <div className="form-grid">
        <label>SKU<input value={form.sku} onChange={(event) => update('sku', event.target.value)} /></label>
        <label>Product name<input value={form.name} onChange={(event) => update('name', event.target.value)} /></label>
        <label>Category<input value={form.category} onChange={(event) => update('category', event.target.value)} /></label>
        <label>Price (RWF)<input type="number" min="0" value={form.price} onChange={(event) => update('price', event.target.value)} /></label>
        <label>Opening stock<input type="number" min="0" value={form.stock} onChange={(event) => update('stock', event.target.value)} /></label>
        <label>Branch<select value={form.branch_id} onChange={(event) => update('branch_id', event.target.value)}>
          <option value="">Unassigned</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select></label>
      </div>
      <button className="primary" onClick={createProduct}>Add product</button>
    </section>
    <section className="panel">
      <div className="section-head"><div><h2>Stock register</h2><p>Edit price and stock levels</p></div>
        <div className="inventory-tools">
          <input type="search" aria-label="Search inventory" placeholder="Search products..."
            value={inventorySearch} onChange={(event) => setInventorySearch(event.target.value)} />
          <select aria-label="Filter inventory by branch" value={branchFilter} onChange={(event) => setBranchFilter(event.target.value)}>
            <option value="">All branches</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        </div></div>
      {!products.length && <p className="empty">No products match your current filters.</p>}
      <div className="table-wrap"><table><thead><tr><th>Product</th><th>Branch</th><th>Price</th><th>Stock</th><th></th></tr></thead>
        <tbody>{products.map((product) => {
          const values = editing[product.id] || { price: product.price, stock: product.stock };
          return <tr key={product.id}><td><b>{product.name}</b><small>{product.sku}</small></td><td>{product.branch_name || 'Unassigned'}</td>
            <td><input type="number" min="0" value={values.price}
              onChange={(event) => setEditing({ ...editing, [product.id]: { ...values, price: event.target.value } })} /></td>
            <td><input type="number" min="0" value={values.stock}
              onChange={(event) => setEditing({ ...editing, [product.id]: { ...values, stock: event.target.value } })} /></td>
            <td><button className="small" onClick={() => save(product)}>Save</button></td></tr>;
        })}</tbody></table></div>
    </section>
  </>;
}

function Suppliers({ branches, suppliers, products, orders, run }) {
  const [form, setForm] = useState({ supplier_id: '', branch_id: '', product_id: '', quantity: '', unit_cost: '' });
  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  async function createOrder() {
    await run(() => api('/api/supplier-orders', { method: 'POST', body: JSON.stringify({
      supplier_id: Number(form.supplier_id), branch_id: Number(form.branch_id),
      items: [{ product_id: Number(form.product_id), quantity: Number(form.quantity), unit_cost: Number(form.unit_cost) }]
    }) }), 'Supplier order created.');
    setForm({ supplier_id: '', branch_id: '', product_id: '', quantity: '', unit_cost: '' });
  }
  const branchProducts = products.filter((product) => String(product.branch_id) === form.branch_id);

  return <>
    <section className="panel">
      <div className="section-head"><div><h2>Create supplier order</h2><p>Order stock for a specific branch</p></div></div>
      <div className="form-grid">
        <label>Supplier<select value={form.supplier_id} onChange={(event) => update('supplier_id', event.target.value)}>
          <option value="">Select supplier</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
        </select></label>
        <label>Branch<select value={form.branch_id} onChange={(event) => update('branch_id', event.target.value)}>
          <option value="">Select branch</option>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select></label>
        <label>Product<select value={form.product_id} onChange={(event) => update('product_id', event.target.value)}>
          <option value="">Select product</option>{branchProducts.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
        </select></label>
        <label>Quantity<input type="number" min="1" value={form.quantity} onChange={(event) => update('quantity', event.target.value)} /></label>
        <label>Unit cost (RWF)<input type="number" min="0" value={form.unit_cost} onChange={(event) => update('unit_cost', event.target.value)} /></label>
      </div>
      <button className="primary" onClick={createOrder}>Create order</button>
    </section>
    <section className="panel">
      <div className="section-head"><div><h2>Purchase orders</h2><p>Receive deliveries to update stock automatically</p></div></div>
      <div className="order-list">{orders.map((order) => <article key={order.id}>
        <div><span className={`status ${order.status.toLowerCase()}`}>{order.status}</span><h3>Order #{order.id}</h3>
          <p>{order.supplier_name} · {order.branch_name}</p></div>
        <div>{order.items.map((item) => <p key={item.product_id}>{item.product_name} × {item.quantity} @ {money(item.unit_cost)} RWF</p>)}</div>
        <div className="order-actions">{order.status === 'PENDING' && <>
          <button className="small" onClick={() => run(() => api(`/api/supplier-orders/${order.id}`, {
            method: 'PATCH', body: JSON.stringify({ status: 'RECEIVED' })
          }), `Order #${order.id} received.`)}>Receive</button>
          <button className="small danger" onClick={() => run(() => api(`/api/supplier-orders/${order.id}`, {
            method: 'PATCH', body: JSON.stringify({ status: 'CANCELLED' })
          }), `Order #${order.id} cancelled.`)}>Cancel</button>
        </>}</div>
      </article>)}</div>
    </section>
  </>;
}

function Loyalty({ customers, run }) {
  const [form, setForm] = useState({ full_name: '', phone: '' });
  const [phone, setPhone] = useState('');
  const [lookup, setLookup] = useState(null);
  async function register() {
    await run(() => api('/api/customers', { method: 'POST', body: JSON.stringify(form) }), 'Customer enrolled.');
    setForm({ full_name: '', phone: '' });
  }
  async function findCustomer() {
    const found = await api(`/api/customers?phone=${encodeURIComponent(phone)}`);
    setLookup(found[0] || null);
  }
  return <section className="grid-two">
    <div className="panel"><h2>Enroll customer</h2><p>Create a loyalty account using a phone number.</p>
      <label>Full name<input value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} /></label>
      <label>Phone<input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
      <button className="primary" onClick={register}>Enroll customer</button>
    </div>
    <div className="panel"><h2>Find loyalty account</h2><p>Search by customer phone number.</p>
      <label>Phone<input value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
      <button className="primary" onClick={findCustomer}>Search</button>
      {lookup && <div className="customer-card"><span>{lookup.full_name}</span><strong>{lookup.loyalty_points} points</strong><small>{lookup.phone}</small></div>}
      {lookup === null && phone && <p className="empty">Search to view a customer account.</p>}
    </div>
    <div className="panel span-two"><div className="section-head"><div><h2>Customer directory</h2><p>{customers.length} enrolled customers</p></div></div>
      <div className="customer-grid">{customers.map((customer) => <article key={customer.id}>
        <span>{customer.full_name}</span><b>{customer.loyalty_points} pts</b><small>{customer.phone || 'No phone'}</small>
      </article>)}</div>
    </div>
  </section>;
}

function Reports({ reports, sales, reportDate, setReportDate, refreshReports }) {
  return <>
    <section className="panel">
      <div className="section-head"><div><h2>Daily sales summary</h2><p>Review sales for any day</p></div>
        <div className="inline"><input aria-label="Report date" type="date" value={reportDate}
          onChange={(event) => setReportDate(event.target.value)} /><button className="primary"
          onClick={() => refreshReports(reportDate)}>Run report</button></div></div>
      <div className="branch-grid">{reports.map((report) => <article key={report.branch}>
        <h3>{report.branch}</h3><strong>{money(report.total_sales)} RWF</strong><p>{report.transactions} transactions</p>
      </article>)}</div>
    </section>
    <section className="panel"><div className="section-head"><div><h2>Recent transactions</h2><p>Latest completed sales</p></div></div>
      <div className="table-wrap"><table><thead><tr><th>Sale</th><th>Branch</th><th>Customer</th><th>Items</th><th>Total</th></tr></thead>
        <tbody>{sales.map((sale) => <tr key={sale.id}><td>#{sale.id}</td><td>{sale.branch_name}</td>
          <td>{sale.customer_name || 'Guest'}</td><td>{sale.items}</td><td><b>{money(sale.total)} RWF</b></td></tr>)}</tbody>
      </table></div>
    </section>
  </>;
}

function ProductTable({ products }) {
  if (!products.length) return <p className="empty">No products are below the reorder threshold.</p>;
  return <div className="table-wrap"><table><thead><tr><th>SKU</th><th>Product</th><th>Branch</th><th>Stock</th></tr></thead>
    <tbody>{products.map((product) => <tr key={product.id}><td>{product.sku}</td><td>{product.name}</td>
      <td>{product.branch_name || 'Unassigned'}</td><td><span className="low">{product.stock}</span></td></tr>)}</tbody>
  </table></div>;
}

createRoot(document.getElementById('root')).render(<App />);
