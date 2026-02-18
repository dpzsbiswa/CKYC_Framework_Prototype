/**
 * Masks a document/NID number showing only last 4 digits
 * Example: "1234567890" => "******7890"
 */
export function maskDocNumber(value: string | undefined | null): string {
  if (!value) return '****';
  const str = String(value).replace(/\s/g, '');
  if (str.length <= 4) return str;
  const visible = str.slice(-4);
  const masked = '*'.repeat(str.length - 4);
  return masked + visible;
}

/**
 * Masks NID in format ****-****-1234
 * Example: "12345678901234" => "****-****-1234"
 */
export function maskNid(value: string | undefined | null): string {
  if (!value) return '****-****-****';
  const str = String(value).replace(/\D/g, '');
  if (str.length <= 4) return str;
  const visible = str.slice(-4);
  const masked = '*'.repeat(Math.max(0, str.length - 4));
  // Format as ****-****-1234
  if (masked.length >= 8) {
    return `${masked.slice(0, 4)}-${masked.slice(4, 8)}-${visible}`;
  }
  return `${masked}-${visible}`;
}

/**
 * Masks an email address
 * Example: "abc@gmail.com" => "a***@gmail.com"
 */
export function maskEmail(email: string | undefined | null): string {
  if (!email) return '***@***.***';
  const [local, domain] = email.split('@');
  if (!domain) return '***@***.***';
  
  const maskedLocal = local.length > 1 
    ? local[0] + '*'.repeat(Math.min(local.length - 1, 5))
    : local;
  
  return `${maskedLocal}@${domain}`;
}

/**
 * Masks a phone number showing only last 4 digits
 * Example: "9801234567" => "******4567"
 */
export function maskPhone(phone: string | undefined | null): string {
  if (!phone) return '****';
  const str = String(phone).replace(/\D/g, '');
  if (str.length <= 4) return str;
  const visible = str.slice(-4);
  const masked = '*'.repeat(str.length - 4);
  return masked + visible;
}

/**
 * Masks a name showing first letter of each word
 * Example: "John Doe" => "J*** D***"
 */
export function maskName(name: string | undefined | null): string {
  if (!name) return '***';
  return name.split(' ').map(word => {
    if (word.length === 0) return '';
    return word[0] + '*'.repeat(Math.min(word.length - 1, 4));
  }).join(' ');
}

/**
 * Formats a date string for display
 */
export function formatDate(dateString: string | undefined | null): string {
  if (!dateString) return '-';
  try {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return dateString;
  }
}

/**
 * Formats a datetime string for display
 */
export function formatDateTime(dateString: string | undefined | null): string {
  if (!dateString) return '-';
  try {
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return dateString;
  }
}
