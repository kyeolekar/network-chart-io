export type EntityType = 'person' | 'company' | 'address';

const COMPANY_PATTERNS: RegExp[] = [
  /\b(Corp|Inc|LLC|Ltd|Co|GmbH|SA|PLC|Group|Partners|Holdings|Enterprises|Technologies|Solutions|Labs|Ventures)\b/i,
  /&/,
];

const ADDRESS_PATTERNS: RegExp[] = [
  /\d+\s+\w+\s+(St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ln|Lane|Blvd|Way|Pl|Place|Ct|Court|Parkway|Pkwy|Hwy|Highway|Sq|Square)\b/i,
  /^\d+\s+\w+/,
];

export function detectType(name: string): EntityType {
  for (const pattern of COMPANY_PATTERNS) {
    if (pattern.test(name)) return 'company';
  }
  for (const pattern of ADDRESS_PATTERNS) {
    if (pattern.test(name)) return 'address';
  }
  return 'person';
}

export const EMOJI: Record<EntityType, string> = {
  person: '\u{1F464}',
  company: '\u{1F3E2}',
  address: '\u{1F4CD}',
};
