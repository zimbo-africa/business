import { jsPDF } from 'jspdf';

import type { Sale } from '@/lib/sale';
import type { BusinessOnboarding } from '@/schemas/business-onboarding.schema';
import type { Payment } from '@/types/payment';

async function receiptLogo(logoUrl: string) {
  if (!logoUrl.startsWith('data:image/webp;')) return logoUrl;

  const image = new Image();
  image.src = logoUrl;
  await image.decode();

  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Não foi possível processar o logo do negócio.');
  context.drawImage(image, 0, 0);
  return canvas.toDataURL('image/png');
}

export async function createReceiptPdf(
  sale: Sale,
  business: BusinessOnboarding,
  payer: string,
  payment: Payment,
) {
  if (
    payment.status !== 'paid' ||
    payment.amount !== sale.totals.total_cents ||
    payment.currency !== sale.currency
  ) {
    throw new Error('O pagamento da venda ainda não foi confirmado.');
  }

  const width = 100;
  const height = 159;
  const margin = 6.5;
  const right = width - margin;
  const innerWidth = right - margin;
  const rowHeight = 4.5;
  const pdf = new jsPDF({ unit: 'mm', format: [width, height] });
  const currency = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: sale.currency,
  });
  const amount = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const address = sale.merchant.address;
  let y = 8;

  pdf.setTextColor('#101033');
  pdf.setFontSize(9);

  function reserve(space: number) {
    if (y + space <= height - 7) return false;
    pdf.addPage();
    y = 8;
    return true;
  }

  function centered(value: string, bold = false) {
    pdf.setFont('courier', bold ? 'bold' : 'normal');
    for (const line of pdf.splitTextToSize(value, innerWidth) as string[]) {
      reserve(rowHeight);
      pdf.text(line, width / 2, y, { align: 'center', baseline: 'top' });
      y += rowHeight;
    }
  }

  function separator() {
    reserve(6);
    pdf.setDrawColor('#8585A5');
    pdf.setLineWidth(0.18);
    pdf.setLineDashPattern([0.55, 0.55], 0);
    pdf.line(margin, y + 1.5, right, y + 1.5);
    pdf.setLineDashPattern([], 0);
    y += 6;
  }

  function pair(label: string, value: string, bold = false) {
    pdf.setFont('courier', bold ? 'bold' : 'normal');
    const available = innerWidth - pdf.getTextWidth(label) - 3;
    const lines = pdf.splitTextToSize(value, available) as string[];
    reserve(lines.length * rowHeight);
    pdf.text(label, margin, y, { baseline: 'top' });
    for (const line of lines) {
      reserve(rowHeight);
      pdf.text(line, right, y, { align: 'right', baseline: 'top' });
      y += rowHeight;
    }
  }

  const quantityX = right - 23;
  const unitX = right - 12;

  function numberCell(value: string, x: number, maxWidth: number) {
    const shrink = Math.min(1, maxWidth / pdf.getTextWidth(value));
    pdf.setFontSize(9 * shrink);
    pdf.text(value, x, y, { align: 'right', baseline: 'top' });
    pdf.setFontSize(9);
  }

  function itemHeader() {
    pdf.setFont('courier', 'bold');
    pdf.text('ITEM', margin, y, { baseline: 'top' });
    numberCell('QTD', quantityX, 9);
    numberCell('UNIT', unitX, 10);
    numberCell('TOTAL', right, 11);
    y += rowHeight;
  }

  if (business.logoUrl) {
    const logoUrl = await receiptLogo(business.logoUrl);
    const logo = pdf.getImageProperties(logoUrl);
    const scale = 13 / Math.max(logo.width, logo.height);
    const logoWidth = logo.width * scale;
    const logoHeight = logo.height * scale;
    pdf.addImage(logoUrl, logo.fileType, (width - logoWidth) / 2, y + (13 - logoHeight) / 2, logoWidth, logoHeight);
  } else {
    pdf.setFillColor('#FFE58A');
    pdf.roundedRect((width - 13) / 2, y, 13, 13, 3, 3, 'F');
    const initials = sale.merchant.name.split(/\s+/).map((word) => word[0]).slice(0, 2).join('');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.setTextColor('#713F12');
    pdf.text(initials.toUpperCase(), width / 2, y + 6.5, { align: 'center', baseline: 'middle' });
    pdf.setTextColor('#101033');
    pdf.setFontSize(9);
  }
  y += 15.5;

  centered(sale.merchant.name.toUpperCase(), true);
  if (business.legalName) centered(business.legalName);
  if (business.cnpj) centered(`CNPJ ${sale.merchant.document}`);
  centered([
    [address.street, address.number].join(', '),
    business.complement,
    business.neighborhood,
  ].filter(Boolean).join(' · '));
  centered([[address.city, address.state].join(', '), business.zipCode].filter(Boolean).join(' · '));

  separator();
  centered('COMPROVANTE DE VENDA', true);
  const date = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(payment.paidAt ?? payment.createdAt));
  centered(`Nº ${sale.sale_id} · ${date}`);
  separator();

  reserve(rowHeight * 2);
  itemHeader();
  for (const item of sale.items) {
    pdf.setFont('courier', 'normal');
    const lines = pdf.splitTextToSize(item.name, quantityX - margin - 11) as string[];
    if (reserve(lines.length * rowHeight)) {
      itemHeader();
      pdf.setFont('courier', 'normal');
    }
    numberCell(String(item.quantity), quantityX, 9);
    numberCell(amount.format(item.unit_price_cents / 100), unitX, 10);
    numberCell(amount.format(item.total_cents / 100), right, 11);
    for (const line of lines) {
      if (reserve(rowHeight)) {
        itemHeader();
        pdf.setFont('courier', 'normal');
      }
      pdf.text(line, margin, y, { baseline: 'top' });
      y += rowHeight;
    }
  }

  reserve(6 + rowHeight * 3);
  separator();
  pair('Itens', String(sale.totals.items_count));
  pair('Subtotal', currency.format(sale.totals.subtotal_cents / 100));
  pair('TOTAL', currency.format(sale.totals.total_cents / 100), true);
  separator();
  pair('Forma de pagamento', 'Zimbo');
  pair('Pago por', payer);
  pair('Transação', payment.id);

  reserve(17);
  y += 2;
  pdf.setDrawColor('#101033');
  pdf.rect(margin, y, innerWidth, 8);
  y += 2;
  centered('SEM VALOR FISCAL', true);
  y += 3.5;
  pdf.setTextColor('#585878');
  centered('Obrigado pela preferência!');

  return pdf;
}
