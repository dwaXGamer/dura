import { NextResponse } from "next/server";
import { safeEqual } from "@/lib/crypto";
import { sweep } from "@/lib/sweep";

export const dynamic = "force-dynamic";

/** Called by Vercel Cron with "Authorization: Bearer $CRON_SECRET". */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(got, `Bearer ${secret}`)) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  return NextResponse.json(await sweep());
}
