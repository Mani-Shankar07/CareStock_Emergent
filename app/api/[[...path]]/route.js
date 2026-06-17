import { MongoClient } from 'mongodb'
import { v4 as uuidv4 } from 'uuid'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const maxDuration = 60

// ---------- MongoDB ----------
let client, db
async function connectToMongo() {
  if (!client) {
    client = new MongoClient(process.env.MONGO_URL)
    await client.connect()
    db = client.db(process.env.DB_NAME || 'carestock')
    await seedAll(db)
  }
  return db
}

const DEFAULT_CATEGORIES = [
  { name: 'Pharmaceutical & Drugs', parent: null, sort: 1, children: [
    { name: 'Tablets', cold: false }, { name: 'Capsules', cold: false }, { name: 'Syrups', cold: false },
    { name: 'Vaccines', cold: true }, { name: 'Injections', cold: false },
  ]},
  { name: 'Medical Consumables', parent: null, sort: 2, children: [
    { name: 'Syringes', cold: false }, { name: 'Needles', cold: false }, { name: 'Bandages', cold: false }, { name: 'Gloves', cold: false },
  ]},
  { name: 'Durable Medical Equipment', parent: null, sort: 3, children: [
    { name: 'Examination Tables', cold: false }, { name: 'Wheelchairs', cold: false }, { name: 'IV Stands', cold: false },
  ]},
  { name: 'Diagnostics & Monitoring', parent: null, sort: 4, children: [
    { name: 'Stethoscopes', cold: false }, { name: 'Blood Pressure Monitors', cold: false }, { name: 'Colposcope', cold: false },
    { name: 'Ultrasound Machines', cold: false }, { name: 'Ultrasound Probes', cold: false }, { name: 'Thermometers', cold: false },
    { name: 'ECG Machines', cold: false }, { name: 'Pulse Oximeters', cold: false },
  ]},
  { name: 'Procedural Tools', parent: null, sort: 5, children: [
    { name: 'Scalpels', cold: false }, { name: 'Forceps', cold: false }, { name: 'Surgical Trays', cold: false }, { name: 'Cidex Solution', cold: false },
  ]},
  { name: 'Utility', parent: null, sort: 6, children: [
    { name: 'Autoclaves', cold: false }, { name: 'Sharps Containers', cold: false },
  ]},
  { name: 'Administrative & Operational', parent: null, sort: 7, children: [
    { name: 'Front Desk Supplies', cold: false }, { name: 'Sanitation & Janitorial', cold: false }, { name: 'Breakroom / General', cold: false },
  ]},
]

async function seedAll(db) {
  // Users
  if (await db.collection('users').countDocuments() === 0) {
    await db.collection('users').insertMany([
      { id: uuidv4(), username: 'admin', password: 'admin123', role: 'doctor', name: 'Dr. Admin', must_reset: false },
      { id: uuidv4(), username: 'user1', password: 'abcd1234', role: 'receptionist', name: 'User 1', must_reset: true },
      { id: uuidv4(), username: 'sona', password: 'abcd1234', role: 'receptionist', name: 'Sona', must_reset: true },
    ])
  }
  // Settings
  if (!(await db.collection('settings').findOne({ id: 'main' }))) {
    await db.collection('settings').insertOne({
      id: 'main',
      clinic_name: 'My Obs & Gynae Clinic',
      clinic_address: '',
      clinic_phone: '',
      clinic_email: '',
      doctor_names: ['Dr. Admin'],
      staff_names: ['User 1', 'Sona'],
      currency_symbol: '₹',
      tax_id: '',
      network_devices: [],
      updated_at: new Date(),
    })
  }
  // Categories
  if (await db.collection('categories').countDocuments() === 0) {
    for (const top of DEFAULT_CATEGORIES) {
      const parentId = uuidv4()
      await db.collection('categories').insertOne({ id: parentId, name: top.name, parent_id: null, sort: top.sort, cold_default: false })
      for (let i = 0; i < top.children.length; i++) {
        await db.collection('categories').insertOne({ id: uuidv4(), name: top.children[i].name, parent_id: parentId, sort: i + 1, cold_default: !!top.children[i].cold })
      }
    }
  }
}

