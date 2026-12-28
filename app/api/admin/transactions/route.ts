import { NextResponse } from "next/server"
import { isAdminRequestAuthorized } from "@/lib/admin-auth"
import { appConfig, pterodactylConfig } from "@/data/config"
import { plans } from "@/data/plans"
import { createPanel } from "@/app/actions/create-panel"
import { generateTransactionId, calculateDurationAdjustedPrice } from "@/lib/utils"
import clientPromise from "@/lib/mongodb"
import { Pterodactyl } from "@/lib/pterodactyl"

const paymentCollection = async () => {
  const client = await clientPromise
  return client.db(appConfig.mongodb.dbName).collection("payments")
}

export async function GET(request: Request) {
  if (!isAdminRequestAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const url = new URL(request.url)
    const requestedPage = Number(url.searchParams.get("page") ?? 1)
    const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
    const search = url.searchParams.get("search")?.trim() ?? ""
    const filter = search
      ? {
          $or: ["transactionId", "username", "email"].map((field) => ({
            [field]: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" },
          })),
        }
      : {}
    const payments = await paymentCollection()
    const total = await payments.countDocuments(filter)
    const totalPages = Math.max(1, Math.ceil(total / 100))
    const currentPage = Math.min(page, totalPages)
    const transactions = await payments
      .find(
        filter,
        {
          projection: {
            transactionId: 1,
            createdAt: 1,
            planId: 1,
            username: 1,
            email: 1,
            serverType: 1,
            status: 1,
            amount: 1,
            total: 1,
            quantity: 1,
            selectedEggId: 1,
            durationDays: 1,
            expiresAt: 1,
          },
        },
      )
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * 100)
      .limit(100)
      .toArray()
    const eggs = {
      public: {
        options: await new Pterodactyl("public", "reguler").getEggs(),
        defaultEggId: pterodactylConfig.public.defaultEggId,
      },
      private: {
        options: await new Pterodactyl("private", "reguler").getEggs(),
        defaultEggId: pterodactylConfig.private.defaultEggId,
      },
    }

    return NextResponse.json({
      eggs,
      page: currentPage,
      total,
      totalPages,
      transactions: transactions.map((transaction) => ({
        ...transaction,
        _id: transaction._id.toString(),
      })),
    })
  } catch (error) {
    console.error("Gagal mengambil transaksi admin:", error)
    return NextResponse.json({ error: "Gagal mengambil transaksi" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!isAdminRequestAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await request.json()
    const plan = plans.find((item) => item.id === body.planId)
    const username = String(body.username ?? "").trim()
    const email = String(body.email ?? "").trim().toLowerCase()
    const quantity = Number(body.quantity)
    const durationDays = Number(body.durationDays)
    const selectedEggId =
      body.selectedEggId === undefined || body.selectedEggId === null || body.selectedEggId === ""
        ? undefined
        : Number(body.selectedEggId)

    if (!plan || plan.access !== "regular" || plan.type !== body.serverType) {
      return NextResponse.json({ error: "Paket atau tipe server tidak valid" }, { status: 400 })
    }
    if (!/^[a-zA-Z0-9]{3,32}$/.test(username)) {
      return NextResponse.json({ error: "Username harus 3-32 karakter alfanumerik" }, { status: 400 })
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Email tidak valid" }, { status: 400 })
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return NextResponse.json({ error: "Jumlah server harus antara 1 dan 20" }, { status: 400 })
    }
    if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 365) {
      return NextResponse.json({ error: "Durasi harus antara 1 dan 365 hari" }, { status: 400 })
    }
    if (selectedEggId !== undefined && !Number.isInteger(selectedEggId)) {
      return NextResponse.json({ error: "Pilihan egg tidak valid" }, { status: 400 })
    }

    const eggOptions = await new Pterodactyl(plan.type, "reguler").getEggs()
    const selectedEgg = eggOptions.find((egg) => egg.id === selectedEggId)
    if (selectedEggId !== undefined && !selectedEgg) {
      return NextResponse.json({ error: "Egg tidak tersedia untuk tipe server ini" }, { status: 400 })
    }

    const createdAt = new Date().toISOString()
    const transactionId = generateTransactionId()
    const planAmount = calculateDurationAdjustedPrice(
      Math.max(0, plan.price - (plan.discountAmount || 0)),
      durationDays,
    ) * quantity
    const amount = planAmount + (selectedEgg?.harga ?? 0) * quantity
    const planDiscountAmount = Math.max(
      0,
      calculateDurationAdjustedPrice(plan.price, durationDays) -
        calculateDurationAdjustedPrice(Math.max(0, plan.price - (plan.discountAmount || 0)), durationDays),
    ) * quantity
    const payments = await paymentCollection()

    await payments.insertOne({
      transactionId,
      vpediaId: "admin",
      createdAt,
      planId: plan.id,
      username,
      email,
      serverType: plan.type,
      accessType: plan.access,
      amount,
      fee: 0,
      total: amount,
      qrImageUrl: "",
      expirationTime: createdAt,
      status: "paid",
      quantity,
      durationDays,
      discountAmount: 0,
      planDiscountAmount,
      selectedEggId: selectedEggId ?? null,
      replaceUsed: 0,
    })

    try {
      const panel = await createPanel({
        idtransaksi: transactionId,
        username,
        email,
        memory: plan.memory,
        disk: plan.disk,
        cpu: plan.cpu,
        planId: plan.id,
        createdAt,
        serverType: plan.type,
        accessType: "reguler",
        quantity,
        total: amount,
        durationDays,
        basePrice: amount + planDiscountAmount,
        discountAmount: 0,
        selectedEggId,
      })
      const expiresAt = new Date(Date.now() + durationDays * 86400000).toISOString()
      await payments.updateOne(
        { transactionId },
        {
          $set: {
            status: "completed",
            panelDetails: {
              username,
              password: panel.password,
              serverId: panel.serverIds.join(", "),
              serverType: plan.type,
            },
            panelUserId: panel.userId,
            panelServerIds: panel.serverIds,
            expiresAt,
          },
        },
      )

      return NextResponse.json(
        {
          success: true,
          transactionId,
          panelDetails: {
            username,
            password: panel.password,
            userId: panel.userId,
            serverIds: panel.serverIds,
            expiresAt,
          },
        },
        { status: 201 },
      )
    } catch (error) {
      await payments.updateOne({ transactionId }, { $set: { status: "failed" } })
      throw error
    }
  } catch (error) {
    console.error("Gagal membuat transaksi admin:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Gagal membuat transaksi dan panel" },
      { status: 500 },
    )
  }
}

