import { NextResponse } from "next/server";
import { prisma } from "@glow/database";
import { z } from "zod";
import { getCurrentUser } from "../../../lib/session";
import { UNITS } from "../../../lib/units";

const schema = z.object({
  name: z.string().min(1),
  typeId: z.string().trim().optional().nullable(),
  rate: z.number().nonnegative(),
  unit: z.enum(UNITS).default("piece"),
});

export async function GET(req: Request) {
  const user = await getCurrentUser(req as any);
  if (!user) return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  const products = await prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    include: { type: true },
  });
  return NextResponse.json({ data: products, error: null });
}

export async function POST(req: Request) {
  const user = await getCurrentUser(req as any);
  if (!user) return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const parsed = schema.parse(body);
    const product = await prisma.product.create({
      data: { ...parsed, typeId: parsed.typeId || null },
      include: { type: true },
    });
    return NextResponse.json({ data: product, error: null }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ data: null, error: message }, { status: 400 });
  }
}
