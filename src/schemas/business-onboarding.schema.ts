import { z } from 'zod';

import { isValidCnpj } from '@/utils/cnpj';

export const businessOnboardingSchema = z.object({
  // Passo 1: Identidade
  logoUrl: z.string().optional(),

  businessName: z
    .string()
    .trim()
    .min(1, 'O nome do negócio é obrigatório'),

  legalName: z.string().optional(),

  cnpj: z
  .string()
  .optional()
  .refine(
    (value) => !value?.trim() || isValidCnpj(value),
    'Informe um CNPJ válido.',
  ),

  category: z.string().optional(),

  currency: z
    .string()
    .min(1, 'A moeda da loja é obrigatória'),

  // Passo 2: Endereço e contato
  zipCode: z
    .string()
    .min(1, 'O CEP é obrigatório'),

  country: z
    .string()
    .min(1, 'O país é obrigatório'),

  street: z
    .string()
    .trim()
    .min(1, 'A rua é obrigatória'),

  number: z
    .string()
    .trim()
    .min(1, 'O número é obrigatório'),

  complement: z.string().optional(),

  neighborhood: z
    .string()
    .trim()
    .min(1, 'O bairro é obrigatório'),

  city: z
    .string()
    .trim()
    .min(1, 'A cidade é obrigatória'),

  state: z
    .string()
    .trim()
    .min(1, 'O estado é obrigatório'),

  phone: z
    .string()
    .min(1, 'O telefone é obrigatório'),

  contactEmail: z.union([
    z.literal(''),
    z.string().email('E-mail inválido'),
  ]).optional(),
});

export type BusinessOnboarding = z.infer<
  typeof businessOnboardingSchema
>;

export const businessOnboardingDraftSchema =
  businessOnboardingSchema
    .partial()
    .extend({
      businessName: z.string().optional(),
      currency: z.string().optional(),

      zipCode: z.string().optional(),
      country: z.string().optional(),
      street: z.string().optional(),
      number: z.string().optional(),
      neighborhood: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      phone: z.string().optional(),
    });

export const emptyBusinessOnboarding = {
  logoUrl: '',
  businessName: '',
  legalName: '',
  cnpj: '',
  category: '',
  currency: 'BRL',
  zipCode: '',
  country: 'Brasil',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
  phone: '',
  contactEmail: '',
} satisfies BusinessOnboarding;