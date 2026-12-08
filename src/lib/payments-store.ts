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

  if (payment.status !== "paid" && Date.now() >= new Date(payment.expiresAt).getTime()) {
    payments.delete(id);
    return null;
  }

  return payment;
}

export function cleanExpiredPayments(): void {
  const now = Date.now();

  for (const [id, payment] of payments.entries()) {
    if (payment.status !== "paid" && now >= new Date(payment.expiresAt).getTime()) {
      payments.delete(id);
    }
  }
}

export function confirmMockPayment(id: string): Payment | null {
  const payment = getPayment(id);
  if (!payment || payment.status !== "pending") return payment;

  const confirmed: Payment = {
    ...payment,
    status: "paid",
    paidAt: new Date().toISOString(),
  };
  payments.set(id, confirmed);
  return confirmed;
}
