export type PaymentStatus = "pending" | "paid" | "failed" | "cancelled" | "expired";

export interface Payment {
  id: string;
  token: string;
  amount: number;
  currency: string;
  description: string;
  status: PaymentStatus;
  createdAt: string;
  expiresAt: string;
  paidAt?: string;
  payerName?: string;
}

export interface CreatePaymentInput {
  amount: number;
  currency: string;
  description: string;
}
