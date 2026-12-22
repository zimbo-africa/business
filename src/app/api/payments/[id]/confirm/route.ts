import { NextRequest, NextResponse } from "next/server";

import { confirmPayment, getPayment } from "@/lib/payments-store";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function POST(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const { payerName } = body;

    if (typeof payerName !== "string" || !payerName.trim()) {
      return NextResponse.json(
        { error: "Invalid payer name" },
        { status: 400 }
      );
    }

    const payment = confirmPayment(id, payerName);

    if (!payment) {
      const existingPayment = getPayment(id);

      if (!existingPayment) {
        return NextResponse.json(
          { error: "Payment not found" },
          { status: 404 }
        );
      }

      return NextResponse.json(
        {
          error: "Payment cannot be confirmed",
          status: existingPayment.status,
        },
        { status: 409 }
      );
    }

    return NextResponse.json(payment);
  } catch {
    return NextResponse.json(
      { error: "Could not confirm payment" },
      { status: 400 }
    );
  }
}