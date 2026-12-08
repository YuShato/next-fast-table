import { NextResponse } from "next/server";

let progress = 0;

export async function GET() {
  // Симулируем прогресс: 0 → 50% → 100%
  progress = Math.min(progress + 15, 100);

  if (progress < 100) {
    return NextResponse.json({
      seeding: true,
      loaded: Math.floor(progress * 4750.54),
      total: 475054,
    });
  }

  return NextResponse.json({
    seeding: false,
    loaded: 475054,
    total: 475054,
    updatedAt: new Date().toISOString(),
  });
}
