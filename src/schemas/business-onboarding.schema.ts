import { z } from 'zod';

import { isValidCnpj } from '@/utils/cnpj';
import { BRAZIL_STATES, isBrazil, isValidPhone } from '@/utils/contact';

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
    .trim()
    .min(1, 'O telefone é obrigatório')
    .refine(isValidPhone, 'Informe um telefone válido com código do país, como +55 31 99999-0000.'),

  contactEmail: z.union([
    z.literal(''),
    z.string().trim().email('E-mail inválido'),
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
      contactEmail: z.string().optional(),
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

export const addressSchema = businessOnboardingSchema.pick({
  zipCode: true, country: true, street: true, number: true, complement: true,
  neighborhood: true, city: true, state: true, phone: true, contactEmail: true,
}).superRefine((data, context) => {
  if (isBrazil(data.country)) {
    if (!/^\d{5}-?\d{3}$/.test(data.zipCode.trim())) {
      context.addIssue({ code: 'custom', path: ['zipCode'], message: 'Informe um CEP com 8 dígitos.' });
    }
    if (!BRAZIL_STATES.includes(data.state.trim().toUpperCase())) {
      context.addIssue({ code: 'custom', path: ['state'], message: 'Informe uma UF válida, como MG.' });
    }
  }
});

export const identitySchema = businessOnboardingSchema.pick({
  logoUrl: true, businessName: true, legalName: true, cnpj: true, category: true, currency: true,
});
