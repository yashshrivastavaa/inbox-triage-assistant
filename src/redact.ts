export interface RedactionResult {
  text: string;
  hadAadhaar: boolean;
  hadPhone: boolean;
  hadEmail: boolean;
}

const AADHAAR_REGEX = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PHONE_REGEX = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g;
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

/**
 * Redacts Aadhaar-style 12-digit numbers, Indian phone numbers, and email addresses.
 */
export function redactPII(input: string): RedactionResult {
  let hadAadhaar = false;
  let hadPhone = false;
  let hadEmail = false;

  let text = input.replace(AADHAAR_REGEX, () => {
    hadAadhaar = true;
    return '[REDACTED_AADHAAR]';
  });

  text = text.replace(PHONE_REGEX, () => {
    hadPhone = true;
    return '[REDACTED_PHONE]';
  });

  text = text.replace(EMAIL_REGEX, () => {
    hadEmail = true;
    return '[REDACTED_EMAIL]';
  });

  return { text, hadAadhaar, hadPhone, hadEmail };
}
