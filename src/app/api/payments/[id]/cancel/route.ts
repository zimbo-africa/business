import { NextRequest, NextResponse } from "next/server";
import { cancelPayment } from "@/lib/payments-store";

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function POST(
  _request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params;

    const payment = cancelPayment(id);

    if (!payment) {
      return NextResponse.json(
        { error: "Pagamento não encontrado ou expirado." },
        { status: 404 }
      );
    }

    return NextResponse.json(payment, { status: 200 });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "INVALID_PAYMENT_TRANSITION"
    ) {
      return NextResponse.json(
        { error: "Não é possível cancelar um pagamento que não está pendente." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "Erro interno ao cancelar o pagamento." },
      { status: 500 }
    );
  }
}