export async function PATCH(request: Request) {
  if (!isAdminRequestAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await request.json()
    const transactionId = String(body.transactionId ?? "").trim()
    const allowedStatuses = ["pending", "paid", "completed", "failed", "expired"]
    const updates: Record<string, string | number> = {}

    if (!transactionId) {
      return NextResponse.json({ error: "ID transaksi wajib diisi" }, { status: 400 })
    }
    if (body.status !== undefined) {
      if (!allowedStatuses.includes(body.status)) {
        return NextResponse.json({ error: "Status transaksi tidak valid" }, { status: 400 })
      }
      updates.status = body.status
    }
    if (body.amount !== undefined || body.total !== undefined) {
      const amount = Number(body.amount)
      const total = Number(body.total)
      if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(total) || total < 0) {
        return NextResponse.json({ error: "Nominal transaksi tidak valid" }, { status: 400 })
      }
      updates.amount = amount
      updates.total = total
    }
    if (body.expiresAt !== undefined) {
      const expiresAt = String(body.expiresAt)
      if (expiresAt && Number.isNaN(new Date(expiresAt).getTime())) {
        return NextResponse.json({ error: "Tanggal masa aktif tidak valid" }, { status: 400 })
      }
      if (expiresAt) updates.expiresAt = new Date(expiresAt).toISOString()
    }
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Tidak ada data yang diubah" }, { status: 400 })
    }

    const result = await (await paymentCollection()).updateOne({ transactionId }, { $set: updates })
    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Gagal memperbarui transaksi admin:", error)
    return NextResponse.json({ error: "Gagal memperbarui transaksi" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  if (!isAdminRequestAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { transactionId } = await request.json()
    const result = await (await paymentCollection()).deleteOne({
      transactionId: String(transactionId ?? "").trim(),
    })
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan" }, { status: 404 })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Gagal menghapus transaksi admin:", error)
    return NextResponse.json({ error: "Gagal menghapus transaksi" }, { status: 500 })
  }
}
