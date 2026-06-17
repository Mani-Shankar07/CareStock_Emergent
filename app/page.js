'use client'

import { useEffect, useRef, useState, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  ScanLine, Stethoscope, ShieldCheck, LogOut, Camera, Upload, Loader2, CheckCircle2,
  Package, AlertTriangle, Snowflake, TrendingDown, TrendingUp, Calendar, Receipt, Plus,
  Search, Sparkles, Activity, Boxes, ClipboardList, Settings as SettingsIcon, FileBarChart,
  Printer, Trash2, IndianRupee, ArrowDown, ArrowUp, Zap, Tag, Building2, Layers, RotateCw
} from 'lucide-react'

const T = {
  get: () => typeof window !== 'undefined' ? localStorage.getItem('cs_token') : null,
  set: (t) => localStorage.setItem('cs_token', t),
  clear: () => { localStorage.removeItem('cs_token'); localStorage.removeItem('cs_user') },
  user: () => { if (typeof window === 'undefined') return null; try { return JSON.parse(localStorage.getItem('cs_user') || 'null') } catch { return null } },
  saveUser: (u) => localStorage.setItem('cs_user', JSON.stringify(u)),
}
async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) }
  const t = T.get(); if (t) headers['Authorization'] = `Bearer ${t}`
  const res = await fetch(`/api${path}`, { ...opts, headers })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data
}
const fmt = (n, sym = '₹') => `${sym}${(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

// ---------- App Shell ----------
function App() {
  const [view, setView] = useState('login')
  const [user, setUserState] = useState(null)
  const [settings, setSettings] = useState(null)
  const [booted, setBooted] = useState(false)

  async function loadSettings() {
    try { const { settings } = await api('/settings'); setSettings(settings) } catch {}
  }
  useEffect(() => {
    const u = T.user()
    if (u && T.get()) { setUserState(u); setView(u.must_reset ? 'reset' : 'dashboard'); loadSettings() }
    setBooted(true)
  }, [])
  function handleLogin(token, u) {
    T.set(token); T.saveUser(u); setUserState(u)
    setView(u.must_reset ? 'reset' : 'dashboard'); loadSettings()
  }
  function handlePasswordReset(token, u) { T.set(token); T.saveUser(u); setUserState(u); setView('dashboard') }
  function logout() { T.clear(); setUserState(null); setView('login') }

  if (!booted) return null
  if (!user) return <LoginPage onLogin={handleLogin} />
  if (user.must_reset || view === 'reset') return <PasswordReset user={user} onDone={handlePasswordReset} onCancel={logout} />

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-teal-50/30">
      <TopBar user={user} view={view} setView={setView} logout={logout} settings={settings} />
      <main className="container py-6 md:py-10">
        {view === 'dashboard' && (user.role === 'doctor'
          ? <DoctorDashboard setView={setView} settings={settings} />
          : <ReceptionistDashboard setView={setView} settings={settings} />)}
        {view === 'scan' && <ScanWorkflow setView={setView} settings={settings} />}
        {view === 'dispense' && <DispensingPage setView={setView} settings={settings} />}
        {view === 'inventory' && <InventoryPage user={user} settings={settings} />}
        {view === 'history' && <HistoryPage settings={settings} />}
        {view === 'settings' && <SettingsPage settings={settings} reload={loadSettings} />}
        {view === 'categories' && <CategoriesPage />}
        {view === 'reports' && <ReportsPage settings={settings} />}
      </main>
    </div>
  )
}

// ---------- Top Bar ----------
function TopBar({ user, view, setView, logout, settings }) {
  const isDoctor = user.role === 'doctor'
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur">
      <div className="container flex h-16 items-center justify-between gap-4">
        <button onClick={() => setView('dashboard')} className="flex items-center gap-2.5 group">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 grid place-items-center shadow-md shadow-teal-500/30">
            <Stethoscope className="h-5 w-5 text-white" />
          </div>
          <div className="text-left leading-tight">
            <div className="font-bold tracking-tight text-slate-900 text-[17px]">CareStock</div>
            <div className="text-[11px] text-slate-500 max-w-[180px] sm:max-w-[260px] truncate">{settings?.clinic_name || 'Clinic Inventory'}</div>
          </div>
        </button>
        <nav className="hidden lg:flex items-center gap-1">
          <NavItem active={view === 'dashboard'} onClick={() => setView('dashboard')} icon={<Activity className="h-4 w-4" />}>Dashboard</NavItem>
          <NavItem active={view === 'scan'} onClick={() => setView('scan')} icon={<ScanLine className="h-4 w-4" />}>Scan</NavItem>
          <NavItem active={view === 'dispense'} onClick={() => setView('dispense')} icon={<Receipt className="h-4 w-4" />}>Dispensing</NavItem>
          <NavItem active={view === 'inventory'} onClick={() => setView('inventory')} icon={<Boxes className="h-4 w-4" />}>Inventory</NavItem>
          {isDoctor && <NavItem active={view === 'history'} onClick={() => setView('history')} icon={<ClipboardList className="h-4 w-4" />}>History</NavItem>}
          {isDoctor && <NavItem active={view === 'reports'} onClick={() => setView('reports')} icon={<FileBarChart className="h-4 w-4" />}>Reports</NavItem>}
          {isDoctor && <NavItem active={view === 'categories'} onClick={() => setView('categories')} icon={<Layers className="h-4 w-4" />}>Categories</NavItem>}
          {isDoctor && <NavItem active={view === 'settings'} onClick={() => setView('settings')} icon={<SettingsIcon className="h-4 w-4" />}>Settings</NavItem>}
        </nav>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex flex-col items-end leading-tight">
            <span className="text-sm font-medium text-slate-900">{user.name}</span>
            <Badge variant="secondary" className="h-4 text-[10px] capitalize px-1.5">{user.role}</Badge>
          </div>
          <Button variant="ghost" size="icon" onClick={logout} title="Logout"><LogOut className="h-4 w-4" /></Button>
        </div>
      </div>
    </header>
  )
}
function NavItem({ active, onClick, icon, children }) {
  return (
    <button onClick={onClick} className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition ${active ? 'bg-teal-50 text-teal-700' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'}`}>
      {icon}{children}
    </button>
  )
}

