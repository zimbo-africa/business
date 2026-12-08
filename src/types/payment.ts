export type PaymentStatus = "pending" | "paid" | "failed";

export interface Payment {
  id: string;
  amount: number;
  currency: string;
  description: string;
  status: PaymentStatus;
  createdAt: string;
  expiresAt: string;
  paidAt?: string;
}

export interface CreatePaymentInput {
  amount: number;
  currency: string;
  description: string;
}
