import { NextResponse } from "next/server"
import clientPromise from "@/lib/mongodb"
import { appConfig } from "@/data/config"

export async function GET() {
  try {
    const client = await clientPromise
    const db = client.db(appConfig.mongodb.dbName)

    const paymentsCollection = db.collection("payments")

    const now = new Date().toISOString()
    const activeTransactions = { status: "completed", expiresAt: { $gt: now } }
    const [totalPurchases, activeUsers, activeServers] = await Promise.all([
      paymentsCollection.countDocuments({ status: "completed" }),
      paymentsCollection.distinct("username", activeTransactions),
      paymentsCollection.aggregate([
        { $match: activeTransactions },
        { $group: { _id: null, total: { $sum: { $ifNull: ["$quantity", 1] } } } },
      ]).toArray(),
    ])

    const uniqueUsers = activeUsers
    const totalUsers = uniqueUsers.length
    const totalServers = activeServers[0]?.total ?? 0

    return NextResponse.json({
      totalUsers,
      totalServers,
      totalPurchases,
    })
  } catch (error) {
    console.error("Error fetching stats:", error)
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 })
  }
}