// ---------- Login ----------
function LoginPage({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  async function submit(e) {
    e.preventDefault(); setLoading(true)
    try {
      const { token, user } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
      onLogin(token, user); toast.success(`Welcome, ${user.name}`)
    } catch (e) { toast.error(e.message) } finally { setLoading(false) }
  }
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-gradient-to-br from-slate-50 to-teal-50">
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-teal-600 via-emerald-600 to-teal-700 text-white relative overflow-hidden">
        <div className="absolute -top-20 -right-20 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-20 -left-20 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-white/15 backdrop-blur grid place-items-center"><Stethoscope className="h-6 w-6" /></div>
          <div><div className="text-2xl font-bold tracking-tight">CareStock</div><div className="text-sm text-teal-100">Clinic Inventory Suite</div></div>
        </div>
        <div className="relative z-10 space-y-6">
          <h1 className="text-4xl xl:text-5xl font-semibold tracking-tight leading-tight">Run your clinic with <span className="underline decoration-emerald-300/80">surgical precision.</span></h1>
          <p className="text-teal-50/90 text-lg max-w-md">AI invoice scanning, smart dispensing, P&amp;L reports, and category-aware stock — built for solo-practitioner care.</p>
          <div className="grid grid-cols-2 gap-3 max-w-md">
            <Feature icon={<Sparkles className="h-5 w-5" />} title="AI OCR Scan" desc="Gemini-powered" />
            <Feature icon={<IndianRupee className="h-5 w-5" />} title="P&amp;L Reports" desc="Apr–Mar fiscal" />
            <Feature icon={<Zap className="h-5 w-5" />} title="Smart Dispense" desc="Autocomplete + MRP" />
            <Feature icon={<ShieldCheck className="h-5 w-5" />} title="Role-based" desc="Doctor / Staff" />
          </div>
        </div>
        <div className="relative z-10 text-xs text-teal-100/70">v2.0 · Industry-grade clinical operations</div>
      </div>
      <div className="flex items-center justify-center p-6 md:p-12">
        <Card className="w-full max-w-md border-slate-200/80 shadow-xl shadow-slate-200/40">
          <CardHeader className="space-y-1"><CardTitle className="text-2xl">Sign in to CareStock</CardTitle><CardDescription>Access your clinic dashboard</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="u">Username</Label><Input id="u" value={username} onChange={e => setUsername(e.target.value)} placeholder="admin / user1 / sona" autoFocus required /></div>
              <div className="space-y-1.5"><Label htmlFor="p">Password</Label><Input id="p" type="password" value={password} onChange={e => setPassword(e.target.value)} required /></div>
              <Button type="submit" className="w-full h-11 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
              </Button>
            </form>
            <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-xs text-slate-600 space-y-1">
              <div className="font-medium text-slate-700">Demo credentials</div>
              <div><span className="font-mono">admin</span> / <span className="font-mono">admin123</span> — Doctor (admin)</div>
              <div><span className="font-mono">user1</span> / <span className="font-mono">abcd1234</span> — Receptionist</div>
              <div><span className="font-mono">sona</span> / <span className="font-mono">abcd1234</span> — Receptionist</div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
function Feature({ icon, title, desc }) {
  return (
    <div className="rounded-xl bg-white/10 backdrop-blur border border-white/15 p-3">
      <div className="flex items-center gap-2 mb-1">{icon}<span className="font-medium text-sm">{title}</span></div>
      <div className="text-xs text-teal-50/80">{desc}</div>
    </div>
  )
}

// ---------- Password Reset ----------
function PasswordReset({ user, onDone, onCancel }) {
  const [p1, setP1] = useState(''); const [p2, setP2] = useState(''); const [loading, setLoading] = useState(false)
  async function submit(e) {
    e.preventDefault()
    if (p1.length < 6) return toast.error('Password must be at least 6 characters')
    if (p1 !== p2) return toast.error('Passwords do not match')
    setLoading(true)
    try {
      const { token, user } = await api('/auth/change-password', { method: 'POST', body: JSON.stringify({ new_password: p1 }) })
      toast.success('Password updated'); onDone(token, user)
    } catch (e) { toast.error(e.message) } finally { setLoading(false) }
  }
  return (
    <div className="min-h-screen grid place-items-center bg-gradient-to-br from-slate-50 to-teal-50 p-6">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader>
          <div className="h-12 w-12 rounded-xl bg-amber-50 grid place-items-center mb-2"><ShieldCheck className="h-6 w-6 text-amber-600" /></div>
          <CardTitle>Set a new password</CardTitle>
          <CardDescription>Hi {user.name}, you must change your default password before continuing.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5"><Label>New password</Label><Input type="password" value={p1} onChange={e => setP1(e.target.value)} required minLength={6} autoFocus /></div>
            <div className="space-y-1.5"><Label>Confirm new password</Label><Input type="password" value={p2} onChange={e => setP2(e.target.value)} required minLength={6} /></div>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
              <Button type="submit" className="bg-teal-600 hover:bg-teal-700" disabled={loading}>{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Update password'}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

// ---------- Receptionist Dashboard ----------
function ReceptionistDashboard({ setView, settings }) {
  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Welcome to {settings?.clinic_name || 'CareStock'}</h1>
        <p className="text-slate-500 mt-1">What would you like to do today?</p>
      </div>
      <div className="grid md:grid-cols-2 gap-6 mb-6">
        <button onClick={() => setView('scan')} className="group text-left rounded-2xl border-2 border-teal-200 bg-gradient-to-br from-teal-50 via-white to-emerald-50 p-8 hover:border-teal-400 hover:shadow-xl hover:shadow-teal-100 transition-all">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 grid place-items-center mb-5 group-hover:scale-110 transition-transform shadow-lg shadow-teal-500/30"><ScanLine className="h-8 w-8 text-white" /></div>
          <h2 className="text-2xl font-semibold text-slate-900 mb-2">Update Stocks</h2>
          <p className="text-slate-600 mb-4">Scan a vendor invoice — AI auto-extracts items, batches &amp; expiry dates.</p>
          <div className="inline-flex items-center text-teal-700 font-medium text-sm">Start scanning →</div>
        </button>
        <button onClick={() => setView('dispense')} className="group text-left rounded-2xl border-2 border-slate-200 bg-white p-8 hover:border-slate-400 hover:shadow-xl transition-all">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 grid place-items-center mb-5 group-hover:scale-110 transition-transform shadow-lg"><Receipt className="h-8 w-8 text-white" /></div>
          <h2 className="text-2xl font-semibold text-slate-900 mb-2">Patient Dispensing</h2>
          <p className="text-slate-600 mb-4">Search items, apply discounts, accept payment &amp; print a professional invoice.</p>
          <div className="inline-flex items-center text-slate-800 font-medium text-sm">New checkout →</div>
        </button>
      </div>
      <button onClick={() => setView('inventory')} className="w-full text-left rounded-xl border border-slate-200 bg-white p-5 hover:border-slate-400 hover:shadow-md transition">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-slate-100 grid place-items-center"><Search className="h-5 w-5 text-slate-700" /></div>
          <div><div className="font-medium text-slate-900">Browse Inventory</div><div className="text-sm text-slate-500">Search items, view stock levels (read-only)</div></div>
        </div>
      </button>
    </div>
  )
}

// ---------- Doctor Dashboard with Last/This Month boxes ----------
function DoctorDashboard({ setView, settings }) {
  const [stats, setStats] = useState(null)
  const [monthly, setMonthly] = useState(null)
  const [velocity, setVelocity] = useState(null)
  const sym = settings?.currency_symbol || '₹'
  useEffect(() => {
    api('/dashboard/stats').then(setStats).catch(() => {})
    api('/analytics/monthly').then(setMonthly).catch(() => {})
    api('/analytics/velocity').then(setVelocity).catch(() => {})
  }, [])
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Clinic Overview</h1>
          <p className="text-slate-500 mt-1">{settings?.clinic_name || 'Your clinic'} · live operations</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setView('reports')}><FileBarChart className="h-4 w-4 mr-2" /> Reports</Button>
          <Button onClick={() => setView('scan')} className="bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700"><ScanLine className="h-4 w-4 mr-2" /> Scan</Button>
        </div>
      </div>

      {/* Two analytical boxes at top */}
      <div className="grid md:grid-cols-2 gap-5 mb-6">
        <MonthBox title="Last Month Consolidated" data={monthly?.lastMonth} sym={sym} variant="slate" />
        <MonthBox title="This Month Progress" data={monthly?.thisMonth} sym={sym} variant="teal" live />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat icon={<Package />} label="Total items" value={stats?.totalItems ?? '—'} grad="from-teal-500 to-emerald-600" />
        <Stat icon={<TrendingDown />} label="Low stock" value={stats?.lowStock ?? '—'} grad="from-amber-500 to-orange-600" />
        <Stat icon={<Calendar />} label="Expiring ≤90d" value={stats?.expiringSoon ?? '—'} grad="from-rose-500 to-pink-600" />
        <Stat icon={<Receipt />} label="Dispensed total" value={stats?.dispensing ?? '—'} grad="from-emerald-500 to-green-600" />
      </div>

      <div className="grid lg:grid-cols-2 gap-5 mb-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2"><Zap className="h-4 w-4 text-emerald-600" /> High-Running Items <span className="text-xs font-normal text-slate-500">(last 90 days)</span></CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {(velocity?.highRunning || []).slice(0, 8).map((r, i) => (
                <div key={r.name} className="flex items-center justify-between border-b last:border-0 pb-2 last:pb-0">
                  <div className="flex items-center gap-2 min-w-0"><span className="h-6 w-6 rounded-full bg-emerald-100 text-emerald-700 text-xs grid place-items-center font-semibold">{i + 1}</span><span className="truncate text-sm font-medium">{r.name}</span></div>
                  <div className="text-right shrink-0"><div className="text-sm font-semibold">{r.qty} dispensed</div><div className="text-xs text-slate-500">{fmt(r.revenue, sym)}</div></div>
                </div>
              ))}
              {!velocity?.highRunning?.length && <div className="text-sm text-slate-400 py-6 text-center">No dispensing activity in last 90 days.</div>}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-rose-500" /> Dead Stock <span className="text-xs font-normal text-slate-500">(no movement, 90 days)</span></CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {(velocity?.dead || []).slice(0, 8).map(d => (
                <div key={d.name} className="flex items-center justify-between border-b last:border-0 pb-2 last:pb-0">
                  <span className="truncate text-sm font-medium">{d.name}</span>
                  <div className="text-right shrink-0"><div className="text-sm">{d.quantity} in stock</div><div className="text-xs text-slate-500">{fmt(d.value, sym)} value</div></div>
                </div>
              ))}
              {!velocity?.dead?.length && <div className="text-sm text-slate-400 py-6 text-center">No dead stock detected — well managed!</div>}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div><CardTitle className="text-base">Recent stock additions</CardTitle><CardDescription>Latest items added to inventory</CardDescription></div>
          <Button variant="ghost" size="sm" onClick={() => setView('inventory')}>View all →</Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Item</TableHead><TableHead>Batch</TableHead><TableHead className="text-right">Qty</TableHead><TableHead>Expiry</TableHead><TableHead className="text-right">MRP</TableHead></TableRow></TableHeader>
              <TableBody>
                {(stats?.recent || []).map(r => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium"><div className="flex items-center gap-2">{r.cold_storage && <Snowflake className="h-3.5 w-3.5 text-sky-500" />}{r.name}{r.dosage ? <span className="text-xs text-slate-500">{r.dosage}</span> : null}</div></TableCell>
                    <TableCell className="font-mono text-xs">{r.batch_number || '—'}</TableCell>
                    <TableCell className="text-right">{r.quantity} {r.unit || ''}</TableCell>
                    <TableCell className="text-sm text-slate-600">{r.expiry_date || '—'}</TableCell>
                    <TableCell className="text-right text-sm">{r.mrp ? fmt(r.mrp, sym) : '—'}</TableCell>
                  </TableRow>
                ))}
                {!stats?.recent?.length && <TableRow><TableCell colSpan={5} className="text-center text-slate-400 py-8">No items yet — scan your first invoice!</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
function MonthBox({ title, data, sym, variant, live }) {
  const styles = variant === 'teal'
    ? { card: 'border-teal-200 bg-gradient-to-br from-teal-50/80 to-emerald-50', title: 'text-teal-700', label: 'text-teal-700/60' }
    : { card: 'border-slate-200 bg-gradient-to-br from-slate-50 to-white', title: 'text-slate-700', label: 'text-slate-500' }
  return (
    <Card className={`border-2 ${styles.card}`}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className={`text-sm font-semibold ${styles.title} flex items-center gap-2`}>{title} {live && <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />}</div>
            <div className={`text-xs ${styles.label}`}>{data?.month || '—'}</div>
          </div>
          <Badge variant="secondary" className="text-[10px]">{data?.invoicesRaised ?? 0} invoices</Badge>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Metric label="Revenue" value={fmt(data?.revenue || 0, sym)} color="emerald" />
          <Metric label="Stock spent" value={fmt(data?.stockSpent || 0, sym)} color="rose" />
          <Metric label="Net" value={fmt(data?.profit || 0, sym)} color={data?.profit >= 0 ? 'teal' : 'rose'} bold />
        </div>
      </CardContent>
    </Card>
  )
}
function Metric({ label, value, color, bold }) {
  const c = { emerald: 'text-emerald-700', rose: 'text-rose-700', teal: 'text-teal-700' }[color] || 'text-slate-700'
  return <div><div className="text-[11px] uppercase tracking-wide text-slate-500 font-medium">{label}</div><div className={`mt-0.5 ${c} ${bold ? 'text-2xl font-bold' : 'text-xl font-semibold'}`}>{value}</div></div>
}
function Stat({ icon, label, value, grad }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div><div className="text-xs uppercase tracking-wide text-slate-500 font-medium">{label}</div><div className="text-3xl font-semibold text-slate-900 mt-1">{value}</div></div>
          <div className={`h-11 w-11 rounded-xl bg-gradient-to-br ${grad} grid place-items-center text-white shadow-sm`}>{icon}</div>
        </div>
      </CardContent>
    </Card>
  )
}

