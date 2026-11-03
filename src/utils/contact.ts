export const BRAZIL_STATES = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
export function isBrazil(country: string): boolean {
  return ['brasil', 'brazil', 'br'].includes(country.trim().toLowerCase());
}
export function formatZipCode(value: string): string {
  return value.replace(/\D/g, '').slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2');
}
export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 15);
  if (!digits) return '';
  if (!digits.startsWith('55')) return `+${digits}`;
  const prefix = '+55';
  const area = digits.slice(2, 4);
  const local = digits.slice(4);
  if (!area) return prefix;
  if (!local) return `${prefix} ${area}`;
  const split = local.length > 8 ? 5 : 4;
  return `${prefix} ${area} ${local.slice(0, split)}${local.length > split ? '-' + local.slice(split) : ''}`;
}
export function isValidPhone(value: string): boolean {
  if (!/^\+[\d ()-]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, '');
  if (digits.startsWith('0') || digits.length < 8 || digits.length > 15) return false;
  if (!digits.startsWith('55')) return true;
  if (!['11','12','13','14','15','16','17','18','19','21','22','24','27','28','31','32','33','34','35','37','38','41','42','43','44','45','46','47','48','49','51','53','54','55','61','62','63','64','65','66','67','68','69','71','73','74','75','77','79','81','82','83','84','85','86','87','88','89','91','92','93','94','95','96','97','98','99'].includes(digits.slice(2,4))) return false;
  const local = digits.slice(4);
  return (local.length === 9 && /^9\d{8}$/.test(local)) || (local.length === 8 && /^[2-5]\d{7}$/.test(local));
}
