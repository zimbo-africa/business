import { NextResponse } from "next/server";

import { confirmMockPayment, getPayment } from "@/lib/payments-store";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(
  request: Request,
  { params }: RouteParams
) {
  const { id } = await params;

  const payment = getPayment(id);

  if (!payment) {
    return NextResponse.json(
      { error: "Payment not found or expired" },
      { status: 404 }
    );
  }

  return NextResponse.json(payment);
}

export async function POST(_request: Request, { params }: RouteParams) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id } = await params;
  const payment = confirmMockPayment(id);
  if (!payment) {
    return NextResponse.json({ error: "Payment not found or expired" }, { status: 404 });
  }

  return NextResponse.json(payment);
}
