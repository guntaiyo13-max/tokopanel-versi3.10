"use server"

import clientPromise from "@/lib/mongodb"
import { appConfig } from "@/data/config"
import { plans } from "@/data/plans"
import { pterodactylConfig } from "@/data/config"
import type { PaymentData } from "@/app/actions/create-payment"

type TransactionDetails = Omit<PaymentData, "_id"> & {
  planName: string
  selectedEggName: string | null
  replaceUsed?: number
  compensationClaimed?: boolean
}

export async function getSuccessfulTransactions() {
  try {
    const client = await clientPromise
    const db = client.db(appConfig.mongodb.dbName)
    const paymentsCollection = db.collection("payments")

    const transactions = await paymentsCollection.find({}).sort({ createdAt: -1 }).limit(50).toArray()

    return transactions.map((transaction) => {
      const plan = plans.find((p) => p.id === transaction.planId)
      
      // Get egg name if selectedEggId exists
      let eggName = null
      if (transaction.selectedEggId) {
        const config = transaction.serverType === "private" ? pterodactylConfig.private : pterodactylConfig.public
        const egg = config?.eggs?.find((e: any) => e.id === transaction.selectedEggId)
        eggName = egg?.nama || `Egg ID: ${transaction.selectedEggId}`
      }

      return {
        transactionId: transaction.transactionId,
        email: maskEmail(transaction.email),
        planId: transaction.planId,
        planName: plan ? plan.name : "Unknown Plan",
        total: transaction.total,
        createdAt: transaction.createdAt,
        status: transaction.status,
        selectedEggId: transaction.selectedEggId,
        selectedEggName: eggName,
      }
    })
  } catch (error) {
    console.error("Error getting successful transactions:", error)
    return []
  }
}

export async function getTransactionById(transactionId: string): Promise<TransactionDetails | null> {
  try {
    const client = await clientPromise
    const db = client.db(appConfig.mongodb.dbName)
    const paymentsCollection = db.collection("payments")

    const transaction = await paymentsCollection.findOne({ transactionId }) as PaymentData | null

    if (!transaction) {
      return null
    }

    if (transaction.replaceUsed === undefined) {
      await paymentsCollection.updateOne(
        { transactionId },
        { $set: { replaceUsed: 0 } }
      )
      transaction.replaceUsed = 0
    }

    const plan = plans.find((p) => p.id === transaction.planId)
    
    // Get egg name if selectedEggId exists
    let eggName = null
    if (transaction.selectedEggId) {
      const config = transaction.serverType === "private" ? pterodactylConfig.private : pterodactylConfig.public
      const egg = config?.eggs?.find((e: any) => e.id === transaction.selectedEggId)
      eggName = egg?.nama || `Egg ID: ${transaction.selectedEggId}`
    }

    return {
      ...transaction,
      planName: plan ? plan.name : "Unknown Plan",
      selectedEggName: eggName,
    } as TransactionDetails
  } catch (error) {
    console.error("Error getting transaction by ID:", error)
    return null
  }
}

export async function updateTransactionReplace(id: string, panelUserId: number, panelServerIds: number[]) {
  try {
    const client = await clientPromise
    const db = client.db(appConfig.mongodb.dbName)
    const paymentsCollection = db.collection("payments")

    const result = await paymentsCollection.updateOne(
      { transactionId: id, status: "completed" },
      {
        $set: { panelUserId, panelServerIds },
        $inc: { replaceUsed: 1 },
      },
    )

    if (result.matchedCount === 0) {
      return { success: false, error: "Transaksi tidak ditemukan atau belum selesai" }
    }

    const transaction = await paymentsCollection.findOne({ transactionId: id })
    return { success: true, replaceUsed: transaction?.replaceUsed }
  } catch (error) {
    console.error("Error updating transaction replace:", error)
    return { success: false, error: (error as Error).message }
  }
}

export async function claimTransactionCompensation(transactionId: string, email: string) {
  try {
    const client = await clientPromise
    const payments = client.db(appConfig.mongodb.dbName).collection("payments")
    const transaction = await payments.findOne({ transactionId })

    if (!transaction) return { success: false, error: "Transaksi tidak ditemukan" }
    if (typeof transaction.email !== "string" || transaction.email.toLowerCase() !== email.trim().toLowerCase()) {
      return { success: false, error: "Email tidak sesuai dengan transaksi ini" }
    }
    if (transaction.status !== "completed") {
      return { success: false, error: "Transaksi belum berhasil" }
    }

    const now = new Date()
    const expiry = new Date(transaction.expiresAt)
    if (!transaction.expiresAt || Number.isNaN(expiry.getTime()) || expiry <= now) {
      return { success: false, error: "Masa aktif transaksi sudah berakhir" }
    }
    if (transaction.compensationClaimed) {
      return { success: false, error: "Kompensasi untuk transaksi ini sudah pernah diklaim" }
    }

    const compensationDays = appConfig.garansi.compensationDays
    const newExpiry = new Date(expiry.getTime() + compensationDays * 86400000).toISOString()
    const result = await payments.updateOne(
      {
        transactionId,
        email: transaction.email,
        status: "completed",
        expiresAt: { $gt: now.toISOString() },
        compensationClaimed: { $ne: true },
      },
      {
        $set: {
          expiresAt: newExpiry,
          compensationClaimed: true,
          compensationClaimedAt: now.toISOString(),
          reminderSent: false,
        },
      },
    )

    if (result.modifiedCount !== 1) {
      return { success: false, error: "Kompensasi sudah diklaim atau masa aktif transaksi telah berakhir" }
    }

    return { success: true, expiresAt: newExpiry, compensationDays }
  } catch (error) {
    console.error("Error claiming transaction compensation:", error)
    return { success: false, error: "Gagal memproses klaim kompensasi" }
  }
}

function maskEmail(email: string): string {
  const [username, domain] = email.split("@")
  if (username.length <= 3) return `${username}***@${domain}`
  const visiblePart = username.substring(0, 3)
  return `${visiblePart}***@${domain}`
}
