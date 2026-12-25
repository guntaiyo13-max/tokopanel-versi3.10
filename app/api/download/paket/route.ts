import { NextResponse } from "next/server"
import { plans, scripts } from "@/public/download/paket"

export async function GET() {
  return NextResponse.json({ plans, scripts })
}
