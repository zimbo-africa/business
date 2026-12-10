import { NextResponse } from "next/server";

import { cancelPayment, getPayment } from "@/lib/payments-store";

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

export async function PATCH(
  request: Request,
  { params }: RouteParams
) {
  const { id } = await params;

  const payment = cancelPayment(id);

  if (!payment) {
    return NextResponse.json(
      { error: "Payment not found, expired or already processed" },
      { status: 404 }
    );
  }

  return NextResponse.json(payment);
}