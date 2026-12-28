"use client"

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { plans } from "@/data/plans"
import { calculateDurationAdjustedPrice, formatRupiah } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { Loader2, RefreshCw, Search, Trash2 } from "lucide-react"
import { CopyButton } from "@/components/copy-button"

interface AdminTransaction {
  transactionId: string
  createdAt: string
  planId: string
  username: string
  email: string
  serverType: "public" | "private"
  status: string
  amount: number
  total: number
  quantity: number
  selectedEggId?: number | null
  durationDays?: number
  expiresAt?: string
}

interface EggOption {
  id: number
  nama: string
  harga: number
  catatan: string
}

type ServerType = "public" | "private"

interface EggGroup {
  options: EggOption[]
  defaultEggId: number
}

type EggCatalog = Record<ServerType, EggGroup>

interface CreatedPanelDetails {
  transactionId: string
  username: string
  password: string
  userId: number
  serverIds: number[]
  expiresAt: string
}

const toDateTimeInput = (value?: string) => {
  if (!value) return ""
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "" : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export function TransactionsManager() {
  const router = useRouter()
  const { toast } = useToast()
  const [transactions, setTransactions] = useState<AdminTransaction[]>([])
  const [transactionSearch, setTransactionSearch] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalTransactions, setTotalTransactions] = useState(0)
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [createdPanel, setCreatedPanel] = useState<CreatedPanelDetails | null>(null)
  const [planId, setPlanId] = useState(plans.find((plan) => plan.access === "regular")?.id ?? "")
  const [username, setUsername] = useState("")
  const [email, setEmail] = useState("")
  const [quantity, setQuantity] = useState(1)
  const [durationDays, setDurationDays] = useState(30)
  const [eggCatalog, setEggCatalog] = useState<EggCatalog | null>(null)
  const [selectedEggId, setSelectedEggId] = useState("")

  const availablePlans = useMemo(() => plans.filter((plan) => plan.access === "regular"), [])
  const selectedPlan = availablePlans.find((plan) => plan.id === planId)
  const selectedEggGroup = selectedPlan ? eggCatalog?.[selectedPlan.type] : undefined
  const selectedEgg = selectedEggGroup?.options.find((egg) => egg.id === Number(selectedEggId))

  const loadTransactions = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(currentPage),
        search: transactionSearch.trim(),
      })
      const response = await fetch(`/api/admin/transactions?${params}`, { cache: "no-store" })
      if (response.status === 401) {
        router.replace("/admin")
        return
      }
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Gagal mengambil transaksi")
      setTransactions(data.transactions)
      setEggCatalog(data.eggs)
      setCurrentPage(data.page)
      setTotalPages(data.totalPages)
      setTotalTransactions(data.total)
    } catch (error) {
      toast({
        title: "Gagal memuat transaksi",
        description: error instanceof Error ? error.message : "Terjadi kesalahan",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }, [currentPage, router, toast, transactionSearch])

  useEffect(() => {
    fetch("/api/admin/check", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) router.replace("/admin")
        else void loadTransactions()
      })
      .catch(() => router.replace("/admin"))
  }, [loadTransactions, router])

  const updateTransaction = async (
    transactionId: string,
    updates: { status: string; amount: number; total: number; expiresAt: string },
  ) => {
    setSavingId(transactionId)
    try {
      const response = await fetch("/api/admin/transactions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionId,
          ...updates,
          ...(updates.expiresAt ? { expiresAt: new Date(updates.expiresAt).toISOString() } : {}),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Gagal menyimpan transaksi")
      toast({ title: "Transaksi diperbarui" })
      await loadTransactions()
    } catch (error) {
      toast({
        title: "Gagal mengubah transaksi",
        description: error instanceof Error ? error.message : "Terjadi kesalahan",
        variant: "destructive",
      })
    } finally {
      setSavingId(null)
    }
  }

  const deleteTransaction = async (transactionId: string) => {
    if (!window.confirm(`Hapus transaksi ${transactionId} dari database?`)) return
    setSavingId(transactionId)
    try {
      const response = await fetch("/api/admin/transactions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transactionId }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Gagal menghapus transaksi")
      toast({ title: "Transaksi dihapus" })
      await loadTransactions()
    } catch (error) {
      toast({
        title: "Gagal menghapus transaksi",
        description: error instanceof Error ? error.message : "Terjadi kesalahan",
        variant: "destructive",
      })
    } finally {
      setSavingId(null)
    }
  }

  const createPanelTransaction = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedPlan) return
    setCreating(true)
    setCreatedPanel(null)
    try {
      const response = await fetch("/api/admin/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId,
          serverType: selectedPlan.type,
          username,
          email,
          quantity,
          durationDays,
          selectedEggId: selectedEggId ? Number(selectedEggId) : null,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Gagal membuat panel")
      setCreatedPanel({
        transactionId: data.transactionId,
        ...data.panelDetails,
      })
      toast({ title: "Panel dan transaksi berhasil dibuat", description: `ID transaksi: ${data.transactionId}` })
      setUsername("")
      setEmail("")
      setQuantity(1)
      await loadTransactions()
    } catch (error) {
      toast({
        title: "Gagal membuat panel",
        description: error instanceof Error ? error.message : "Terjadi kesalahan",
        variant: "destructive",
      })
      await loadTransactions()
    } finally {
      setCreating(false)
    }
  }

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" })
    router.push("/admin")
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-dark-500 via-dark-700 to-dark-900 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white">Manajemen Transaksi</h1>
            <p className="mt-1 text-gray-400">Kelola transaksi MongoDB dan buat panel langsung dari dashboard.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => router.push("/admin/vouchermts")}>Voucher</Button>
            <Button onClick={logout} className="bg-red-600 hover:bg-red-700">Logout</Button>
          </div>
        </header>

        <section className="rounded-xl border border-dark-300 bg-dark-400 p-5">
          <h2 className="mb-4 text-xl font-semibold text-white">Buat Panel & Transaksi</h2>
          <form onSubmit={createPanelTransaction} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="admin-plan">Paket</Label>
              <select
                id="admin-plan"
                value={planId}
                onChange={(event) => {
                  setPlanId(event.target.value)
                  setSelectedEggId("")
                }}
                className="h-10 w-full rounded-md border border-dark-300 bg-dark-500 px-3 text-white"
                required
              >
                {availablePlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>{plan.name} - {plan.type}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-egg">Egg Server</Label>
              <select
                id="admin-egg"
                value={selectedEggId}
                onChange={(event) => setSelectedEggId(event.target.value)}
                className="h-10 w-full rounded-md border border-dark-300 bg-dark-500 px-3 text-white"
                disabled={!selectedEggGroup}
              >
                {selectedEggGroup && (
                  <option value="">
                    Default: {selectedEggGroup.options.find((egg) => egg.id === selectedEggGroup.defaultEggId)?.nama ?? "Egg bawaan"} (Gratis)
                  </option>
                )}
                {selectedEggGroup?.options
                  .filter((egg) => egg.id !== selectedEggGroup.defaultEggId)
                  .map((egg) => (
                    <option key={egg.id} value={egg.id}>
                      {egg.nama}{egg.harga > 0 ? ` (+${formatRupiah(egg.harga)} / server)` : " (Gratis)"}
                    </option>
                  ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-username">Username</Label>
              <Input id="admin-username" value={username} onChange={(event) => setUsername(event.target.value)} required minLength={3} maxLength={32} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-email">Email</Label>
              <Input id="admin-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-quantity">Jumlah Server</Label>
              <Input id="admin-quantity" type="number" min={1} max={20} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-duration">Durasi (hari)</Label>
              <Input id="admin-duration" type="number" min={1} max={365} value={durationDays} onChange={(event) => setDurationDays(Number(event.target.value))} required />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={creating || !selectedPlan} className="w-full bg-red-600 hover:bg-red-700">
                {creating ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Membuat Panel...</> : "Buat Panel & Transaksi"}
              </Button>
            </div>
            {selectedPlan && (
              <p className="text-sm text-gray-400 sm:col-span-2 lg:col-span-3">
                Server {selectedPlan.type}; estimasi harga paket dan egg {formatRupiah(
                  calculateDurationAdjustedPrice(
                    Math.max(0, selectedPlan.price - (selectedPlan.discountAmount || 0)),
                    durationDays,
                  ) * quantity + (selectedEgg?.harga ?? 0) * quantity,
                )}. Panel langsung dibuat dan transaksi ditandai selesai.
              </p>
            )}
          </form>
          {createdPanel && (
            <div className="mt-5 space-y-2 rounded-lg border border-emerald-700/60 bg-emerald-950/20 p-4 text-sm text-gray-200">
              <h3 className="font-semibold text-emerald-300">Panel berhasil dibuat</h3>
              <p>ID Transaksi: <span className="font-mono">{createdPanel.transactionId}</span> <CopyButton text={createdPanel.transactionId} /></p>
              <p>User ID: {createdPanel.userId}</p>
              <p>Username: <span className="font-mono">{createdPanel.username}</span> <CopyButton text={createdPanel.username} /></p>
              <p>Password: <span className="font-mono">{createdPanel.password}</span> <CopyButton text={createdPanel.password} /></p>
              <p>ID Server: {createdPanel.serverIds.join(", ")}</p>
              <p>Masa aktif hingga: {new Date(createdPanel.expiresAt).toLocaleString("id-ID")}</p>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-dark-300 bg-dark-400">
          <div className="flex flex-col gap-4 border-b border-dark-300 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-white">Transaksi Tersimpan</h2>
              <p className="text-sm text-gray-400">
                Menampilkan {transactions.length} transaksi di halaman ini dari {totalTransactions} transaksi.
              </p>
            </div>
            <div className="flex w-full gap-2 sm:w-auto">
              <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                  aria-label="Cari ID transaksi, username, atau email"
                  placeholder="Cari ID, username, atau Gmail..."
                  value={transactionSearch}
                  onChange={(event) => {
                    setTransactionSearch(event.target.value)
                    setCurrentPage(1)
                  }}
                  className="pl-9"
                />
              </div>
              <Button variant="outline" onClick={() => void loadTransactions()} disabled={loading} aria-label="Muat ulang transaksi">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 border-b border-dark-300 px-5 py-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={loading || currentPage <= 1}
            >
              Sebelumnya
            </Button>
            <p className="text-sm text-gray-400">
              Halaman {currentPage} dari {totalPages}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              disabled={loading || currentPage >= totalPages}
            >
              Berikutnya
            </Button>
          </div>
          {loading && transactions.length === 0 ? (
            <div className="p-8 text-center text-gray-400"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Memuat transaksi...</div>
          ) : transactions.length === 0 ? (
            <p className="p-8 text-center text-gray-400">Belum ada transaksi.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-dark-500 text-gray-300">
                  <tr>
                    <th className="p-3">Transaksi / Pengguna</th>
                    <th className="p-3">Paket / Pesanan</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Harga / Total</th>
                    <th className="p-3">Masa Aktif Hingga</th>
                    <th className="p-3">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-gray-400">
                        {transactionSearch ? "Tidak ada transaksi yang cocok dengan pencarian." : "Belum ada transaksi."}
                      </td>
                    </tr>
                  ) : (
                    transactions.map((transaction) => (
                      <TransactionRow
                        key={transaction.transactionId}
                        transaction={transaction}
                        eggCatalog={eggCatalog}
                        saving={savingId === transaction.transactionId}
                        onSave={updateTransaction}
                        onDelete={deleteTransaction}
                      />
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}

function TransactionRow({
  transaction,
  eggCatalog,
  saving,
  onSave,
  onDelete,
}: {
  transaction: AdminTransaction
  eggCatalog: EggCatalog | null
  saving: boolean
  onSave: (id: string, updates: { status: string; amount: number; total: number; expiresAt: string }) => Promise<void>
  onDelete: (id: string) => Promise<void>
}) {
  const [status, setStatus] = useState(transaction.status)
  const [amount, setAmount] = useState(transaction.amount)
  const [total, setTotal] = useState(transaction.total)
  const [expiresAt, setExpiresAt] = useState(toDateTimeInput(transaction.expiresAt))
  const plan = plans.find((item) => item.id === transaction.planId)
  const eggGroup = eggCatalog?.[transaction.serverType]
  const eggOptions = eggGroup?.options ?? []
  const egg = eggOptions.find((option) => option.id === transaction.selectedEggId)
  const defaultEgg = eggGroup?.options.find((option) => option.id === eggGroup.defaultEggId)

  return (
    <tr className="border-t border-dark-300 align-top text-gray-200">
      <td className="p-3">
        <p className="font-mono text-xs text-red-300">{transaction.transactionId}</p>
        <p className="mt-1 font-medium">{transaction.username} · {transaction.email}</p>
        <p className="text-xs text-gray-500">{new Date(transaction.createdAt).toLocaleString("id-ID")}</p>
      </td>
      <td className="p-3">
        {plan?.name ?? transaction.planId}
        <p className="text-xs text-gray-400">{transaction.serverType} · {transaction.quantity} server</p>
        <p className="text-xs text-gray-400">Egg: {egg?.nama ?? (transaction.selectedEggId ? `ID ${transaction.selectedEggId}` : `Default${defaultEgg ? ` (${defaultEgg.nama})` : ""}`)}</p>
        <p className="text-xs text-gray-400">Durasi: {transaction.durationDays ? `${transaction.durationDays} hari` : "Tidak tercatat"}</p>
      </td>
      <td className="p-3">
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded border border-dark-300 bg-dark-500 p-2">
          {["pending", "paid", "completed", "failed", "expired"].map((value) => <option key={value}>{value}</option>)}
        </select>
      </td>
      <td className="space-y-2 p-3">
        <Input type="number" min={0} aria-label="Harga transaksi" value={amount} onChange={(event) => setAmount(Number(event.target.value))} className="w-32" />
        <Input type="number" min={0} aria-label="Total transaksi" value={total} onChange={(event) => setTotal(Number(event.target.value))} className="w-32" />
        <span className="text-xs text-gray-500">{formatRupiah(total)}</span>
      </td>
      <td className="p-3">
        <Input type="datetime-local" aria-label="Masa aktif hingga" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="w-52" />
      </td>
      <td className="p-3">
        <div className="flex gap-2">
          <Button
            size="sm"
            disabled={saving}
            onClick={() => void onSave(transaction.transactionId, { status, amount, total, expiresAt })}
            className="bg-blue-700 hover:bg-blue-600"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Simpan"}
          </Button>
          <Button size="sm" variant="destructive" disabled={saving} onClick={() => void onDelete(transaction.transactionId)} aria-label="Hapus transaksi">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </td>
    </tr>
  )
}
