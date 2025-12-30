import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

export async function GET() {
  try {
    const filePath = path.join(process.cwd(), "public", "status.json");
    const raw = await readFile(filePath, "utf8");
    const data = JSON.parse(raw) as Array<Record<string, unknown>>;
    const filtered = data.filter((row) => {
      const v = (row as { isPublic?: boolean }).isPublic;
      return v === true;
    });
    return NextResponse.json(filtered, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load data" },
      { status: 500 },
    );
  }
}


