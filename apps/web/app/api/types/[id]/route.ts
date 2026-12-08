import { NextResponse } from "next/server";
import { prisma } from "@glow/database";
import { z } from "zod";
import { getCurrentUser } from "../../../../lib/session";

const schema = z.object({
  name: z.string().trim().min(1).max(60),
});

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser(req as any);
  if (!user) return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const type = await prisma.itemType.findUnique({
    where: { id },
    include: { _count: { select: { products: true, services: true } } },
  });
  if (!type) return NextResponse.json({ data: null, error: "Not found" }, { status: 404 });
  return NextResponse.json({ data: type, error: null });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser(req as any);
  if (!user) return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  try {
    const body = await req.json();
    const parsed = schema.parse(body);

    const all = await prisma.itemType.findMany({ select: { id: true, name: true } });
    const clash = all.find(
      (t) => t.id !== id && t.name.toLowerCase() === parsed.name.toLowerCase()
    );
    if (clash) {
      return NextResponse.json(
        { data: null, error: `A type named "${clash.name}" already exists.` },
        { status: 400 }
      );
    }

    const type = await prisma.itemType.update({ where: { id }, data: parsed });
    return NextResponse.json({ data: type, error: null });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ data: null, error: message }, { status: 400 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser(req as any);
  if (!user) return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  // Products/services referencing this type are uncategorised (typeId -> null).
  await prisma.itemType.delete({ where: { id } });
  return NextResponse.json({ data: { ok: true }, error: null });
}
