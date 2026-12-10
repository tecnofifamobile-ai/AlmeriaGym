import { NextResponse } from "next/server";
import { verifyPhotoAccess } from "@/lib/whatsapp/photo-access";
import { GimnastaRepository } from "@/repositories/GimnastaRepository";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" };
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("id") || "";
  if (!verifyPhotoAccess(id, Number(params.get("expires")), params.get("token") || "", process.env.WHATSAPP_PHOTO_SECRET || "")) {
    return new NextResponse(null, { status: 403, headers });
  }
  try {
    // The scoped signature authorizes only this student's avatar, never an arbitrary Storage path.
    const photo = await GimnastaRepository.firmarFotoPanelWhatsApp(id);
    if (!photo) return new NextResponse(null, { status: 404, headers });
    return NextResponse.redirect(photo, { status: 307, headers });
  } catch { return new NextResponse(null, { status: 503, headers }); }
}
