import { NextResponse } from "next/server";
import { prisma } from "@glow/database";
import { renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { getCurrentUser } from "../../../../../lib/session";
import BillPdf from "../../../../../components/bill/BillPdf";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser(req as any);
  if (!user) return NextResponse.json({ data: null, error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const bill = await prisma.bill.findUnique({ where: { id } });
  if (!bill) return NextResponse.json({ data: null, error: "Not found" }, { status: 404 });

  const data = (bill.data as any) || {};
  let company: any = null;
  if (data.billInfo?.id) {
    company = await prisma.billInfo.findUnique({ where: { id: data.billInfo.id } });
  }
  if (!company) {
    company = await prisma.billInfo.findFirst({ orderBy: { createdAt: "asc" } });
  }

  let qrDataUrl: string | null = null;
  let upiLink: string | null = null;
  const isQuotation = bill.kind === "quotation";
  const upiId: string | null = data.payment?.upiId || company?.upiId || null;
  if (!isQuotation && data.options?.upiQr !== false && bill.invoiceNumber && upiId) {
    const amount = Number(data.total) || 0;
    const payee = company?.accountHolder || company?.name || company?.companyName || "Payee";
    upiLink =
      `upi://pay?pa=${encodeURIComponent(upiId)}` +
      `&pn=${encodeURIComponent(payee)}` +
      `&am=${amount.toFixed(2)}` +
      `&cu=INR` +
      `&tn=${encodeURIComponent(bill.invoiceNumber)}`;
    try {
      qrDataUrl = await QRCode.toDataURL(upiLink, { margin: 1, width: 240, errorCorrectionLevel: "M" });
    } catch {
      qrDataUrl = null;
      upiLink = null;
    }
  }

  const buffer = await renderToBuffer(
    <BillPdf
      bill={bill}
      company={company}
      qrDataUrl={qrDataUrl}
      upiLink={upiLink}
      docType={isQuotation ? "quotation" : "invoice"}
    />
  );
  const url = new URL(req.url);
  const download = url.searchParams.get("download") === "1";
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${isQuotation ? "quotation" : "invoice"}-${bill.invoiceNumber || bill.id}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
