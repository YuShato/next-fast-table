import { NextResponse } from "next/server";
import { exec } from "child_process";
import { promisify } from "util";
import { getPrisma } from "@/lib/db";

const execAsync = promisify(exec);

export async function POST() {
  try {
    const prisma = getPrisma();

    // Проверяем, не запущен ли уже seed
    const existing = await prisma.seedState.findUnique({
      where: { key: "progress" },
    });

    if (existing && !existing.done) {
      return NextResponse.json(
        { error: "Seed уже запущен", seeding: true },
        { status: 409 }
      );
    }

    // Запускаем seed в фоне
    execAsync("node prisma/seed.js", {
      cwd: process.cwd(),
      env: { ...process.env },
    });

    // Сбрасываем состояние
    await prisma.seedState.upsert({
      where: { key: "progress" },
      update: { loaded: 0, total: 0, done: false },
      create: { key: "progress", loaded: 0, total: 0, done: false },
    });

    return NextResponse.json({
      message: "Seed запущен",
      seeding: true,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}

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
