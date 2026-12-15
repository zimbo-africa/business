import { NextResponse } from "next/server";

import { cancelPayment, getPayment } from "@/lib/payments-store";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

// Consulta o estado do pagamento.
export async function GET(
  request: Request,
  { params }: RouteParams
) {
  const { id } = await params;

  const payment = getPayment(id);

  if (!payment) {
    return NextResponse.json(
      { error: "Payment not found" },
      { status: 404 }
    );
  }

  return NextResponse.json(payment);
}

// Cancela um pagamento pendente.
export async function PATCH(
  request: Request,
  { params }: RouteParams
) {
  const { id } = await params;

  const payment = cancelPayment(id);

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
        error: "Payment cannot be cancelled",
        status: existingPayment.status,
      },
      { status: 409 }
    );
  }

  return NextResponse.json(payment);
}