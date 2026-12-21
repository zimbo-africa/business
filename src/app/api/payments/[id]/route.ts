import { NextResponse } from "next/server";

import { cancelPayment, confirmMockPayment, getPayment } from "@/lib/payments-store";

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
