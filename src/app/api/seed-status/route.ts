import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";

const MAX_RETRIES = 3;
const RETRY_DELAY = 2000;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function withRetry<T>(fn: () => Promise<T>, retries = MAX_RETRIES): Promise<T> {
  let lastError: Error | undefined;
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (e: any) {
      lastError = e;
      // Permanent errors — не retry
      if (e.code && /^(23|22|42|26|0A|40)[0-9A-Z]{3}$/.test(e.code)) throw e;
      if (i < retries - 1) {
        await sleep(RETRY_DELAY * (i + 1));
      }
    }
  }
  throw lastError;
}

export async function POST() {
  try {
    const prisma = getPrisma();

    const existing = await withRetry(() =>
      prisma.seedState.findUnique({ where: { key: "progress" } })
    );

    if (existing && !existing.done) {
      return NextResponse.json(
        { error: "Seed уже запущен", seeding: true },
        { status: 409 }
      );
    }

    // Запускаем seed в фоне
    const { exec } = await import("child_process");
    const { promisify } = await import("util");
    const execAsync = promisify(exec);
    execAsync("node prisma/seed.js", {
      cwd: process.cwd(),
      env: { ...process.env },
    });

    await withRetry(() =>
      prisma.seedState.upsert({
        where: { key: "progress" },
        update: { loaded: 0, total: 0, done: false },
        create: { key: "progress", loaded: 0, total: 0, done: false },
      })
    );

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
    const state = await withRetry(() =>
      prisma.seedState.findUnique({ where: { key: "progress" } })
    );

    if (!state) {
      return NextResponse.json({ seeding: false });
    }

    return NextResponse.json({
      seeding: !state.done,
      loaded: state.loaded,
      total: state.total,
      updatedAt: state.updatedAt?.toISOString(),
    });
  } catch {
    return NextResponse.json({ seeding: false });
  }
}
