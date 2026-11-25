import { NextResponse } from "next/server";
import { prisma } from "@glow/database";
import { z } from "zod";
import { getCurrentUser } from "../../../lib/session";

const schema = z.object({
  data: z.record(z.any()),
  billInfoId: z.string().optional().nullable(),
  kind: z.enum(["bill", "quotation"]).optional(),
});

async function resolveBillInfo(id?: string | null) {
  if (id) {
    const found = await prisma.billInfo.findUnique({ where: { id } });
    if (found) return found;
  }
  return prisma.billInfo.findFirst({ orderBy: { createdAt: "asc" } });
}

function snapshot(bi: any) {
  if (!bi) return null;
  return {
    id: bi.id,
    name: bi.name,
    companyName: bi.companyName ?? null,
    phone: bi.phone ?? [],
    address: bi.address ?? null,
    whatsapp: bi.whatsapp ?? null,
    upiId: bi.upiId ?? null,
    accountHolder: bi.accountHolder ?? null,
    bankAccount: bi.bankAccount ?? null,
    ifsc: bi.ifsc ?? null,
  };
}

export async function GET(req: Request) {
  const user = await getCurrentUser(req as any);
  if (!user) return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  const kind = new URL(req.url).searchParams.get("kind") === "quotation" ? "quotation" : "bill";
  const bills = await prisma.bill.findMany({ where: { kind }, orderBy: { createdAt: "desc" } });
  return NextResponse.json({ data: bills, error: null });
}

export async function POST(req: Request) {
  const user = await getCurrentUser(req as any);
  if (!user) return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const parsed = schema.parse(body);
    const kind = parsed.kind ?? "bill";
    const data = { ...parsed.data };
    const bi = await resolveBillInfo(parsed.billInfoId);
    const snap = snapshot(bi);
    if (snap) data.billInfo = snap;

    const bill = await prisma.bill.create({
      data: {
        kind,
        data: data as any,
        createdAt: kind === "quotation" ? new Date() : null,
        invoiceNumber: null,
      },
    });
    return NextResponse.json({ data: bill, error: null }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ data: null, error: message }, { status: 400 });
  }
}
