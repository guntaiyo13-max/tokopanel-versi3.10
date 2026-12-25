"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createPayment } from "@/app/actions/create-payment"
import { checkUserExists } from "@/app/actions/check-user-exists"
import { plans } from "@/data/plans"
import { appConfig } from "@/data/config"
import { formatRupiah, formatHitung, calculateDurationAdjustedPrice } from "@/lib/utils"
import { Check, Info, User, Mail, Package, Loader2, Settings, Rocket, ClipboardList, Clock, MemoryStick, HardDrive, Cpu, Lock, Globe, Headset } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { ConfirmationDialog } from "./confirmation-dialog"
import { StatusModal } from "./status-modal"
import { motion, AnimatePresence } from "framer-motion"
import { AdvancedSettingsBottomSheet } from "./bottom-sheets"
import { Pterodactyl, EggOption } from "@/lib/pterodactyl"
import { VoucherInput } from "./voucher-input"
import type { DiscountType } from "@/app/actions/voucher-actions"
import { getReferralCode } from "@/lib/referral-helper"

export default function PanelForm() {
  const [username, setUsername] = useState("")
  const [email, setEmail] = useState("")
  const [selectedPlan, setSelectedPlan] = useState("")
  const [selectedDurationDays, setSelectedDurationDays] = useState<number>(30)
  const [serverType, setServerType] = useState<"private" | "public">("private")
  const [accessType, setAccessType] = useState<"regular" | "admin">("regular")
  const [isLoading, setIsLoading] = useState(false)
  const [isValidating, setIsValidating] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false)
  const [eggs, setEggs] = useState<EggOption[]>([])
  const [quantity, setQuantity] = useState<number>(1) 
  const [isLoadingEggs, setIsLoadingEggs] = useState(false)
  const [selectedEggId, setSelectedEggId] = useState<number | undefined>(undefined)
  const [showModal, setShowModal] = useState(false)
  const [modalType, setModalType] = useState<"success" | "error" | "info" | "loading">("info")
  const [modalTitle, setModalTitle] = useState("")
  const [modalMessage, setModalMessage] = useState("")
  

  
  // Voucher states
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string
    discountType: DiscountType
    discountValue: number
    minimumPurchase?: number
    description?: string
  } | null>(null)
  
  const { toast } = useToast()
  const router = useRouter()

  // Load saved server type and access type from localStorage on mount
  useEffect(() => {
    try {
      const savedType = localStorage.getItem("serverType")
      if (savedType === "private" || savedType === "public") {
        setServerType(savedType)
      }
      const savedAccess = localStorage.getItem("accessType")
      if (savedAccess === "regular" || savedAccess === "admin") {
        setAccessType(savedAccess)
      }
    } catch (e) {
      // ignore (SSR safety)
    }
  }, [])

  // Persist serverType when it changes
  useEffect(() => {
    try {
      localStorage.setItem("serverType", serverType)
    } catch (e) {
      // ignore
    }
  }, [serverType])

  // Persist accessType when it changes
  useEffect(() => {
    try {
      localStorage.setItem("accessType", accessType)
    } catch (e) {
      // ignore
    }
  }, [accessType])

  useEffect(() => {
    try {
      const savedDuration = localStorage.getItem("selectedDurationDays")
      if (savedDuration) {
        const parsed = Number(savedDuration)
        if ([15, 30, 45].includes(parsed)) {
          setSelectedDurationDays(parsed)
        }
      }
    } catch (e) {
      // ignore
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem("selectedDurationDays", selectedDurationDays.toString())
    } catch (e) {
      // ignore
    }
  }, [selectedDurationDays])

  // Load/save selectedPlan to localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("selectedPlan")
      if (saved) {
        const plan = plans.find((p) => p.id === saved)
        if (plan && (plan as any).type === serverType) {
          setSelectedPlan(saved)
        }
      }
    } catch (e) {
      // ignore
    }
  }, [serverType])

  useEffect(() => {
    try {
      if (selectedPlan) localStorage.setItem("selectedPlan", selectedPlan)
      else localStorage.removeItem("selectedPlan")
    } catch (e) {
      // ignore
    }
  }, [selectedPlan])

  // Fetch eggs when needed
  const fetchEggs = async () => {
    setIsLoadingEggs(true)
    try {
      const pterodactyl = new Pterodactyl(serverType, accessType === "admin" ? "admin" : "reguler")
      const eggList = await pterodactyl.getEggs()
      setEggs(eggList)
    } catch (error) {
      console.error("Error fetching eggs:", error)
      // Set default eggs
      setEggs([
        { id: 15, nama: 'bot wa', harga: 0, catatan: "untukini" },
        { id: 16, nama: 'python', harga: 1000, catatan: "untkkkini" }
      ])
    } finally {
      setIsLoadingEggs(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (username.length < 3 || /[^a-zA-Z0-9]/.test(username)) {
      toast({
        title: "Error",
        description: "Username harus minimal 3 karakter dan hanya boleh huruf & angka",
        variant: "destructive"
      })
      return
    }
    
    if (!username || !email || !selectedPlan) {
      toast({
        title: "Error",
        description: "Semua field harus diisi",
        variant: "destructive",
      })
      return
    }
    if (plans.find((plan) => plan.id === selectedPlan)?.available === false) {
      toast({
        title: "Paket tidak tersedia",
        description: "Silakan pilih paket lain yang masih tersedia.",
        variant: "destructive",
      })
      return
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      toast({
        title: "Error",
        description: "Format email tidak valid",
        variant: "destructive",
      })
      return
    }

    setIsValidating(true)

    try {
      // Show loading modal
      setModalType("loading")
      setModalTitle("Memeriksa Ketersediaan")
      setModalMessage("Sedang memeriksa ketersediaan username dan email di panel...")
      setShowModal(true)

      // Check if username or email already exists
      const result = await checkUserExists(username, email, serverType)

      if (!result.success) {
        throw new Error(result.error || "Gagal memeriksa ketersediaan username dan email")
      }

      if (result.usernameExists) {
        setModalType("error")
        setModalTitle("Username Sudah Terdaftar")
        setModalMessage("Username yang Anda masukkan sudah terdaftar di panel. Silakan gunakan username lain.")
        return
      }

      if (result.emailExists) {
        setModalType("error")
        setModalTitle("Email Sudah Terdaftar")
        setModalMessage("Email yang Anda masukkan sudah terdaftar di panel. Silakan gunakan email lain.")
        return
      }

      // Close the modal and fetch eggs, then show advanced settings
      setShowModal(false)
      await fetchEggs()
      setShowAdvancedSettings(true)
    } catch (error) {
      setModalType("error")
      setModalTitle("Terjadi Kesalahan")
      setModalMessage(error instanceof Error ? error.message : "Terjadi kesalahan saat memeriksa ketersediaan")
    } finally {
      setIsValidating(false)
    }
  }

  const handleAdvancedConfirm = async (eggId: number | undefined, qty: number) => {
    setSelectedEggId(eggId)
    setQuantity(qty)
    setShowAdvancedSettings(false)
    // Store egg selection in localStorage for the payment process
    if (eggId) {
      localStorage.setItem(`selectedEgg_${serverType}_${accessType}`, eggId.toString())
    }
    setShowConfirmation(true)
  }

  const handleAdvancedSkip = (qty: number) => {
    setSelectedEggId(undefined)
    setQuantity(qty)
    setShowAdvancedSettings(false)
    setShowConfirmation(true)
  }

  const handleConfirm = async () => {
    setIsLoading(true)

    try {
      const referralCode = getReferralCode()
      
      const result = await createPayment({
        planId: selectedPlan,
        username,
        email,
        serverType,
        accessType,
        selectedEggId: selectedEggId ?? null,
        voucherCode: appliedVoucher?.code, // Pass voucher code if applied
        quantity: quantity,
        durationDays: selectedDurationDays,
        referralCode: referralCode || undefined, // Pass referral code if exists
      })

      if (!result.success) {
        throw new Error(result.error)
      }

      router.push(`/invoice/${result.transactionId}`)
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Terjadi kesalahan",
        variant: "destructive",
      })
      setShowConfirmation(false)
      setIsLoading(false)
    }
  }

  // Filter plans by server type and access type
  const filteredPlans = plans.filter((p) => p.type === serverType && p.access === accessType)
  
  // Get selected plan price
  const selectedPlanData = plans.find(p => p.id === selectedPlan)
  const selectedPlanPrice = calculateDurationAdjustedPrice(
    Math.max(0, (selectedPlanData?.price || 0) - (selectedPlanData?.discountAmount || 0)),
    selectedDurationDays,
  )

  return (
    <>
    {/*<div className="rounded-3xl border border-dark-300 bg-dark-500 p-5 mb-6">
        <h1 className="text-1xl font-semibold text-white">Selamat Datang</h1>
        <p className="mt-2 text-sm text-gray-400">
          Bingung cari tempat toko panel yang legal, aman dan murah dimana?
        </p>
        <p className="mt-2 text-sm text-gray-400">
          Yuk beli panel di sini, Panel sudah terjamin legalitas nya dan harga yang pas di kantong kamu.
        </p>
        <p className="mt-1 text-xs text-gray-500">
          Silakan isi data di bawah dan pilih paket yang sesuai untuk mendapatkan server panel terbaik kamu.
        </p>
      </div>*/}
      <form onSubmit={handleSubmit} className="space-y-6 pb-6">
        <div className="space-y-2">
          <Label className="text-sm font-medium text-gray-400">Ikuti Informasi & Update Terbaru</Label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a 
              href={appConfig.socialMedia.channelWa}
              target="_blank" 
              rel="noopener noreferrer"
              className="w-full"
            >
              <Button
                type="button"
                className="w-full h-11 bg-red-500/10 hover:bg-red-500/20 text-white-400 border border-red-500/30 hover:border-red-500/50 font-medium flex items-center justify-center gap-2 rounded-lg transition-all duration-200"
              >
                <Rocket className="w-4 h-4 text-white-400" />
                SALURAN SERVER PANEL
              </Button>
            </a>
            <a 
              href={appConfig.socialMedia.channelTele}
              target="_blank" 
              rel="noopener noreferrer"
              className="w-full"
            >
              <Button
                type="button"
                className="w-full h-11 bg-red-500/10 hover:bg-red-500/20 text-white-400 border border-red-500/30 hover:border-red-500/50 font-medium flex items-center justify-center gap-2 rounded-lg transition-all duration-200"
              >
                <ClipboardList className="w-4 h-4 text-white-400" />
                SEMUA RIWAYAT TRANSAKSI
              </Button>
            </a>
            <a 
              href={appConfig.socialMedia.whatsapp}
              target="_blank" 
              rel="noopener noreferrer"
              className="w-full"
            >
              <Button
                type="button"
                className="w-full h-11 bg-red-500/10 hover:bg-red-500/20 text-white-400 border border-red-500/30 hover:border-red-500/50 font-medium flex items-center justify-center gap-2 rounded-lg transition-all duration-200"
              >
                <Headset className="w-4 h-4 text-white-400" />
                CUSTOMER SERVICE
              </Button>
            </a>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="username" className="text-base font-medium flex items-center gap-2">
            <User className="w-4 h-4 text-red-500" />
            Username
          </Label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
              <User className="w-5 h-5 text-gray-500" />
            </div>
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username"
              required
              className="h-14 text-base pl-10 bg-dark-500 border-dark-300 focus:border-red-500 focus:ring-red-500"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email" className="text-base font-medium flex items-center gap-2">
            <Mail className="w-4 h-4 text-red-500" />
            Email
          </Label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
              <Mail className="w-5 h-5 text-gray-500" />
            </div>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Masukkan email"
              required
              className="h-14 text-base pl-10 bg-dark-500 border-dark-300 focus:border-red-500 focus:ring-red-500"
            />
          </div>
        </div>
        <div className="space-y-3">
          <Label className="text-base font-medium flex items-center gap-2">
            <Globe className="w-4 h-4 text-red-500" />
            Pilih Server
          </Label>
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <button
              type="button"
              aria-pressed={serverType === "private"}
              onClick={() => {
                setServerType("private")
                setAccessType("regular")
                if (!plans.find((plan) => plan.type === "private" && plan.access === "regular" && plan.id === selectedPlan)) {
                  setSelectedPlan("")
                }
              }}
              className={`group relative flex min-w-0 items-center gap-2 rounded-xl border p-2 text-left transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-red-500 sm:gap-3 sm:p-4 ${
                serverType === "private"
                  ? "border-red-500 bg-gradient-to-br from-red-500/20 to-red-950/30 shadow-lg shadow-red-950/30"
                  : "border-dark-300 bg-dark-500 hover:border-red-500/60 hover:bg-dark-400"
              }`}
            >     
            
<div className="flex flex-col gap-3 w-full">

  <div className="flex min-w-0 items-center gap-2 sm:gap-3">
    <img
      src={appConfig.Server_Images.Private}
      alt="TokoPanel"
      className="h-8 w-8 shrink-0 rounded-lg object-cover sm:h-12 sm:w-12"
    />

    <span className="min-w-0 break-words text-xs font-semibold text-white sm:text-base">
      Server TokoPanel
    </span>

    {serverType === "private" && (
      <Check className="ml-auto h-4 w-4 shrink-0 text-red-400" />
    )}
  </div>

  <p className="text-[10px] leading-relaxed text-gray-400 sm:text-xs">
    Pengguna sudah banyak, performa menyesuaikan
    jumlah pengguna yang aktif.
  </p>

  <div className="grid grid-cols-2 gap-1 text-[10px] sm:gap-2 sm:text-xs">
    <div>
      <span className="text-gray-500">RAM</span>
      <p className="font-semibold text-white">64GB</p>
    </div>
    <div>
      <span className="text-gray-500">CPU</span>
      <p className="font-semibold text-white">16 Core</p>
    </div>
    <div>
      <span className="text-gray-500">Storage</span>
      <p className="font-semibold text-white">500GB</p>
    </div>
    <div className="col-span-2">
      <span className="text-gray-500">Jumlah pengguna</span>
      <p className="font-semibold text-white">Sudah Banyak</p>
    </div>
  </div>
</div>
            </button>

            <button
              type="button"
              aria-pressed={serverType === "public"}
              onClick={() => {
                setServerType("public")
                setAccessType("regular")
                if (!plans.find((plan) => plan.type === "public" && plan.access === "regular" && plan.id === selectedPlan)) {
                  setSelectedPlan("")
                }
              }}
              className={`group relative flex min-w-0 items-center gap-2 rounded-xl border p-2 text-left transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-red-500 sm:gap-3 sm:p-4 ${
                serverType === "public"
                  ? "border-red-500 bg-gradient-to-br from-red-500/20 to-red-950/30 shadow-lg shadow-red-950/30"
                  : "border-dark-300 bg-dark-500 hover:border-red-500/60 hover:bg-dark-400"
              }`}
            >            
            
<div className="flex flex-col gap-3 w-full">

  <div className="flex min-w-0 items-center gap-2 sm:gap-3">
    <img
      src={appConfig.Server_Images.Public}
      alt="MTS4YOU"
      className="h-8 w-8 shrink-0 rounded-lg object-cover sm:h-12 sm:w-12"
    />

    <span className="min-w-0 break-words text-xs font-semibold text-white sm:text-base">
      Server MTS4YOU
    </span>

    {serverType === "public" && (
      <Check className="ml-auto h-4 w-4 shrink-0 text-red-400" />
    )}
  </div>

  <p className="text-[10px] leading-relaxed text-gray-400 sm:text-xs">
    Pengguna masih sedikit, sehingga performa
    cenderung lebih cepat dan stabil.
  </p>

  <div className="grid grid-cols-2 gap-1 text-[10px] sm:gap-2 sm:text-xs">
    <div>
      <span className="text-gray-500">RAM</span>
      <p className="font-semibold text-white">32GB</p>
    </div>
    <div>
      <span className="text-gray-500">CPU</span>
      <p className="font-semibold text-white">16 Core</p>
    </div>
    <div>
      <span className="text-gray-500">Storage</span>
      <p className="font-semibold text-white">200GB</p>
    </div>
    <div className="col-span-2">
      <span className="text-gray-500">Jumlah pengguna</span>
      <p className="font-semibold text-white">Masih Sedikit</p>
    </div>
  </div>
</div>
            </button>
            
          </div>
        </div>

        <div className="space-y-3">
          <Label className="text-base font-medium flex items-center gap-2">
            <Package className="w-4 h-4 text-red-500" />
            Pilih Paket
          </Label>
          
          {/*{serverType === "public" && (
            <>
              <div className="flex items-center justify-between pt-2">
                <Label className="text-base font-medium flex items-center gap-2">
                  <Package className="w-4 h-4 text-red-500" />
                  Pilih Akses Panel
                </Label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={accessType === "regular"}
                    onClick={() => {
                      const next = "regular"
                      setAccessType(next)
                      if (!plans.find((p) => p.type === serverType && p.access === next && p.id === selectedPlan)) setSelectedPlan("")
                    }}
                    className={`px-3 py-1 rounded-md text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-red-500 ${
                      accessType === "regular" ? "bg-red-600 text-white" : "bg-dark-500 text-gray-300"
                    }`}
                  >
                    Panel Bot
                  </button>
                  <button
                    type="button"
                    aria-pressed={accessType === "admin"}
                    onClick={() => {
                      const next = "admin"
                      setAccessType(next)
                      if (!plans.find((p) => p.type === serverType && p.access === next && p.id === selectedPlan)) setSelectedPlan("")
                    }}
                    className={`px-3 py-1 rounded-md text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-red-500 ${
                      accessType === "admin" ? "bg-red-600 text-white" : "bg-dark-500 text-gray-300"
                    }`}
                  >
                    Akses Admin
                  </button>
                </div>
              </div>
              <p className="text-xs text-gray-400 mt-2"><span className="font-medium text-white">Akses Biasa</span> = Panel untuk Bot</p>
              <p className="text-xs text-gray-400 mt-2"><span className="font-medium text-white">Akses Admin</span> = Full Akses Admin + Create User Panel Bot</p>
            </>
          )}*/}
          </div>
          <div className="space-y-2">
            <Label className="text-base font-medium flex items-center gap-2">
              <Clock className="w-4 h-4 text-red-500" />
              Durasi Masa Aktif
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {[15, 30, 45].map((duration) => {
                const isActive = selectedDurationDays === duration
                const label = duration === 30 ? "Default" : duration === 15 ? "Potongan 50%" : "Tambahan 50%"
                const priceInfo = duration === 15 ? "- 50%" : duration === 45 ? "+ 50%" : "Tanpa biaya tambahan"

                return (
                  <button
                    key={duration}
                    type="button"
                    onClick={() => setSelectedDurationDays(duration)}
                    className={`rounded-lg border px-3 py-3 text-left transition-all ${
                      isActive
                        ? "border-red-500 bg-red-500/10 text-white"
                        : "border-dark-300 bg-dark-500 text-gray-300 hover:border-red-500/50"
                    }`}
                  >
                    <div className="text-sm font-semibold">{duration} Hari</div>
                    <div className="text-xs text-gray-400">{label}</div>
                    <div className={`text-[11px] mt-1 ${isActive ? "text-red-300" : "text-gray-500"}`}>{priceInfo}</div>
                  </button>
                )
              })}
            </div>
            <p className="text-xs text-gray-400">Default durasi 30 hari. Pilihan 15 hari di potong 50%, dan 45 hari tambah 50% dari harga dasar.</p>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={serverType}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-3 gap-2 sm:gap-3"
            >
              {filteredPlans.length === 0 ? (
                <div className="col-span-full text-center text-gray-400 py-6">
                  Tidak ada paket untuk tipe server ini.
                </div>
              ) : (
                filteredPlans.map((plan) => (
                  <motion.div
                    key={plan.id}
                    role="button"
                    aria-disabled={plan.available === false}
                    tabIndex={plan.available === false ? -1 : 0}
                    aria-pressed={selectedPlan === plan.id}
                    onClick={() => plan.available !== false && setSelectedPlan(plan.id)}
                    onKeyDown={(e) => {
                      if (plan.available !== false && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault()
                        setSelectedPlan(plan.id)
                      }
                    }}
                    layout
                    className={`relative min-w-0 rounded-lg border-2 cursor-pointer transition-all duration-300 overflow-hidden ${
                      selectedPlan === plan.id
                        ? "bg-red-500/10 border-red-500 shadow-lg shadow-red-500/20 p-2 sm:p-4"
                        : plan.available === false
                          ? "bg-dark-500 border-dark-300 p-2 opacity-70 cursor-not-allowed sm:p-4"
                          : "bg-dark-500 border-dark-300 hover:border-red-500/50 p-2 sm:p-4"
                    }`}
                    whileHover={selectedPlan !== plan.id ? { scale: 1.02 } : {}}
                    whileTap={selectedPlan !== plan.id ? { scale: 0.98 } : {}}
                  >
                    <div className="min-w-0">
                      {selectedPlan === plan.id && (
                        <div className="absolute right-2 top-2 z-10 rounded-full bg-red-500 p-1 sm:right-4 sm:top-4">
                          <Check className="w-4 h-4 text-white" />
                        </div>
                      )}
                      <div className="mb-2 flex items-start justify-between">
                        <h3 className="flex min-w-0 flex-1 items-center gap-1 pr-5 text-[10px] font-medium leading-tight text-white sm:gap-2 sm:pr-2 sm:text-sm">
                          <span className="break-words">{plan.name}</span>
                          <span className={`hidden rounded-full px-2 py-0.5 text-xs font-medium sm:inline-flex ${
                            plan.type === "private" ? "bg-red-600 text-white" : "bg-red-600 text-white"
                          }`}>{plan.type === "private" ? "TokoPanel" : "MTS4YOU"}</span>
                        </h3>
                      </div>
                      <div className="mb-2 flex flex-wrap items-center gap-1 sm:gap-2">
                        <span className={`rounded-full px-1 py-0.5 text-[8px] font-semibold sm:px-2 sm:text-[10px] ${
                          plan.available === false ? "bg-gray-600 text-gray-200" : "bg-emerald-700/70 text-emerald-100"
                        }`}>{plan.available === false ? "Tidak Tersedia" : "Tersedia"}</span>
                        {plan.popular && <span className="hidden rounded-full bg-amber-600/80 px-2 py-0.5 text-[10px] font-semibold text-white sm:inline-flex">Populer · Banyak Dipesan</span>}
                      </div>
                      <div className="mb-2">
                        {plan.discountAmount ? (
                          <>
                            <div className="text-[9px] text-gray-500 line-through sm:text-xs">{formatRupiah(calculateDurationAdjustedPrice(plan.price, selectedDurationDays))}</div>
                            <div className="break-words text-[10px] font-bold text-red-400 sm:text-base">{formatRupiah(calculateDurationAdjustedPrice(Math.max(0, plan.price - plan.discountAmount), selectedDurationDays))}</div>
                            <div className="text-[9px] text-emerald-400 sm:text-[11px]">Potongan {formatRupiah(plan.discountAmount)}</div>
                          </>
                        ) : (
                          <div className="break-words text-[10px] font-bold text-red-400 sm:text-base">{formatRupiah(calculateDurationAdjustedPrice(plan.price, selectedDurationDays))}</div>
                        )}
                      </div>
                      <div className="mb-2 space-y-1 text-[9px] text-gray-400 sm:mb-3 sm:text-xs">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <HardDrive className="hidden h-4 w-4 shrink-0 text-gray-400 sm:block" />
                          <span className="break-words">RAM: {formatHitung(plan.memory)} MB</span>
                        </div>
                        <div className="flex min-w-0 items-center gap-1.5">
                          <MemoryStick className="hidden h-4 w-4 shrink-0 text-gray-400 sm:block" />
                          <span className="break-words">Disk: {formatHitung(plan.disk)} MB</span>
                        </div>
                        <div className="flex min-w-0 items-center gap-1.5">
                          <Cpu className="hidden h-4 w-4 shrink-0 text-gray-400 sm:block" />
                          <span className="break-words">CPU: {plan.cpu}%</span>
                        </div>
                      </div>
                      <p className="hidden text-xs text-gray-300 line-clamp-2 sm:block">{plan.description}</p>

                    </div>
                  </motion.div>
                ))
              )}
              {selectedPlanData && filteredPlans.some((plan) => plan.id === selectedPlanData.id) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3 }}
                  className="col-span-full rounded-lg border border-red-500/30 bg-dark-500 p-4"
                >
                  <h4 className="mb-3 flex items-center font-medium text-white">
                    <Info className="mr-2 h-4 w-4 text-red-500" />
                    Detail Paket Lengkap
                  </h4>
                  <div className="mb-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    <div><span className="text-gray-400">RAM:</span> <span className="font-medium text-white">{formatHitung(selectedPlanData.memory)} MB</span></div>
                    <div><span className="text-gray-400">Disk:</span> <span className="font-medium text-white">{formatHitung(selectedPlanData.disk)} MB</span></div>
                    <div><span className="text-gray-400">CPU:</span> <span className="font-medium text-white">{selectedPlanData.cpu}%</span></div>
                    <div><span className="text-gray-400">Harga:</span> <span className="font-medium text-red-400">{formatRupiah(calculateDurationAdjustedPrice(Math.max(0, selectedPlanData.price - (selectedPlanData.discountAmount || 0)), selectedDurationDays))}</span></div>
                  </div>
                  <p className="mb-3 text-sm text-gray-400">{selectedPlanData.description}</p>
                  <div>
                    <h5 className="mb-2 text-sm font-medium text-white">Fitur Paket:</h5>
                    <ul className="space-y-1">
                      {selectedPlanData.features.map((feature, index) => (
                        <li key={index} className="flex items-start text-sm">
                          <Check className="mr-2 mt-0.5 h-4 w-4 flex-shrink-0 text-red-500" />
                          <span className="text-gray-300">{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>
      </form>

      {/* Floating Button - Only show when plan is selected */}
      <AnimatePresence>
        {selectedPlan && (
          <motion.div
            className="fixed bottom-0 left-0 right-0 bg-gradient-to-t from-dark-600 via-dark-600 to-transparent pt-4 pb-6 px-4 z-40"
            initial={{ y: 100 }}
            animate={{ y: 0 }}
            exit={{ y: 100 }}
            transition={{ duration: 0.3 }}
          >
            <Button
              onClick={handleSubmit}
              className="w-full bg-gradient-to-r from-red-600 to-red-800 hover:from-red-700 hover:to-red-900 h-14 text-lg font-medium transition-all duration-300 ease-in-out transform hover:scale-[1.02] shadow-2xl"
              disabled={isValidating}
            >
              {isValidating ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Memeriksa...
                </>
              ) : (
                <>
                  <Settings className="mr-2 h-5 w-5" />
                  Beli Sekarang
                </>
              )}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <StatusModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        type={modalType}
        title={modalTitle}
        message={modalMessage}
      />

      <AdvancedSettingsBottomSheet
        isOpen={showAdvancedSettings}
        onClose={() => setShowAdvancedSettings(false)}
        onConfirm={handleAdvancedConfirm}
        onSkip={handleAdvancedSkip}
        eggs={eggs}
        isLoading={isLoadingEggs}
        selectedPlanPrice={selectedPlanPrice}
      />

      <ConfirmationDialog
        open={showConfirmation}
        onOpenChange={setShowConfirmation}
        planId={selectedPlan}
        onConfirm={handleConfirm}
        isLoading={isLoading}
        serverType={serverType}
        accessType={accessType}
        selectedEggId={selectedEggId}
        eggs={eggs}
        quantity={quantity}
        userIdentifier={username}
        appliedVoucher={appliedVoucher}
        onVoucherApplied={setAppliedVoucher}
        onVoucherRemoved={() => setAppliedVoucher(null)}
        durationDays={selectedDurationDays}
      />
    </>
  )
}
