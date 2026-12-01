import { Payment, CreatePaymentInput } from "@/types/payment";

const PAYMENT_EXPIRATION = 5 * 60 * 1000;

// Mantém o armazenamento disponível entre recargas de módulos
// durante o desenvolvimento.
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

export function getPayment(id: string): Payment | null {
  const payment = payments.get(id);

  if (!payment) {
    return null;
  }

  if (Date.now() >= new Date(payment.expiresAt).getTime()) {
    payments.delete(id);
    return null;
  }

  return payment;
}

export function cleanExpiredPayments(): void {
  const now = Date.now();

  for (const [id, payment] of payments.entries()) {
    if (now >= new Date(payment.expiresAt).getTime()) {
      payments.delete(id);
    }
  }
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

  const updatedPayment: Payment = {
    ...payment,
    status: "cancelled",
  };

  payments.set(id, updatedPayment);

  return updatedPayment;
}