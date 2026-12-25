"use server"
 
import { getPayment, updatePaymentStatus } from "./create-payment"
import { revalidatePath } from "next/cache"
import { plans } from "@/data/plans"
import { createPanel } from "./create-panel"
import { appConfig } from "@/data/config"
import { markVoucherAsUsed } from "./voucher-actions"
import { recordReferralOrder } from "./referral-tracking"
import clientPromise from "@/lib/mongodb"
import { sendTelegramTestimonial } from "@/lib/telegram-service"

const API_ID = appConfig.pay.api_id
const API_KEY = appConfig.pay.api_key
const API_STATUS_URL = "https://sakurupiah.id/api/status-transaction.php"

export async function checkPaymentStatus(transactionId: string) {
  try {
    if (!API_ID || !API_KEY) {
      return { success: false, error: "Konfigurasi pembayaran belum lengkap" }
    }

    const payment = await getPayment(transactionId)
    if (!payment) {
      return { success: false, error: "Pembayaran tidak ditemukan" }
    }

    if (payment.status === "completed") {
      return {
        success: true,
        status: "completed",
        panelDetails: payment.panelDetails,
      }
    }

    if (payment.isRenewal && payment.renewalForTransactionId) {
      const target = await getPayment(payment.renewalForTransactionId)
      if (!target || target.status !== "completed" || target.email.toLowerCase() !== payment.email.toLowerCase()) {
        return { success: false, error: "Transaksi panel yang diperpanjang sudah tidak aktif" }
      }

      const form = new FormData()
      form.append("api_id", API_ID)
      form.append("method", "status")
      form.append("trx_id", payment.vpediaId)
      const response = await fetch(API_STATUS_URL, { method: "POST", body: form, headers: { Authorization: `Bearer ${API_KEY}` } })
      const data = await response.json()
      if (data.status !== "200") return { success: false, error: "Gagal cek status pembayaran" }
      const status = data.data?.[0]?.status?.toLowerCase()
      if (status === "pending") return { success: true, status: "pending" }
      if (status === "gagal") {
        await updatePaymentStatus(transactionId, "failed")
        return { success: true, status: "failed" }
      }
      if (status !== "berhasil") return { success: true, status: "pending" }

      const client = await clientPromise
      const db = client.db(appConfig.mongodb.dbName)
      const now = Date.now()
      const currentExpiry = target.expiresAt ? new Date(target.expiresAt).getTime() : now
      const expiresAt = new Date(Math.max(now, currentExpiry) + (payment.renewalDays || 30) * 86400000).toISOString()
      await db.collection("payments").updateOne(
        { transactionId: target.transactionId, status: "completed" },
        { $set: { expiresAt, reminderSent: false } },
      )
      await updatePaymentStatus(transactionId, "completed", target.panelDetails, {
        panelUserId: target.panelUserId,
        panelServerIds: target.panelServerIds,
        expiresAt,
      })
      const renewalPlan = plans.find((item) => item.id === payment.planId)
      if (renewalPlan) {
        sendTelegramTestimonial(payment.transactionId, `${renewalPlan.name} - Perpanjangan`, payment.total || payment.amount, payment.email, 1, payment.username, payment.total || payment.amount, payment.renewalDays || 30, new Date().toISOString()).catch(console.error)
      }
      revalidatePath(`/invoice/${transactionId}`)
      return { success: true, status: "completed", panelDetails: target.panelDetails }
    }

    const form = new FormData()
    form.append("api_id", API_ID)
    form.append("method", "status")
    form.append("trx_id", payment.vpediaId)

    const response = await fetch(API_STATUS_URL, {
      method: "POST",
      body: form,
      headers: {
        Authorization: `Bearer ${API_KEY}`,
      },
    })

    const raw = await response.text()
    let data: any

    try {
      data = JSON.parse(raw)
    } catch {
      console.error("Sakurupiah NON-JSON:", raw)
      return { success: false, error: "Response Sakurupiah tidak valid" }
    }

    if (data.status !== "200") {
      return { success: false, error: "Gagal cek status pembayaran" }
    }

    const status = data.data?.[0]?.status?.toLowerCase()

    if (status === "pending") {
      return { success: true, status: "pending" }
    }

    if (status === "berhasil") {
      await updatePaymentStatus(transactionId, "paid")

      const plan = plans.find((p) => p.id === payment.planId)
      if (!plan) {
        return { success: false, error: "Plan tidak ditemukan" }
      }

      const panelResult = await createPanel({
        idtransaksi: transactionId,
        username: payment.username,
        email: payment.email,
        memory: plan.memory,
        disk: plan.disk,
        cpu: plan.cpu,
        planId: payment.planId,
        createdAt: payment.createdAt,
        serverType: payment.serverType, 
        accessType: payment.accessType === "admin" ? "admin" : "reguler",
        selectedEggId: payment.selectedEggId ?? undefined,
        quantity: payment.quantity,
        total: payment.total || payment.amount,
        durationDays: payment.durationDays,
        basePrice: payment.amount + (payment.discountAmount || 0) + (payment.planDiscountAmount || 0),
        discountAmount: payment.discountAmount,
        fee: payment.fee,
      })

      if (!panelResult.success) {
        await updatePaymentStatus(transactionId, "failed")
        return { success: false, error: "Gagal membuat panel" }
      }

      // Mark voucher as used if provided
      if (payment.voucherCode) {
        const markResult = await markVoucherAsUsed(payment.username, payment.voucherCode)
        if (!markResult.success) {
          console.warn(
            `Warning: Gagal menandai voucher ${payment.voucherCode} sebagai dipakai untuk user ${payment.username}: ${markResult.message}`
          )
          // Continue anyway, don't fail the payment completion
        }
      }

      // Record referral order if customer came from referral link
      if (payment.referralCode) {
        const referralResult = await recordReferralOrder(
          payment.referralCode,
          transactionId,
          payment.username,
          payment.planId,
          payment.total || payment.amount
        )
        if (referralResult.success) {
          console.log(`Referral commission recorded: Rp ${referralResult.commission} for affiliate ${referralResult.affiliateId}`)
        } else {
          console.warn(`Warning: Gagal merecord referral order: ${referralResult.error}`)
          // Continue anyway, don't fail the payment completion
        }
      }

      const panelDetails = {
        username: payment.username,
        password: panelResult.password,
        serverId: panelResult.serverIds.join(", "),
        serverType: payment.serverType,
      }
      
      const masaAktifHari = String(payment.durationDays ?? plan.durationDays ?? 30)
      const ms = parseInt(masaAktifHari, 10) * (masaAktifHari.endsWith("m") ? 60000 : masaAktifHari.endsWith("h") ? 3600000 : 86400000)
const expiresAt = new Date(Date.now() + ms).toISOString()

      await updatePaymentStatus(transactionId, "completed", panelDetails, {
        panelUserId: panelResult.userId,
        panelServerIds: panelResult.serverIds,
        expiresAt,
      })
      revalidatePath(`/invoice/${transactionId}`)

      return {
        success: true,
        status: "completed",
        panelDetails,
        showWhatsappPopup: true,
      }
    }

    if (status === "gagal") {
      await updatePaymentStatus(transactionId, "failed")
      return { success: true, status: "failed" }
    }

    return { success: true, status: "pending" }
  } catch (error) {
    console.error("Error checking payment status:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Kesalahan memeriksa status pembayaran",
    }
  }
}
