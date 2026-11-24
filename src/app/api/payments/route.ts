import { NextRequest, NextResponse } from "next/server";

import { createPayment } from "@/lib/payments-store";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const { amount, currency, description } = body;

    if (
      typeof amount !== "number" ||
      !Number.isInteger(amount) ||
      amount <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid payment amount" },
        { status: 400 }
      );
    }

    if (
      typeof currency !== "string" ||
      typeof description !== "string"
    ) {
      return NextResponse.json(
        { error: "Invalid payment data" },
        { status: 400 }
      );
    }

    const payment = createPayment({
      amount,
      currency,
      description,
    });

    return NextResponse.json(payment, { status: 201 });

  } catch {
    return NextResponse.json(
      { error: "Could not create payment" },
      { status: 400 }
    );
  }
}