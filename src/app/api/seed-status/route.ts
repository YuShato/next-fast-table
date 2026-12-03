import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const CHECKPOINT_PATH = path.join(process.cwd(), "prisma", "seed-checkpoint.json");
const DATA_PATH = path.join(process.cwd(), "prisma", "data.json");

export async function GET() {
  try {
    if (fs.existsSync(CHECKPOINT_PATH)) {
      const checkpoint = JSON.parse(fs.readFileSync(CHECKPOINT_PATH, "utf8"));
      return NextResponse.json({
        seeding: true,
        loaded: checkpoint.nextIndex,
        total: checkpoint.total,
      });
    }

    if (fs.existsSync(DATA_PATH)) {
      const data = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
      return NextResponse.json({
        seeding: false,
        total: data.length,
      });
    }

    return NextResponse.json({ seeding: false });
  } catch {
    return NextResponse.json({ seeding: false });
  }
}
