export function maskMobileNo(mobileNo: string): string {
  const digits = mobileNo.replace(/\D/g, '');

  if (digits.length < 4) {
    return '****';
  }

  return `******${digits.slice(-4)}`;
}