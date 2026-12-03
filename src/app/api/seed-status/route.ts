import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";

export async function GET() {
  try {
    const prisma = getPrisma();
    const state = await prisma.seedState.findUnique({
      where: { key: "progress" },
    });

    if (!state) {
      return NextResponse.json({ seeding: false });
    }

    return NextResponse.json({
      seeding: !state.done,
      loaded: state.loaded,
      total: state.total,
    });
  } catch {
    return NextResponse.json({ seeding: false });
  }
}
