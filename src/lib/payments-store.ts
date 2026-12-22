import { Payment, CreatePaymentInput } from "@/types/payment";

const PAYMENT_EXPIRATION = 5 * 60 * 1000;

const globalForPayments = globalThis as typeof globalThis & {
  payments?: Map<string, Payment>;
};

const payments =
  globalForPayments.payments ??
  (globalForPayments.payments = new Map<string, Payment>());

export function createPayment(input: CreatePaymentInput): Payment {
  cleanExpiredPayments();

  const now = Date.now();

  const payment: Payment = {
    id: `pay_${crypto.randomUUID()}`,
    token: crypto.randomUUID(),
    amount: input.amount,
    currency: input.currency,
    description: input.description,
    status: "pending",
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + PAYMENT_EXPIRATION).toISOString(),
  };

  payments.set(payment.id, payment);

  return payment;
}

// Atualiza pagamentos pendentes que atingiram o vencimento.
export function cleanExpiredPayments(): void {
  const now = Date.now();

  for (const [id, payment] of payments.entries()) {
    if (
      payment.status === "pending" &&
      now >= new Date(payment.expiresAt).getTime()
    ) {
      payments.set(id, {
        ...payment,
        status: "expired",
      });
    }
  }
}

// Recupera um pagamento e verifica sua expiração.
export function getPayment(id: string): Payment | null {
  const payment = payments.get(id);

  if (!payment) {
    return null;
  }

  if (
    payment.status === "pending" &&
    Date.now() >= new Date(payment.expiresAt).getTime()
  ) {
    const expiredPayment: Payment = {
      ...payment,
      status: "expired",
    };

    payments.set(id, expiredPayment);

    return expiredPayment;
  }

  return payment;
}

// Marca um pagamento como pago.
export function payPayment(id: string): Payment | null {
  const payment = getPayment(id);

  if (!payment) {
    return null;
  }

  // Idempotência: se já estiver pago, retorna sem modificar.
  if (payment.status === "paid") {
    return payment;
  }

  // Só permite pagar pagamentos pendentes.
  if (payment.status !== "pending") {
    throw new Error("INVALID_PAYMENT_TRANSITION");
  }

  const updatedPayment: Payment = {
    ...payment,
    status: "paid",
  };

  payments.set(id, updatedPayment);

  return updatedPayment;
}

// Cancela um pagamento.
export function cancelPayment(id: string): Payment | null {
  const payment = getPayment(id);

  if (!payment) {
    return null;
  }

  // Idempotência: se já estiver cancelado, retorna sem modificar.
  if (payment.status === "cancelled") {
    return payment;
  }

  // Só permite cancelar pagamentos pendentes.
  if (payment.status !== "pending") {
    throw new Error("INVALID_PAYMENT_TRANSITION");
  }

  const cancelledPayment: Payment = {
    ...payment,
    status: "cancelled",
  };

  payments.set(id, cancelledPayment);

  return cancelledPayment;
}

// Confirma um pagamento pendente registrando o nome do pagador.
export function confirmPayment(
  id: string,
  payerName: string
): Payment | null {
  const payment = getPayment(id);

  if (!payment || payment.status !== "pending") {
    return null;
  }

  const normalizedName = payerName.trim();

  if (!normalizedName) {
    throw new TypeError("Payer name is required.");
  }

  const confirmedPayment: Payment = {
    ...payment,
    status: "paid",
    payerName: normalizedName,
    paidAt: new Date().toISOString(),
  };

  payments.set(id, confirmedPayment);

  return confirmedPayment;
}

// Confirma um pagamento simulado.
export function confirmMockPayment(id: string): Payment | null {
  const payment = getPayment(id);

  if (!payment || payment.status !== "pending") {
    return null;
  }

  const confirmed: Payment = {
    ...payment,
    status: "paid",
    paidAt: new Date().toISOString(),
  };

  payments.set(id, confirmed);

  return confirmed;
}