// ---------- Scan Workflow ----------
function ScanWorkflow({ setView, settings }) {
  const [step, setStep] = useState('capture')
  const [imageDataUrl, setImageDataUrl] = useState(null)
  const [parsed, setParsed] = useState(null)
  const [scanId, setScanId] = useState(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [committing, setCommitting] = useState(false)
  const [result, setResult] = useState(null)
  const videoRef = useRef(null); const streamRef = useRef(null); const canvasRef = useRef(null)
  const [cameraOn, setCameraOn] = useState(false); const [cameraError, setCameraError] = useState('')
  const [selectedDevice, setSelectedDevice] = useState('webcam')
  const networkDevices = settings?.network_devices || []

  async function startCamera() {
    setCameraError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 3840 },
          height: { ideal: 2160 },
        }
      })
      streamRef.current = stream
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play() }
      setCameraOn(true)
    } catch (e) { setCameraError('Camera unavailable. Use file upload or a configured scanner instead.') }
  }
  function stopCamera() { if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null } setCameraOn(false) }
  useEffect(() => { return () => stopCamera() }, [])

  function capturePhoto() {
    if (!videoRef.current) return
    const v = videoRef.current
    const canvas = canvasRef.current || document.createElement('canvas')
    // Capture 100% of the raw frame at native resolution, preserving aspect ratio
    const w = v.videoWidth
    const h = v.videoHeight
    if (!w || !h) { toast.error('Camera not ready yet'); return }
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.drawImage(v, 0, 0, w, h)
    setImageDataUrl(canvas.toDataURL('image/jpeg', 0.92))
    stopCamera()
  }
  function onFile(e) {
    const f = e.target.files?.[0]; if (!f) return
    // EXIF-aware decode: createImageBitmap with imageOrientation 'from-image' applies any EXIF rotation
    // so the canvas/preview always shows the document in its correct upright orientation.
    ;(async () => {
      try {
        const bitmap = await createImageBitmap(f, { imageOrientation: 'from-image' })
        const c = document.createElement('canvas')
        c.width = bitmap.width
        c.height = bitmap.height
        c.getContext('2d').drawImage(bitmap, 0, 0)
        setImageDataUrl(c.toDataURL('image/jpeg', 0.92))
        bitmap.close && bitmap.close()
      } catch {
        // Fallback: plain FileReader if createImageBitmap fails
        const r = new FileReader()
        r.onload = () => setImageDataUrl(String(r.result))
        r.readAsDataURL(f)
      }
      stopCamera()
    })()
  }
  function rotate90() {
    if (!imageDataUrl) return
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = img.height
      c.height = img.width
      const ctx = c.getContext('2d')
      ctx.translate(c.width, 0)
      ctx.rotate(Math.PI / 2)
      ctx.drawImage(img, 0, 0)
      setImageDataUrl(c.toDataURL('image/jpeg', 0.92))
    }
    img.src = imageDataUrl
  }
  async function runScan() {
    if (!imageDataUrl) return
    setStep('scanning')
    try {
      const data = await api('/scan/parse', { method: 'POST', body: JSON.stringify({ imageDataUrl }) })
      setParsed(data); setScanId(data.scanId); setStep('review'); toast.success(`Parsed ${data.items?.length || 0} items`)
    } catch (e) { toast.error(e.message); setStep('capture') }
  }
  function updateItem(idx, field, value) { setParsed(p => { const items = [...p.items]; items[idx] = { ...items[idx], [field]: value }; return { ...p, items } }) }
  function removeItem(idx) { setParsed(p => ({ ...p, items: p.items.filter((_, i) => i !== idx) })) }
  function addBlankItem() { setParsed(p => ({ ...p, items: [...(p.items || []), { name: '', category: 'medicine', batch_number: '', quantity: 1, unit: '', expiry_date: '', unit_price: null, mrp: null, cold_storage: false }] })) }
  async function commit() {
    setCommitting(true)
    try {
      const data = await api('/scan/commit', { method: 'POST', body: JSON.stringify({ scanId, items: parsed.items, vendor_name: parsed.vendor_name, invoice_number: parsed.invoice_number, invoice_date: parsed.invoice_date }) })
      setResult(data); setConfirmOpen(false); setStep('done'); toast.success(`${data.addedCount} items added`)
    } catch (e) { toast.error(e.message) } finally { setCommitting(false) }
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <div><h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900">Scan Vendor Invoice</h1><p className="text-slate-500">Capture an invoice — AI extracts every line.</p></div>
        <Button variant="ghost" onClick={() => setView('dashboard')}>← Back</Button>
      </div>
      <StepIndicator step={step} />

      {step === 'capture' && (
        <Card className="mt-6">
          <CardContent className="p-6 space-y-4">
            <div className="flex flex-wrap gap-2 items-center">
              <Label className="text-xs uppercase text-slate-500">Scanner source:</Label>
              <select value={selectedDevice} onChange={e => setSelectedDevice(e.target.value)} className="h-9 text-sm rounded-md border border-input bg-background px-2">
                <option value="webcam">Webcam (this device)</option>
                <option value="upload">Upload file</option>
                {networkDevices.map((d, i) => <option key={i} value={`net-${i}`}>{d.name} ({d.ip})</option>)}
              </select>
              <span className="text-xs text-slate-400">Configure additional scanners in Settings</span>
            </div>
            <div className="w-full rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 overflow-auto grid place-items-center relative min-h-[320px] max-h-[75vh]">
              {imageDataUrl ? <img src={imageDataUrl} alt="captured" className="object-contain max-w-full h-auto w-auto max-h-[72vh]" />
                : cameraOn ? <video ref={videoRef} className="w-full h-auto max-h-[72vh] object-contain bg-black" playsInline muted />
                : (<div className="text-center text-slate-400 p-8"><Camera className="h-12 w-12 mx-auto mb-3 opacity-50" /><p className="font-medium text-slate-600">Live scanner preview</p><p className="text-sm">Start the camera or upload an invoice image</p></div>)}
              {cameraOn && (<div className="sticky bottom-3 flex justify-center pointer-events-none w-full"><Button onClick={capturePhoto} size="lg" className="rounded-full h-14 w-14 p-0 bg-white text-slate-900 hover:bg-slate-100 shadow-lg ring-4 ring-white/40 pointer-events-auto"><div className="h-10 w-10 rounded-full border-2 border-slate-900" /></Button></div>)}
            </div>
            <canvas ref={canvasRef} className="hidden" />
            {cameraError && <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2">{cameraError}</div>}
            <div className="flex flex-wrap gap-3">
              {!cameraOn && !imageDataUrl && selectedDevice === 'webcam' && <Button onClick={startCamera} className="bg-teal-600 hover:bg-teal-700"><Camera className="h-4 w-4 mr-2" /> Start camera</Button>}
              {!cameraOn && (
                <label className="inline-flex items-center gap-2 h-10 px-4 rounded-md border border-slate-200 bg-white text-sm font-medium hover:bg-slate-50 cursor-pointer">
                  <Upload className="h-4 w-4" /> Upload image
                  <input type="file" accept="image/*" className="hidden" onChange={onFile} />
                </label>
              )}
              {imageDataUrl && (<>
                <Button variant="outline" onClick={() => setImageDataUrl(null)}>Retake</Button>
                <Button variant="outline" onClick={rotate90} title="Rotate 90°"><RotateCw className="h-4 w-4 mr-2" /> Rotate 90°</Button>
                <Button onClick={runScan} size="lg" className="bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700"><Sparkles className="h-4 w-4 mr-2" /> Scan with AI</Button>
              </>)}
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'scanning' && (
        <Card className="mt-6"><CardContent className="p-12 text-center">
          <div className="relative inline-block"><Loader2 className="h-16 w-16 text-teal-600 animate-spin" /><Sparkles className="h-6 w-6 text-emerald-500 absolute -top-1 -right-1 animate-pulse" /></div>
          <h2 className="mt-6 text-xl font-semibold text-slate-900">Reading your invoice…</h2>
          <p className="text-slate-500 mt-1">Gemini AI extracting items, batches &amp; expiry</p>
        </CardContent></Card>
      )}

      {step === 'review' && parsed && (
        <Card className="mt-6">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><CardTitle>Review extracted items</CardTitle><CardDescription>Edit anything that looks off, then confirm.</CardDescription></div>
              <div className="text-right text-sm space-y-1">
                {parsed.vendor_name && <div><span className="text-slate-500">Vendor:</span> <span className="font-medium">{parsed.vendor_name}</span></div>}
                {parsed.invoice_number && <div><span className="text-slate-500">Invoice #:</span> <span className="font-mono">{parsed.invoice_number}</span></div>}
                {parsed.invoice_date && <div><span className="text-slate-500">Date:</span> {parsed.invoice_date}</div>}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <Table>
                <TableHeader className="bg-slate-50"><TableRow>
                  <TableHead>Item</TableHead><TableHead>Dosage</TableHead><TableHead>Category</TableHead><TableHead>Batch</TableHead>
                  <TableHead className="w-20">Qty</TableHead><TableHead className="w-20">Unit</TableHead><TableHead>Expiry</TableHead>
                  <TableHead className="w-24">Cost</TableHead><TableHead className="w-24">MRP</TableHead><TableHead className="w-12"></TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {(parsed.items || []).map((it, idx) => (
                    <TableRow key={idx}>
                      <TableCell><div className="flex items-center gap-2">{it.cold_storage && <Snowflake className="h-3.5 w-3.5 text-sky-500 shrink-0" />}<Input value={it.name || ''} onChange={e => updateItem(idx, 'name', e.target.value)} className="h-8 min-w-[160px]" /></div></TableCell>
                      <TableCell><Input value={it.dosage || ''} onChange={e => updateItem(idx, 'dosage', e.target.value)} className="h-8 min-w-[80px]" placeholder="500mg" /></TableCell>
                      <TableCell>
                        <select value={it.category || 'medicine'} onChange={e => updateItem(idx, 'category', e.target.value)} className="h-8 text-sm rounded-md border border-input bg-background px-2">
                          <option value="medicine">Medicine</option><option value="vaccine">Vaccine</option><option value="injection">Injection</option><option value="instrument">Instrument</option><option value="consumable">Consumable</option>
                        </select>
                      </TableCell>
                      <TableCell><Input value={it.batch_number || ''} onChange={e => updateItem(idx, 'batch_number', e.target.value)} className="h-8 font-mono text-xs min-w-[90px]" /></TableCell>
                      <TableCell><Input type="number" value={it.quantity ?? ''} onChange={e => updateItem(idx, 'quantity', Number(e.target.value))} className="h-8" /></TableCell>
                      <TableCell><Input value={it.unit || ''} onChange={e => updateItem(idx, 'unit', e.target.value)} className="h-8" /></TableCell>
                      <TableCell><Input type="date" value={it.expiry_date || ''} onChange={e => updateItem(idx, 'expiry_date', e.target.value)} className="h-8 min-w-[130px]" /></TableCell>
                      <TableCell><Input type="number" step="0.01" value={it.unit_price ?? ''} onChange={e => updateItem(idx, 'unit_price', e.target.value === '' ? null : Number(e.target.value))} className="h-8" /></TableCell>
                      <TableCell><Input type="number" step="0.01" value={it.mrp ?? ''} onChange={e => updateItem(idx, 'mrp', e.target.value === '' ? null : Number(e.target.value))} className="h-8" /></TableCell>
                      <TableCell><Button variant="ghost" size="icon" className="h-7 w-7 text-rose-500" onClick={() => removeItem(idx)}>×</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <Button variant="outline" size="sm" onClick={addBlankItem}><Plus className="h-3.5 w-3.5 mr-1" /> Add row</Button>
              <div className="text-sm text-slate-600">{parsed.items?.length || 0} items ready</div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3 justify-end">
              <Button variant="outline" onClick={() => setStep('capture')}>Back</Button>
              <Button size="lg" className="bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700" onClick={() => setConfirmOpen(true)} disabled={!parsed.items?.length}><CheckCircle2 className="h-4 w-4 mr-2" /> Confirm &amp; Apply Changes</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'done' && result && (
        <Card className="mt-6"><CardContent className="p-12 text-center">
          <div className="h-20 w-20 rounded-full bg-emerald-50 grid place-items-center mx-auto"><CheckCircle2 className="h-12 w-12 text-emerald-600" /></div>
          <h2 className="mt-6 text-2xl font-semibold text-slate-900">Stock updated successfully</h2>
          <p className="text-slate-500 mt-1">{result.addedCount} items added · Stock invoice <span className="font-mono">{result.stock_invoice_number}</span></p>
          <div className="mt-8 flex justify-center gap-3">
            <Button variant="outline" onClick={() => { setStep('capture'); setImageDataUrl(null); setParsed(null); setResult(null) }}>Scan another</Button>
            <Button onClick={() => setView('dashboard')} className="bg-teal-600 hover:bg-teal-700">Back to dashboard</Button>
          </div>
        </CardContent></Card>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Confirm &amp; Apply Changes</DialogTitle><DialogDescription>About to add <b>{parsed?.items?.length || 0}</b> items to live inventory. This will update the master stock count.</DialogDescription></DialogHeader>
          <div className="max-h-60 overflow-y-auto text-sm border rounded-md p-3 bg-slate-50">
            {(parsed?.items || []).map((it, i) => (
              <div key={i} className="flex justify-between py-1 border-b last:border-0 border-slate-200"><span className="truncate">{it.name || 'Unnamed'} <span className="text-slate-400 text-xs">({it.batch_number || 'no batch'})</span></span><span className="font-medium">{it.quantity} {it.unit || ''}</span></div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={committing}>Cancel</Button>
            <Button onClick={commit} disabled={committing} className="bg-emerald-600 hover:bg-emerald-700">{committing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Yes, apply to inventory'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
function StepIndicator({ step }) {
  const steps = [{ id: 'capture', label: 'Capture' }, { id: 'scanning', label: 'AI Scan' }, { id: 'review', label: 'Review' }, { id: 'done', label: 'Apply' }]
  const i0 = steps.findIndex(s => s.id === step)
  return (
    <div className="flex items-center gap-2">
      {steps.map((s, i) => (
        <div key={s.id} className="flex items-center gap-2 flex-1">
          <div className={`h-8 w-8 rounded-full grid place-items-center text-xs font-medium ${i <= i0 ? 'bg-teal-600 text-white' : 'bg-slate-200 text-slate-500'}`}>{i + 1}</div>
          <span className={`text-sm font-medium ${i <= i0 ? 'text-slate-900' : 'text-slate-400'}`}>{s.label}</span>
          {i < steps.length - 1 && <div className={`flex-1 h-0.5 ${i < i0 ? 'bg-teal-600' : 'bg-slate-200'}`} />}
        </div>
      ))}
    </div>
  )
}

// ---------- Smart Dispensing ----------
function DispensingPage({ setView, settings }) {
  const [patientName, setPatientName] = useState('')
  const [patientPhone, setPatientPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [cart, setCart] = useState([])
  const [discountPct, setDiscountPct] = useState('')
  const [payment, setPayment] = useState('Cash')
  const [loading, setLoading] = useState(false)
  const [resultInvoice, setResultInvoice] = useState(null)
  const sym = settings?.currency_symbol || '₹'

  // Search/autocomplete
  const [search, setSearch] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [showSuggest, setShowSuggest] = useState(false)
  useEffect(() => {
    if (!search.trim()) { setSuggestions([]); return }
    const h = setTimeout(async () => {
      try { const { items } = await api(`/inventory/search?q=${encodeURIComponent(search)}`); setSuggestions(items) } catch {}
    }, 200)
    return () => clearTimeout(h)
  }, [search])

  function addToCart(item) {
    setCart(c => {
      const existing = c.find(x => x.inventory_id === item.id)
      if (existing) return c.map(x => x.inventory_id === item.id ? { ...x, quantity: x.quantity + 1 } : x)
      return [...c, {
        inventory_id: item.id, name: item.name, dosage: item.dosage, batch_number: item.batch_number,
        expiry_date: item.expiry_date, available: item.quantity, unit_price: item.mrp ?? item.unit_price ?? 0, quantity: 1, unit: item.unit,
      }]
    })
    setSearch(''); setSuggestions([]); setShowSuggest(false)
  }
  function updateCart(idx, field, value) { setCart(c => c.map((x, i) => i === idx ? { ...x, [field]: value } : x)) }
  function removeCart(idx) { setCart(c => c.filter((_, i) => i !== idx)) }

  const subtotal = useMemo(() => cart.reduce((s, x) => s + (Number(x.quantity) || 0) * (Number(x.unit_price) || 0), 0), [cart])
  const discountPctNum = Number(discountPct) || 0
  const discountAmt = (subtotal * discountPctNum) / 100
  const total = subtotal - discountAmt

  async function checkout() {
    if (!cart.length) return toast.error('Add at least one item')
    for (const it of cart) if (it.quantity > it.available) return toast.error(`${it.name}: only ${it.available} available`)
    setLoading(true)
    try {
      const { invoice } = await api('/dispensing', {
        method: 'POST',
        body: JSON.stringify({ notes, patient_name: patientName, patient_phone: patientPhone, items: cart.map(c => ({ inventory_id: c.inventory_id, quantity: c.quantity, unit_price: c.unit_price })), discount_pct: discountPctNum, payment_method: payment })
      })
      setResultInvoice(invoice); setCart([]); setNotes(''); setPatientName(''); setPatientPhone(''); setDiscountPct(''); setPayment('Cash')
    } catch (e) { toast.error(e.message) } finally { setLoading(false) }
  }

  function printInvoice() { window.print() }

  // If invoice was just created, show the finalised printable invoice on-screen
  if (resultInvoice) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-full bg-emerald-50 grid place-items-center"><CheckCircle2 className="h-5 w-5 text-emerald-600" /></div>
            <div>
              <div className="font-semibold text-slate-900">Invoice saved</div>
              <div className="text-xs text-slate-500">{resultInvoice.invoice_number} · {fmt(resultInvoice.total, sym)} ({resultInvoice.payment_method})</div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setResultInvoice(null)}>New invoice</Button>
            <Button onClick={() => setView('dashboard')} variant="outline">Done</Button>
            <Button onClick={printInvoice} className="bg-teal-600 hover:bg-teal-700"><Printer className="h-4 w-4 mr-2" /> Print / Save PDF</Button>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <FinalisedInvoice inv={resultInvoice} settings={settings} sym={sym} />
        </div>
        <p className="mt-3 text-xs text-slate-500 text-center print:hidden">Tip: in the browser print dialog, choose "Save as PDF" as the destination to keep a digital copy.</p>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <div><h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900">Patient Dispensing</h1><p className="text-slate-500">Smart checkout with autocomplete &amp; live stock check.</p></div>
        <Button variant="ghost" onClick={() => setView('dashboard')}>← Back</Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-5 print:hidden">
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Patient details</CardTitle></CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Patient name</Label><Input value={patientName} onChange={e => setPatientName(e.target.value)} placeholder="Mrs. Sharma" /></div>
              <div className="space-y-1.5"><Label>Phone (optional)</Label><Input value={patientPhone} onChange={e => setPatientPhone(e.target.value)} placeholder="+91 …" /></div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add items</CardTitle>
              <CardDescription>Start typing to search inventory…</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="relative">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input className="pl-9 h-11" placeholder="Search medicine, vaccine, instrument…" value={search}
                  onChange={e => { setSearch(e.target.value); setShowSuggest(true) }}
                  onFocus={() => setShowSuggest(true)} />
                {showSuggest && suggestions.length > 0 && (
                  <div className="absolute z-30 left-0 right-0 top-full mt-1 max-h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl">
                    {suggestions.map(s => (
                      <button key={s.id} onClick={() => addToCart(s)} className="w-full text-left px-4 py-2.5 hover:bg-teal-50 border-b last:border-0 border-slate-100">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 flex items-center gap-2 truncate">
                              {s.cold_storage && <Snowflake className="h-3 w-3 text-sky-500" />}
                              {s.name}{s.dosage ? <span className="text-xs text-slate-500">· {s.dosage}</span> : null}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-3 mt-0.5">
                              <span>Batch: <span className="font-mono">{s.batch_number || '—'}</span></span>
                              <span>Exp: {s.expiry_date || '—'}</span>
                              <span className={`font-medium ${s.quantity < 10 ? 'text-amber-700' : 'text-emerald-700'}`}>Stock: {s.quantity} {s.unit || ''}</span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-semibold">{fmt(s.mrp || s.unit_price || 0, sym)}</div>
                            <div className="text-[10px] text-slate-400 uppercase">MRP</div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-4 overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow><TableHead>Item</TableHead><TableHead>Batch/Exp</TableHead><TableHead className="w-24">Avail</TableHead><TableHead className="w-24">Qty</TableHead><TableHead className="w-28">Price</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="w-12"></TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {cart.map((c, idx) => {
                      const lineTotal = (Number(c.quantity) || 0) * (Number(c.unit_price) || 0)
                      const over = c.quantity > c.available
                      return (
                        <TableRow key={idx} className={over ? 'bg-rose-50/50' : ''}>
                          <TableCell>
                            <div className="font-medium text-sm">{c.name}{c.dosage && <span className="text-xs text-slate-500"> · {c.dosage}</span>}</div>
                          </TableCell>
                          <TableCell className="text-xs text-slate-600"><div className="font-mono">{c.batch_number || '—'}</div><div>{c.expiry_date || '—'}</div></TableCell>
                          <TableCell className="text-sm">{c.available} {c.unit || ''}</TableCell>
                          <TableCell><Input type="number" min="1" value={c.quantity} onChange={e => updateCart(idx, 'quantity', Number(e.target.value))} className={`h-8 ${over ? 'border-rose-400' : ''}`} /></TableCell>
                          <TableCell><Input type="number" step="0.01" value={c.unit_price} onChange={e => updateCart(idx, 'unit_price', Number(e.target.value))} className="h-8" /></TableCell>
                          <TableCell className="text-right font-medium">{fmt(lineTotal, sym)}</TableCell>
                          <TableCell><Button variant="ghost" size="icon" className="h-7 w-7 text-rose-500" onClick={() => removeCart(idx)}><Trash2 className="h-3.5 w-3.5" /></Button></TableCell>
                        </TableRow>
                      )
                    })}
                    {!cart.length && <TableRow><TableCell colSpan={7} className="text-center text-slate-400 py-8">Cart is empty — search to add items.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Notes</CardTitle></CardHeader>
            <CardContent><Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Dosage instructions, allergies, follow-up notes…" className="min-h-[100px]" /></CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="sticky top-20">
            <CardHeader><CardTitle className="text-base">Bill summary</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Row label="Subtotal" value={fmt(subtotal, sym)} />
              <div className="space-y-1.5">
                <Label className="text-xs">Discount (%)</Label>
                <Input
                  type="number" min="0" max="100" step="1"
                  inputMode="numeric"
                  value={discountPct}
                  onChange={e => setDiscountPct(e.target.value.replace(/[^0-9.]/g, ''))}
                  onFocus={e => e.target.select()}
                  placeholder="0"
                  className="h-9"
                />
              </div>
              <Row label={`Discount (${discountPctNum}%)`} value={`− ${fmt(discountAmt, sym)}`} muted />
              <div className="border-t pt-3 flex items-baseline justify-between">
                <span className="text-sm text-slate-600">Total</span>
                <span className="text-2xl font-bold text-teal-700">{fmt(total, sym)}</span>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Payment method</Label>
                <select value={payment} onChange={e => setPayment(e.target.value)} className="w-full h-9 text-sm rounded-md border border-input bg-background px-3">
                  <option>Cash</option><option>Card</option><option>UPI</option><option>Bank Transfer</option><option>Insurance</option><option>Other</option>
                </select>
              </div>
              <Button onClick={checkout} disabled={loading || !cart.length} size="lg" className="w-full mt-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Receipt className="h-4 w-4 mr-2" /> Create &amp; Save Invoice</>}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Printable/finalised invoice now displayed inline above when resultInvoice is set */}
    </div>
  )
}
function Row({ label, value, muted }) { return <div className="flex justify-between items-center text-sm"><span className="text-slate-500">{label}</span><span className={muted ? 'text-slate-500' : 'font-medium'}>{value}</span></div> }

function FinalisedInvoice({ inv, settings, sym }) {
  return (
    <div className="p-8 md:p-12 text-slate-900 bg-white print:p-8" id="printable-invoice">
      <div className="flex justify-between items-start border-b-2 border-slate-900 pb-5 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 grid place-items-center"><Stethoscope className="h-5 w-5 text-white" /></div>
            <h1 className="text-2xl font-bold">{settings?.clinic_name || 'Clinic'}</h1>
          </div>
          <div className="text-sm text-slate-700">{settings?.clinic_address}</div>
          {settings?.clinic_phone && <div className="text-sm text-slate-700">Tel: {settings.clinic_phone}</div>}
          {settings?.clinic_email && <div className="text-sm text-slate-700">{settings.clinic_email}</div>}
          {settings?.tax_id && <div className="text-xs text-slate-500 mt-1">GSTIN/Tax ID: {settings.tax_id}</div>}
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold tracking-tight">INVOICE</div>
          <div className="text-sm mt-2 font-mono">{inv.invoice_number}</div>
          <div className="text-sm text-slate-600">{new Date(inv.created_at).toLocaleString()}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-6 mb-6">
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500 font-medium mb-1">Patient</div>
          <div className="font-semibold text-base">{inv.patient_name || 'Walk-in customer'}</div>
          {inv.patient_phone && <div className="text-sm text-slate-700">{inv.patient_phone}</div>}
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-wide text-slate-500 font-medium mb-1">Payment</div>
          <div className="font-semibold">{inv.payment_method}</div>
        </div>
      </div>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-slate-100 text-left">
            <th className="p-2.5 border border-slate-300 w-10">#</th>
            <th className="p-2.5 border border-slate-300">Item</th>
            <th className="p-2.5 border border-slate-300">Batch</th>
            <th className="p-2.5 border border-slate-300">Expiry</th>
            <th className="p-2.5 border border-slate-300 text-right w-16">Qty</th>
            <th className="p-2.5 border border-slate-300 text-right w-24">Rate</th>
            <th className="p-2.5 border border-slate-300 text-right w-28">Amount</th>
          </tr>
        </thead>
        <tbody>
          {(inv.items || []).map((it, i) => (
            <tr key={i}>
              <td className="p-2.5 border border-slate-300">{i + 1}</td>
              <td className="p-2.5 border border-slate-300">{it.name}{it.dosage ? <span className="text-slate-500"> · {it.dosage}</span> : ''}</td>
              <td className="p-2.5 border border-slate-300 font-mono text-xs">{it.batch_number || '—'}</td>
              <td className="p-2.5 border border-slate-300 text-xs">{it.expiry_date || '—'}</td>
              <td className="p-2.5 border border-slate-300 text-right">{it.quantity}</td>
              <td className="p-2.5 border border-slate-300 text-right">{fmt(it.unit_price, sym)}</td>
              <td className="p-2.5 border border-slate-300 text-right font-medium">{fmt(it.line_total, sym)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-6 flex justify-end">
        <div className="w-80 space-y-1.5 text-sm">
          <div className="flex justify-between"><span className="text-slate-600">Subtotal</span><span>{fmt(inv.subtotal, sym)}</span></div>
          <div className="flex justify-between"><span className="text-slate-600">Discount ({inv.discount_pct || 0}%)</span><span>− {fmt(inv.discount_amount, sym)}</span></div>
          <div className="flex justify-between border-t-2 border-slate-900 pt-2 mt-2 font-bold text-lg"><span>TOTAL</span><span>{fmt(inv.total, sym)}</span></div>
        </div>
      </div>
      {inv.notes && (
        <div className="mt-8 pt-4 border-t border-slate-200">
          <div className="text-xs uppercase tracking-wide text-slate-500 font-medium mb-1">Notes</div>
          <div className="text-sm whitespace-pre-wrap text-slate-700">{inv.notes}</div>
        </div>
      )}
      <div className="mt-12 pt-4 border-t border-slate-200 text-center text-xs text-slate-500">
        Thank you for visiting {settings?.clinic_name || 'our clinic'}. Get well soon.
      </div>
    </div>
  )
}

// ---------- Inventory ----------
function InventoryPage({ user, settings }) {
  const [items, setItems] = useState([]); const [q, setQ] = useState(''); const [loading, setLoading] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const sym = settings?.currency_symbol || '₹'
  const isDoctor = user.role === 'doctor'
  async function load() {
    setLoading(true)
    try { const data = await api('/inventory' + (q ? `?q=${encodeURIComponent(q)}` : '')); setItems(data.items || []) } catch (e) { toast.error(e.message) } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  async function del(id) { if (!confirm('Delete this item?')) return; try { await api(`/inventory/${id}`, { method: 'DELETE' }); toast.success('Deleted'); load() } catch (e) { toast.error(e.message) } }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div><h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900">Inventory</h1><p className="text-slate-500">Live stock across all categories.</p></div>
        {isDoctor && <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-2" /> Add item</Button>}
      </div>
      <Card>
        <CardContent className="p-5">
          <div className="flex gap-3 mb-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" placeholder="Search by name…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && load()} />
            </div>
            <Button onClick={load} variant="outline">Search</Button>
          </div>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader className="bg-slate-50"><TableRow>
                <TableHead>Item</TableHead><TableHead>Category</TableHead><TableHead>Batch</TableHead>
                <TableHead className="text-right">Qty</TableHead><TableHead>Expiry</TableHead>
                <TableHead className="text-right">MRP</TableHead><TableHead>Status</TableHead>
                {isDoctor && <TableHead className="w-12"></TableHead>}
              </TableRow></TableHeader>
              <TableBody>
                {items.map(it => {
                  const low = it.quantity <= (it.low_stock_threshold || 10)
                  const exp = it.expiry_date && new Date(it.expiry_date) < new Date(Date.now() + 90*24*3600*1000)
                  return (
                    <TableRow key={it.id}>
                      <TableCell className="font-medium"><div className="flex items-center gap-2">{it.cold_storage && <Snowflake className="h-3.5 w-3.5 text-sky-500" />}<div><div>{it.name}</div>{it.dosage && <div className="text-xs text-slate-500">{it.dosage}</div>}</div></div></TableCell>
                      <TableCell className="capitalize text-sm">{it.category}</TableCell>
                      <TableCell className="font-mono text-xs">{it.batch_number || '—'}</TableCell>
                      <TableCell className="text-right">{it.quantity} {it.unit || ''}</TableCell>
                      <TableCell className="text-sm">{it.expiry_date || '—'}</TableCell>
                      <TableCell className="text-right text-sm">{it.mrp ? fmt(it.mrp, sym) : '—'}</TableCell>
                      <TableCell><div className="flex gap-1 flex-wrap">{low && <Badge variant="destructive" className="text-[10px]">Low</Badge>}{exp && <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 text-[10px]">Expiring</Badge>}{!low && !exp && <Badge variant="secondary" className="text-[10px]">OK</Badge>}</div></TableCell>
                      {isDoctor && <TableCell><Button variant="ghost" size="icon" className="h-7 w-7 text-rose-500" onClick={() => del(it.id)}><Trash2 className="h-3.5 w-3.5" /></Button></TableCell>}
                    </TableRow>
                  )
                })}
                {!items.length && !loading && <TableRow><TableCell colSpan={isDoctor ? 8 : 7} className="text-center text-slate-400 py-10">No items found.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      {isDoctor && <AddItemDialog open={addOpen} onOpenChange={setAddOpen} onSaved={load} />}
    </div>
  )
}
function AddItemDialog({ open, onOpenChange, onSaved }) {
  const [form, setForm] = useState({ name: '', dosage: '', category: 'medicine', batch_number: '', quantity: 1, unit: '', expiry_date: '', unit_price: '', mrp: '', cold_storage: false })
  function up(f, v) { setForm(s => ({ ...s, [f]: v })) }
  async function submit() {
    try { await api('/inventory', { method: 'POST', body: JSON.stringify(form) }); toast.success('Added'); onOpenChange(false); onSaved(); setForm({ name: '', dosage: '', category: 'medicine', batch_number: '', quantity: 1, unit: '', expiry_date: '', unit_price: '', mrp: '', cold_storage: false }) }
    catch (e) { toast.error(e.message) }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg"><DialogHeader><DialogTitle>Add inventory item</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 space-y-1"><Label>Name *</Label><Input value={form.name} onChange={e => up('name', e.target.value)} /></div>
          <div className="space-y-1"><Label>Dosage</Label><Input value={form.dosage} onChange={e => up('dosage', e.target.value)} placeholder="500mg" /></div>
          <div className="space-y-1"><Label>Category</Label>
            <select value={form.category} onChange={e => up('category', e.target.value)} className="w-full h-9 text-sm rounded-md border border-input bg-background px-2"><option value="medicine">Medicine</option><option value="vaccine">Vaccine</option><option value="injection">Injection</option><option value="instrument">Instrument</option><option value="consumable">Consumable</option></select>
          </div>
          <div className="space-y-1"><Label>Batch #</Label><Input value={form.batch_number} onChange={e => up('batch_number', e.target.value)} /></div>
          <div className="space-y-1"><Label>Quantity</Label><Input type="number" value={form.quantity} onChange={e => up('quantity', Number(e.target.value))} /></div>
          <div className="space-y-1"><Label>Unit</Label><Input value={form.unit} onChange={e => up('unit', e.target.value)} placeholder="tablets" /></div>
          <div className="space-y-1"><Label>Expiry date</Label><Input type="date" value={form.expiry_date} onChange={e => up('expiry_date', e.target.value)} /></div>
          <div className="space-y-1"><Label>Cost (per unit)</Label><Input type="number" step="0.01" value={form.unit_price} onChange={e => up('unit_price', e.target.value)} /></div>
          <div className="space-y-1"><Label>MRP</Label><Input type="number" step="0.01" value={form.mrp} onChange={e => up('mrp', e.target.value)} /></div>
          <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={form.cold_storage} onChange={e => up('cold_storage', e.target.checked)} /> <Snowflake className="h-3.5 w-3.5 text-sky-500" /> Requires cold storage</label>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={submit} className="bg-teal-600 hover:bg-teal-700">Save item</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ---------- History ----------
function HistoryPage({ settings }) {
  const [tab, setTab] = useState('vendor'); const [vendorInv, setVendorInv] = useState([]); const [dispInv, setDispInv] = useState([])
  const sym = settings?.currency_symbol || '₹'
  useEffect(() => {
    api('/vendor-invoices').then(d => setVendorInv(d.invoices || [])).catch(() => {})
    api('/dispensing').then(d => setDispInv(d.invoices || [])).catch(() => {})
  }, [])
  return (
    <div>
      <div className="mb-6"><h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900">Invoice History</h1><p className="text-slate-500">All vendor &amp; dispensing records.</p></div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList><TabsTrigger value="vendor">Vendor ({vendorInv.length})</TabsTrigger><TabsTrigger value="dispensing">Dispensing ({dispInv.length})</TabsTrigger></TabsList>
        <TabsContent value="vendor">
          <Card><CardContent className="p-0"><Table>
            <TableHeader className="bg-slate-50"><TableRow><TableHead>Stock #</TableHead><TableHead>Vendor</TableHead><TableHead>Original #</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Items</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
            <TableBody>{vendorInv.map(i => (
              <TableRow key={i.id}><TableCell className="font-mono text-sm">{i.stock_invoice_number}</TableCell><TableCell>{i.vendor_name || '—'}</TableCell><TableCell className="font-mono text-xs">{i.original_invoice_number || '—'}</TableCell><TableCell className="text-sm">{new Date(i.created_at).toLocaleDateString()}</TableCell><TableCell className="text-right">{i.items?.length || 0}</TableCell><TableCell className="text-right">{fmt(i.total_amount || 0, sym)}</TableCell></TableRow>
            ))}{!vendorInv.length && <TableRow><TableCell colSpan={6} className="text-center text-slate-400 py-10">No vendor invoices yet.</TableCell></TableRow>}</TableBody>
          </Table></CardContent></Card>
        </TabsContent>
        <TabsContent value="dispensing">
          <Card><CardContent className="p-0"><Table>
            <TableHeader className="bg-slate-50"><TableRow><TableHead>Invoice #</TableHead><TableHead>Patient</TableHead><TableHead>Payment</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
            <TableBody>{dispInv.map(i => (
              <TableRow key={i.id}><TableCell className="font-mono text-sm">{i.invoice_number}</TableCell><TableCell>{i.patient_name || '—'}</TableCell><TableCell><Badge variant="secondary" className="text-[10px]">{i.payment_method || 'Cash'}</Badge></TableCell><TableCell className="text-sm">{new Date(i.created_at).toLocaleDateString()}</TableCell><TableCell className="text-right font-semibold">{fmt(i.total || 0, sym)}</TableCell></TableRow>
            ))}{!dispInv.length && <TableRow><TableCell colSpan={5} className="text-center text-slate-400 py-10">No dispensing invoices yet.</TableCell></TableRow>}</TableBody>
          </Table></CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

// ---------- Settings ----------
function SettingsPage({ settings, reload }) {
  const [form, setForm] = useState(settings || {})
  const [saving, setSaving] = useState(false)
  const [newDev, setNewDev] = useState({ name: '', ip: '', type: 'printer' })
  useEffect(() => { if (settings) setForm(settings) }, [settings])
  function up(f, v) { setForm(s => ({ ...s, [f]: v })) }
  async function save() {
    setSaving(true)
    try { await api('/settings', { method: 'PUT', body: JSON.stringify(form) }); toast.success('Settings saved'); reload() } catch (e) { toast.error(e.message) } finally { setSaving(false) }
  }
  function addDevice() {
    if (!newDev.name || !newDev.ip) return toast.error('Name and IP required')
    up('network_devices', [...(form.network_devices || []), newDev])
    setNewDev({ name: '', ip: '', type: 'printer' })
  }
  function removeDevice(i) { up('network_devices', (form.network_devices || []).filter((_, idx) => idx !== i)) }
  function arrField(field, value) { up(field, value.split('\n').filter(x => x.trim())) }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6"><h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900">Settings</h1><p className="text-slate-500">Clinic details &amp; network devices.</p></div>
      <div className="space-y-5">
        <Card>
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><Building2 className="h-4 w-4" /> Clinic identity</CardTitle><CardDescription>Used on header, invoices &amp; reports.</CardDescription></CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 space-y-1"><Label>Clinic name</Label><Input value={form.clinic_name || ''} onChange={e => up('clinic_name', e.target.value)} /></div>
            <div className="sm:col-span-2 space-y-1"><Label>Address</Label><Textarea value={form.clinic_address || ''} onChange={e => up('clinic_address', e.target.value)} className="min-h-[60px]" /></div>
            <div className="space-y-1"><Label>Phone</Label><Input value={form.clinic_phone || ''} onChange={e => up('clinic_phone', e.target.value)} /></div>
            <div className="space-y-1"><Label>Email</Label><Input value={form.clinic_email || ''} onChange={e => up('clinic_email', e.target.value)} /></div>
            <div className="space-y-1"><Label>Tax ID / GSTIN</Label><Input value={form.tax_id || ''} onChange={e => up('tax_id', e.target.value)} /></div>
            <div className="space-y-1"><Label>Currency symbol</Label><Input value={form.currency_symbol || '₹'} onChange={e => up('currency_symbol', e.target.value)} /></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">People</CardTitle><CardDescription>One name per line.</CardDescription></CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Doctors</Label><Textarea value={(form.doctor_names || []).join('\n')} onChange={e => arrField('doctor_names', e.target.value)} className="min-h-[100px]" /></div>
            <div className="space-y-1"><Label>Staff</Label><Textarea value={(form.staff_names || []).join('\n')} onChange={e => arrField('staff_names', e.target.value)} className="min-h-[100px]" /></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Network devices</CardTitle><CardDescription>Configure network-attached scanners/printers (used in scan workflow &amp; for printing).</CardDescription></CardHeader>
          <CardContent>
            <div className="space-y-2 mb-4">
              {(form.network_devices || []).map((d, i) => (
                <div key={i} className="flex items-center justify-between rounded-md border p-2 bg-slate-50">
                  <div className="flex items-center gap-2"><Tag className="h-3.5 w-3.5 text-slate-500" /><span className="text-sm font-medium">{d.name}</span><Badge variant="secondary" className="text-[10px]">{d.type}</Badge><span className="text-xs text-slate-500 font-mono">{d.ip}</span></div>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-rose-500" onClick={() => removeDevice(i)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              ))}
              {!(form.network_devices || []).length && <div className="text-sm text-slate-400 text-center py-4">No devices configured.</div>}
            </div>
            <div className="grid sm:grid-cols-4 gap-2 items-end">
              <div className="space-y-1"><Label className="text-xs">Device name</Label><Input value={newDev.name} onChange={e => setNewDev(s => ({ ...s, name: e.target.value }))} placeholder="HP LaserJet" /></div>
              <div className="space-y-1"><Label className="text-xs">IP address</Label><Input value={newDev.ip} onChange={e => setNewDev(s => ({ ...s, ip: e.target.value }))} placeholder="192.168.1.50" className="font-mono" /></div>
              <div className="space-y-1"><Label className="text-xs">Type</Label>
                <select value={newDev.type} onChange={e => setNewDev(s => ({ ...s, type: e.target.value }))} className="w-full h-9 text-sm rounded-md border border-input bg-background px-2"><option value="printer">Printer</option><option value="scanner">Scanner</option><option value="multifunction">Multifunction</option></select>
              </div>
              <Button onClick={addDevice} variant="outline"><Plus className="h-4 w-4 mr-1" /> Add</Button>
            </div>
            <p className="mt-3 text-xs text-slate-500">Note: Browsers cannot scan LAN devices directly. Add devices here so they appear in the scan workflow. Printing uses your browser's native print dialog which lists any printer your OS sees.</p>
          </CardContent>
        </Card>
        <div className="flex justify-end"><Button onClick={save} disabled={saving} size="lg" className="bg-teal-600 hover:bg-teal-700">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save settings'}</Button></div>
      </div>
    </div>
  )
}

// ---------- Categories ----------
function CategoriesPage() {
  const [cats, setCats] = useState([])
  const [name, setName] = useState(''); const [parent, setParent] = useState(''); const [cold, setCold] = useState(false)
  async function load() { try { const { categories } = await api('/categories'); setCats(categories) } catch (e) { toast.error(e.message) } }
  useEffect(() => { load() }, [])
  async function add() { if (!name.trim()) return; try { await api('/categories', { method: 'POST', body: JSON.stringify({ name, parent_id: parent || null, cold_default: cold }) }); setName(''); setCold(false); load(); toast.success('Added') } catch (e) { toast.error(e.message) } }
  async function del(id) { if (!confirm('Delete this category and its children?')) return; try { await api(`/categories/${id}`, { method: 'DELETE' }); load(); toast.success('Deleted') } catch (e) { toast.error(e.message) } }

  const parents = cats.filter(c => !c.parent_id)
  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6"><h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900">Inventory Categories</h1><p className="text-slate-500">Customize the taxonomy used across the clinic.</p></div>
      <Card className="mb-5">
        <CardHeader><CardTitle className="text-base">Add category</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-4 gap-2 items-end">
          <div className="space-y-1"><Label className="text-xs">Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Topical Creams" /></div>
          <div className="space-y-1"><Label className="text-xs">Parent (optional)</Label>
            <select value={parent} onChange={e => setParent(e.target.value)} className="w-full h-9 text-sm rounded-md border border-input bg-background px-2"><option value="">— Top-level —</option>{parents.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          </div>
          <label className="flex items-center gap-2 text-sm h-9 mt-5"><input type="checkbox" checked={cold} onChange={e => setCold(e.target.checked)} /> <Snowflake className="h-3 w-3 text-sky-500" /> Cold storage default</label>
          <Button onClick={add}><Plus className="h-4 w-4 mr-1" /> Add</Button>
        </CardContent>
      </Card>
      <div className="space-y-3">
        {parents.map(p => (
          <Card key={p.id}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base flex items-center gap-2">{p.name}</CardTitle>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-rose-500" onClick={() => del(p.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {cats.filter(c => c.parent_id === p.id).map(c => (
                  <span key={c.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs">
                    {c.cold_default && <Snowflake className="h-3 w-3 text-sky-500" />}{c.name}
                    <button onClick={() => del(c.id)} className="ml-1 text-slate-400 hover:text-rose-500">×</button>
                  </span>
                ))}
                {!cats.filter(c => c.parent_id === p.id).length && <span className="text-xs text-slate-400">No subcategories.</span>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

// ---------- Reports ----------
function ReportsPage({ settings }) {
  const now = new Date()
  const defaultFY = now.getMonth() < 3 ? now.getFullYear() - 1 : now.getFullYear()
  const [fy, setFy] = useState(defaultFY)
  const [report, setReport] = useState(null); const [loading, setLoading] = useState(false)
  const sym = settings?.currency_symbol || '₹'
  async function load() { setLoading(true); try { const r = await api(`/reports/financial?fy=${fy}`); setReport(r) } catch (e) { toast.error(e.message) } finally { setLoading(false) } }
  useEffect(() => { load() }, [fy])

  function exportCSV() {
    if (!report) return
    const rows = [['Month', 'Revenue', 'COGS', 'Profit'], ...report.months.map(m => [m.month, m.revenue, m.cogs, m.profit])]
    rows.push([]); rows.push(['Totals', report.turnover, report.cogs, report.gross_profit])
    const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${report.fy}-financial.csv`; a.click()
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between print:hidden">
        <div><h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900">Financial Reports</h1><p className="text-slate-500">Fiscal year cycle (April 1 – March 31).</p></div>
        <div className="flex gap-2 items-center">
          <Label className="text-xs">FY starting</Label>
          <select value={fy} onChange={e => setFy(Number(e.target.value))} className="h-9 text-sm rounded-md border border-input bg-background px-2">
            {[defaultFY, defaultFY - 1, defaultFY - 2, defaultFY - 3].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <Button variant="outline" onClick={exportCSV}><FileBarChart className="h-4 w-4 mr-2" /> CSV</Button>
          <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4 mr-2" /> Print</Button>
        </div>
      </div>

      {loading && <div className="text-center py-12"><Loader2 className="h-8 w-8 animate-spin mx-auto text-teal-600" /></div>}

      {report && !loading && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>{report.fy} — Profit &amp; Loss Statement</CardTitle>
              <CardDescription>{settings?.clinic_name} · {new Date(report.period.start).toLocaleDateString()} to {new Date(report.period.end).toLocaleDateString()}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-5">
                <BigMetric label="Annual Turnover" value={fmt(report.turnover, sym)} color="emerald" icon={<TrendingUp />} />
                <BigMetric label="Cost of Goods" value={fmt(report.cogs, sym)} color="rose" icon={<ArrowDown />} />
                <BigMetric label="Gross Profit" value={fmt(report.gross_profit, sym)} color={report.gross_profit >= 0 ? 'teal' : 'rose'} icon={<IndianRupee />} bold />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Monthly breakdown</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader><TableRow><TableHead>Month</TableHead><TableHead className="text-right">Revenue</TableHead><TableHead className="text-right">COGS</TableHead><TableHead className="text-right">Profit</TableHead></TableRow></TableHeader>
                <TableBody>{report.months.map(m => (
                  <TableRow key={m.month}><TableCell className="font-mono">{m.month}</TableCell><TableCell className="text-right">{fmt(m.revenue, sym)}</TableCell><TableCell className="text-right">{fmt(m.cogs, sym)}</TableCell><TableCell className={`text-right font-medium ${m.profit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{fmt(m.profit, sym)}</TableCell></TableRow>
                ))}</TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
function BigMetric({ label, value, color, icon, bold }) {
  const c = { emerald: 'from-emerald-500 to-green-600', rose: 'from-rose-500 to-pink-600', teal: 'from-teal-500 to-emerald-600' }[color]
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className={`h-10 w-10 rounded-lg bg-gradient-to-br ${c} grid place-items-center text-white shadow-sm mb-3`}>{icon}</div>
      <div className="text-xs uppercase tracking-wide text-slate-500 font-medium">{label}</div>
      <div className={`mt-1 text-slate-900 ${bold ? 'text-3xl font-bold' : 'text-2xl font-semibold'}`}>{value}</div>
    </div>
  )
}

export default App
