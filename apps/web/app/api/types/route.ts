import { NextResponse } from "next/server";
import { prisma } from "@glow/database";
import { z } from "zod";
import { getCurrentUser } from "../../../lib/session";

const schema = z.object({
  name: z.string().trim().min(1).max(60),
});

export async function GET(req: Request) {
  const user = await getCurrentUser(req as any);
  if (!user) return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  const types = await prisma.itemType.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true, services: true } } },
  });
  return NextResponse.json({ data: types, error: null });
}

export async function POST(req: Request) {
  const user = await getCurrentUser(req as any);
  if (!user) return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const parsed = schema.parse(body);

    // Reuse an existing type with the same name (case-insensitive) so the
    // inline "create on the fly" flow never makes duplicates.
    const existing = await prisma.itemType.findFirst({
      where: { name: { equals: parsed.name } },
    });
    if (existing) return NextResponse.json({ data: existing, error: null });

    const all = await prisma.itemType.findMany({ select: { id: true, name: true } });
    const match = all.find((t) => t.name.toLowerCase() === parsed.name.toLowerCase());
    if (match) return NextResponse.json({ data: match, error: null });

    const type = await prisma.itemType.create({ data: { name: parsed.name } });
    return NextResponse.json({ data: type, error: null }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ data: null, error: message }, { status: 400 });
  }
}