// CORS
function handleCORS(r) {
  r.headers.set('Access-Control-Allow-Origin', process.env.CORS_ORIGINS || '*')
  r.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH')
  r.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  return r
}
export async function OPTIONS() { return handleCORS(new NextResponse(null, { status: 200 })) }

// Token helpers
function makeToken(u) { return Buffer.from(JSON.stringify({ u: u.username, r: u.role, n: u.name, mr: !!u.must_reset, e: Date.now() + 7*24*3600*1000 })).toString('base64') }
function verifyToken(req) {
  try { const t = (req.headers.get('authorization') || '').replace(/^Bearer\s+/, ''); if (!t) return null; const p = JSON.parse(Buffer.from(t, 'base64').toString()); return p.e < Date.now() ? null : p } catch { return null }
}
function guard(req, roles) {
  const u = verifyToken(req); if (!u) return { error: 'Unauthorized', status: 401 }
  if (roles && !roles.includes(u.r)) return { error: 'Forbidden', status: 403 }
  return { user: u }
}

// Gemini call
async function geminiOCR(imageDataUrl) {
  const prompt = `Extract ALL line items from this vendor invoice image. Return STRICT JSON ONLY (no markdown):
{
 "invoice_number": string|null, "vendor_name": string|null, "invoice_date": "YYYY-MM-DD"|null,
 "items": [{
   "name": string, "category": "medicine"|"vaccine"|"injection"|"instrument"|"consumable",
   "dosage": string|null, "batch_number": string|null, "quantity": number, "unit": string|null,
   "expiry_date": "YYYY-MM-DD"|null, "unit_price": number|null, "mrp": number|null, "cold_storage": boolean
 }]
}
Rules: null for unreadable, quantities as numbers, mark vaccines/insulin/biologics cold_storage:true.`
  const res = await fetch(`${process.env.LLM_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${process.env.EMERGENT_LLM_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gemini/gemini-2.5-pro',
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: imageDataUrl } }] }],
      response_format: { type: 'json_object' }, max_tokens: 16000, temperature: 0.1,
    }),
  })
  if (!res.ok) throw new Error(`LLM error ${res.status}: ${(await res.text()).slice(0, 300)}`)
  const data = await res.json()
  const c = data?.choices?.[0]?.message?.content || ''
  return JSON.parse(c.replace(/```json|```/g, '').trim())
}

function strip(d) { if (!d) return d; const { _id, ...r } = d; return r }
function stripArr(a) { return a.map(strip) }
async function nextNo(db, prefix) {
  const y = new Date().getFullYear()
  const k = `${prefix}-${y}`
  const r = await db.collection('counters').findOneAndUpdate({ _id: k }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' })
  const seq = r?.value?.seq ?? r?.seq ?? 1
  return `${prefix}-${y}-${String(seq).padStart(4, '0')}`
}

function monthRange(yyyy_mm) {
  const [y, m] = yyyy_mm.split('-').map(Number)
  const start = new Date(y, m - 1, 1)
  const end = new Date(y, m, 1)
  return { start, end }
}
function currentMonthKey() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
function previousMonthKey() { const d = new Date(); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }

// Router
async function handleRoute(request, { params }) {
  const { path = [] } = params
  const route = '/' + path.join('/')
  const method = request.method
  try {
    const db = await connectToMongo()

    // AUTH
    if (route === '/auth/login' && method === 'POST') {
      const { username, password } = await request.json()
      const user = await db.collection('users').findOne({ username, password })
      if (!user) return handleCORS(NextResponse.json({ error: 'Invalid credentials' }, { status: 401 }))
      return handleCORS(NextResponse.json({ token: makeToken(user), user: { username: user.username, role: user.role, name: user.name, must_reset: !!user.must_reset } }))
    }
    if (route === '/auth/change-password' && method === 'POST') {
      const g = guard(request); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const { new_password } = await request.json()
      if (!new_password || new_password.length < 6) return handleCORS(NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 }))
      await db.collection('users').updateOne({ username: g.user.u }, { $set: { password: new_password, must_reset: false } })
      const user = await db.collection('users').findOne({ username: g.user.u })
      return handleCORS(NextResponse.json({ token: makeToken(user), user: { username: user.username, role: user.role, name: user.name, must_reset: false } }))
    }
    if (route === '/auth/me' && method === 'GET') {
      const g = guard(request); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      return handleCORS(NextResponse.json({ user: { username: g.user.u, role: g.user.r, name: g.user.n, must_reset: g.user.mr } }))
    }

    // SETTINGS
    if (route === '/settings' && method === 'GET') {
      const s = await db.collection('settings').findOne({ id: 'main' })
      return handleCORS(NextResponse.json({ settings: strip(s) }))
    }
    if (route === '/settings' && method === 'PUT') {
      const g = guard(request, ['doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const body = await request.json()
      const { id, ...rest } = body
      await db.collection('settings').updateOne({ id: 'main' }, { $set: { ...rest, updated_at: new Date() } })
      const s = await db.collection('settings').findOne({ id: 'main' })
      return handleCORS(NextResponse.json({ settings: strip(s) }))
    }

    // CATEGORIES
    if (route === '/categories' && method === 'GET') {
      const g = guard(request); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const cats = await db.collection('categories').find({}).sort({ sort: 1 }).toArray()
      return handleCORS(NextResponse.json({ categories: stripArr(cats) }))
    }
    if (route === '/categories' && method === 'POST') {
      const g = guard(request, ['doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const { name, parent_id, cold_default } = await request.json()
      const rec = { id: uuidv4(), name, parent_id: parent_id || null, sort: 999, cold_default: !!cold_default }
      await db.collection('categories').insertOne(rec)
      return handleCORS(NextResponse.json({ category: strip(rec) }))
    }
    if (route.startsWith('/categories/') && method === 'DELETE') {
      const g = guard(request, ['doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const id = route.split('/')[2]
      await db.collection('categories').deleteMany({ $or: [{ id }, { parent_id: id }] })
      return handleCORS(NextResponse.json({ success: true }))
    }

    // SCAN
    if (route === '/scan/parse' && method === 'POST') {
      const g = guard(request, ['receptionist', 'doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const { imageDataUrl } = await request.json()
      if (!imageDataUrl || !imageDataUrl.startsWith('data:image/')) return handleCORS(NextResponse.json({ error: 'Invalid imageDataUrl' }, { status: 400 }))
      const parsed = await geminiOCR(imageDataUrl)
      const scanId = uuidv4()
      await db.collection('scans').insertOne({ id: scanId, parsed, status: 'draft', created_by: g.user.u, created_at: new Date() })
      return handleCORS(NextResponse.json({ scanId, ...parsed }))
    }
    if (route === '/scan/commit' && method === 'POST') {
      const g = guard(request, ['receptionist', 'doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const { scanId, items, vendor_name, invoice_number, invoice_date } = await request.json()
      if (!Array.isArray(items) || items.length === 0) return handleCORS(NextResponse.json({ error: 'No items to commit' }, { status: 400 }))
      const stockNo = await nextNo(db, 'STK')
      const recs = items.map(it => ({
        id: uuidv4(), type: 'consumable', name: it.name, category: it.category || 'medicine', dosage: it.dosage || null,
        batch_number: it.batch_number || null, quantity: Number(it.quantity) || 0, unit: it.unit || null,
        expiry_date: it.expiry_date || null, unit_price: it.unit_price != null ? Number(it.unit_price) : null,
        mrp: it.mrp != null ? Number(it.mrp) : null, cold_storage: !!it.cold_storage,
        low_stock_threshold: 10, source_invoice: stockNo, vendor_name: vendor_name || null,
        created_at: new Date(), updated_at: new Date(),
      }))
      await db.collection('inventory').insertMany(recs)
      const totalValue = recs.reduce((s, r) => s + (r.unit_price || 0) * (r.quantity || 0), 0)
      await db.collection('vendor_invoices').insertOne({
        id: uuidv4(), stock_invoice_number: stockNo, original_invoice_number: invoice_number || null,
        vendor_name: vendor_name || null, invoice_date: invoice_date || null, items: recs,
        total_amount: totalValue, created_by: g.user.u, created_at: new Date(),
      })
      if (scanId) await db.collection('scans').updateOne({ id: scanId }, { $set: { status: 'committed', stock_invoice_number: stockNo } })
      return handleCORS(NextResponse.json({ success: true, addedCount: recs.length, stock_invoice_number: stockNo }))
    }

    // INVENTORY
    if (route === '/inventory' && method === 'GET') {
      const g = guard(request); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const url = new URL(request.url)
      const q = url.searchParams.get('q')
      const filter = q ? { name: { $regex: q, $options: 'i' } } : {}
      const items = await db.collection('inventory').find(filter).sort({ created_at: -1 }).limit(1000).toArray()
      return handleCORS(NextResponse.json({ items: stripArr(items) }))
    }
    if (route === '/inventory/search' && method === 'GET') {
      const g = guard(request); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const url = new URL(request.url)
      const q = url.searchParams.get('q') || ''
      if (!q) return handleCORS(NextResponse.json({ items: [] }))
      const items = await db.collection('inventory').find({ name: { $regex: q, $options: 'i' }, quantity: { $gt: 0 } }).sort({ expiry_date: 1 }).limit(15).toArray()
      return handleCORS(NextResponse.json({ items: stripArr(items) }))
    }
    if (route === '/inventory' && method === 'POST') {
      const g = guard(request, ['doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const b = await request.json()
      const rec = {
        id: uuidv4(), type: b.type || 'consumable', name: b.name, category: b.category || 'medicine',
        dosage: b.dosage || null, batch_number: b.batch_number || null, quantity: Number(b.quantity) || 0,
        unit: b.unit || null, expiry_date: b.expiry_date || null,
        unit_price: b.unit_price != null ? Number(b.unit_price) : null, mrp: b.mrp != null ? Number(b.mrp) : null,
        cold_storage: !!b.cold_storage, low_stock_threshold: b.low_stock_threshold || 10,
        created_at: new Date(), updated_at: new Date(),
      }
      await db.collection('inventory').insertOne(rec)
      return handleCORS(NextResponse.json({ item: strip(rec) }))
    }
    if (route.startsWith('/inventory/') && method === 'PATCH') {
      const g = guard(request, ['doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const id = route.split('/')[2]
      const updates = await request.json(); delete updates.id; delete updates._id
      updates.updated_at = new Date()
      await db.collection('inventory').updateOne({ id }, { $set: updates })
      return handleCORS(NextResponse.json({ success: true }))
    }
    if (route.startsWith('/inventory/') && method === 'DELETE' && route !== '/inventory/deduct') {
      const g = guard(request, ['doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const id = route.split('/')[2]
      await db.collection('inventory').deleteOne({ id })
      return handleCORS(NextResponse.json({ success: true }))
    }

    // EMR webhook
    if (route === '/inventory/deduct' && method === 'POST') {
      const body = await request.json()
      const { items, source } = body
      if (!Array.isArray(items)) return handleCORS(NextResponse.json({ error: 'items required' }, { status: 400 }))
      const results = []
      for (const it of items) {
        const f = it.batch_number ? { name: { $regex: `^${it.name}$`, $options: 'i' }, batch_number: it.batch_number } : { name: { $regex: `^${it.name}$`, $options: 'i' } }
        const docs = await db.collection('inventory').find(f).sort({ expiry_date: 1 }).toArray()
        let need = Number(it.quantity) || 0; const used = []
        for (const d of docs) {
          if (need <= 0) break
          const take = Math.min(d.quantity, need)
          await db.collection('inventory').updateOne({ id: d.id }, { $inc: { quantity: -take }, $set: { updated_at: new Date(), last_dispensed_at: new Date() } })
          used.push({ id: d.id, batch: d.batch_number, taken: take }); need -= take
        }
        results.push({ name: it.name, requested: it.quantity, fulfilled: it.quantity - need, short: need, batches: used })
      }
      await db.collection('webhook_log').insertOne({ id: uuidv4(), source: source || 'unknown', items, results, created_at: new Date() })
      return handleCORS(NextResponse.json({ success: true, results }))
    }

    // DISPENSING v2
    if (route === '/dispensing' && method === 'POST') {
      const g = guard(request, ['receptionist', 'doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const { notes, patient_name, patient_phone, items = [], discount_pct = 0, payment_method = 'Cash' } = await request.json()
      const lineItems = []
      let subtotal = 0
      for (const it of items) {
        if (!it.inventory_id || !it.quantity) continue
        const inv = await db.collection('inventory').findOne({ id: it.inventory_id })
        if (!inv) continue
        const qty = Number(it.quantity); const price = Number(it.unit_price ?? inv.mrp ?? 0)
        const lineTotal = qty * price
        subtotal += lineTotal
        lineItems.push({ inventory_id: inv.id, name: inv.name, dosage: inv.dosage, batch_number: inv.batch_number, expiry_date: inv.expiry_date, quantity: qty, unit_price: price, line_total: lineTotal })
        await db.collection('inventory').updateOne({ id: inv.id }, { $inc: { quantity: -qty }, $set: { updated_at: new Date(), last_dispensed_at: new Date() } })
      }
      const discountPct = Number(discount_pct) || 0
      const discountAmount = subtotal * discountPct / 100
      const total = subtotal - discountAmount
      const invNo = await nextNo(db, 'DISP')
      const settings = await db.collection('settings').findOne({ id: 'main' })
      const rec = {
        id: uuidv4(), invoice_number: invNo, notes: notes || '', patient_name: patient_name || null, patient_phone: patient_phone || null,
        items: lineItems, subtotal, discount_pct: discountPct, discount_amount: discountAmount, total,
        payment_method, clinic_snapshot: { name: settings?.clinic_name, address: settings?.clinic_address, phone: settings?.clinic_phone, currency: settings?.currency_symbol || '₹' },
        created_by: g.user.u, created_at: new Date(),
      }
      await db.collection('dispensing_invoices').insertOne(rec)
      return handleCORS(NextResponse.json({ invoice: strip(rec) }))
    }
    if (route === '/dispensing' && method === 'GET') {
      const g = guard(request); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const items = await db.collection('dispensing_invoices').find({}).sort({ created_at: -1 }).limit(500).toArray()
      return handleCORS(NextResponse.json({ invoices: stripArr(items) }))
    }
    if (route === '/vendor-invoices' && method === 'GET') {
      const g = guard(request); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const items = await db.collection('vendor_invoices').find({}).sort({ created_at: -1 }).limit(500).toArray()
      return handleCORS(NextResponse.json({ invoices: stripArr(items) }))
    }

    // ANALYTICS — monthly comparison
    if (route === '/analytics/monthly' && method === 'GET') {
      const g = guard(request, ['doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      async function box(mk) {
        const r = monthRange(mk)
        const disp = await db.collection('dispensing_invoices').find({ created_at: { $gte: r.start, $lt: r.end } }).toArray()
        const vend = await db.collection('vendor_invoices').find({ created_at: { $gte: r.start, $lt: r.end } }).toArray()
        const revenue = disp.reduce((s, i) => s + (i.total || 0), 0)
        const stockSpent = vend.reduce((s, i) => s + (i.total_amount || 0), 0)
        const invoicesRaised = disp.length
        return { month: mk, revenue, stockSpent, invoicesRaised, vendorInvoices: vend.length, profit: revenue - stockSpent }
      }
      return handleCORS(NextResponse.json({ thisMonth: await box(currentMonthKey()), lastMonth: await box(previousMonthKey()) }))
    }

    // ANALYTICS — velocity (high-running & dead items)
    if (route === '/analytics/velocity' && method === 'GET') {
      const g = guard(request, ['doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const cutoff = new Date(Date.now() - 90 * 24 * 3600 * 1000)
      const dispInvoices = await db.collection('dispensing_invoices').find({ created_at: { $gte: cutoff } }).toArray()
      const tally = {}
      for (const inv of dispInvoices) for (const it of (inv.items || [])) {
        const k = it.name
        if (!tally[k]) tally[k] = { name: it.name, qty: 0, revenue: 0 }
        tally[k].qty += Number(it.quantity) || 0
        tally[k].revenue += Number(it.line_total) || 0
      }
      const ranked = Object.values(tally).sort((a, b) => b.qty - a.qty)
      const highRunning = ranked.slice(0, 10)
      const movingNames = new Set(ranked.map(r => r.name))
      const allInv = await db.collection('inventory').find({ type: 'consumable', quantity: { $gt: 0 } }).toArray()
      const dead = allInv.filter(i => !movingNames.has(i.name)).slice(0, 15).map(i => ({ name: i.name, quantity: i.quantity, value: (i.unit_price || 0) * i.quantity, last_added: i.created_at }))
      return handleCORS(NextResponse.json({ highRunning, dead }))
    }

    // FINANCIAL YEAR report (Apr 1 - Mar 31)
    if (route === '/reports/financial' && method === 'GET') {
      const g = guard(request, ['doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const url = new URL(request.url)
      const fyStart = Number(url.searchParams.get('fy') || new Date().getMonth() < 3 ? new Date().getFullYear() - 1 : new Date().getFullYear())
      const start = new Date(fyStart, 3, 1)
      const end = new Date(fyStart + 1, 3, 1)
      const disp = await db.collection('dispensing_invoices').find({ created_at: { $gte: start, $lt: end } }).toArray()
      const vend = await db.collection('vendor_invoices').find({ created_at: { $gte: start, $lt: end } }).toArray()
      const revenue = disp.reduce((s, i) => s + (i.total || 0), 0)
      const cogs = vend.reduce((s, i) => s + (i.total_amount || 0), 0)
      // monthly breakdown
      const months = []
      for (let i = 0; i < 12; i++) {
        const m = new Date(fyStart, 3 + i, 1)
        const mn = new Date(fyStart, 3 + i + 1, 1)
        const r = disp.filter(d => new Date(d.created_at) >= m && new Date(d.created_at) < mn).reduce((s, x) => s + (x.total || 0), 0)
        const c = vend.filter(d => new Date(d.created_at) >= m && new Date(d.created_at) < mn).reduce((s, x) => s + (x.total_amount || 0), 0)
        months.push({ month: `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`, revenue: r, cogs: c, profit: r - c })
      }
      return handleCORS(NextResponse.json({
        fy: `FY ${fyStart}-${String(fyStart + 1).slice(-2)}`,
        period: { start, end },
        turnover: revenue, cogs, gross_profit: revenue - cogs,
        dispensing_invoices: disp.length, vendor_invoices: vend.length, months,
      }))
    }

    if (route === '/dashboard/stats' && method === 'GET') {
      const g = guard(request, ['doctor']); if (g.error) return handleCORS(NextResponse.json({ error: g.error }, { status: g.status }))
      const total = await db.collection('inventory').countDocuments()
      const lowStock = await db.collection('inventory').countDocuments({ $expr: { $lte: ['$quantity', '$low_stock_threshold'] } })
      const expiringSoon = await db.collection('inventory').countDocuments({ expiry_date: { $ne: null, $lte: new Date(Date.now() + 90*24*3600*1000).toISOString().slice(0,10) } })
      const dispensing = await db.collection('dispensing_invoices').countDocuments()
      const recent = await db.collection('inventory').find({}).sort({ created_at: -1 }).limit(6).toArray()
      return handleCORS(NextResponse.json({ totalItems: total, lowStock, expiringSoon, dispensing, recent: stripArr(recent) }))
    }

    return handleCORS(NextResponse.json({ error: `Route ${route} not found` }, { status: 404 }))
  } catch (error) {
    console.error('API Error:', error)
    return handleCORS(NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 }))
  }
}

export const GET = handleRoute
export const POST = handleRoute
export const PUT = handleRoute
export const DELETE = handleRoute
export const PATCH = handleRoute
