/**
 * Scenarios API — Vercel-compatible.
 * Vercel serverless has a read-only filesystem, so persistence is handled
 * client-side via Zustand persist (localStorage). This route is a no-op
 * stub kept for future database integration (e.g. Vercel KV / Postgres).
 */
import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json([]);
}

export async function POST() {
  // Persistence is handled in the browser via zustand/persist.
  // A future version can wire this to Vercel KV or Neon Postgres.
  return NextResponse.json({ ok: true });
}
