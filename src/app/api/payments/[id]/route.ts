import { NextResponse } from "next/server";

import { getPayment } from "@/lib/payments-store";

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