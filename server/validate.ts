import { isIsoDate } from './dates.ts';

/** An error that is safe to show to the person using the app. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type Rule =
  | { type: 'text'; required?: boolean; max?: number }
  | { type: 'email'; required?: boolean }
  | { type: 'integer'; min: number; max: number }
  | { type: 'percent' }
  | { type: 'date' }
  | { type: 'time' }
  | { type: 'choice'; choices: readonly string[] };

export type Rules = Record<string, Rule & { label: string }>;
export type Values = Record<string, string | number>;

function checkField(rule: Rule & { label: string }, raw: unknown): string | number {
  const { label } = rule;
  switch (rule.type) {
    case 'text':
    case 'email': {
      const value = typeof raw === 'string' ? raw.trim() : '';
      if (!value && rule.required) throw new ApiError(400, `${label} is required.`);
      const max = rule.type === 'text' ? (rule.max ?? 200) : 200;
      if (value.length > max) throw new ApiError(400, `${label} can have at most ${max} characters.`);
      if (rule.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        throw new ApiError(400, `${label} is not a valid email address.`);
      }
      return value;
    }
    case 'integer':
      if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < rule.min || raw > rule.max) {
        throw new ApiError(400, `${label} must be a whole number from ${rule.min} to ${rule.max}.`);
      }
      return raw;
    case 'percent':
      if (typeof raw !== 'number' || !(raw >= 0 && raw <= 100)) {
        throw new ApiError(400, `${label} must be a number from 0 to 100.`);
      }
      return raw;
    case 'date':
      if (!isIsoDate(raw)) throw new ApiError(400, `${label} must be a real date.`);
      return raw;
    case 'time':
      if (typeof raw !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw)) {
        throw new ApiError(400, `${label} must be a time such as 09:30.`);
      }
      return raw;
    case 'choice':
      if (typeof raw !== 'string' || !rule.choices.includes(raw)) {
        throw new ApiError(400, `${label} must be one of: ${rule.choices.join(', ')}.`);
      }
      return raw;
  }
}

/** Keeps only the known fields and checks each one. Unknown fields are ignored. */
export function validate(rules: Rules, body: unknown): Values {
  if (typeof body !== 'object' || body === null) throw new ApiError(400, 'Send the fields as JSON.');
  const input = body as Record<string, unknown>;
  return Object.fromEntries(Object.entries(rules).map(([name, rule]) => [name, checkField(rule, input[name])]));
}

export function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw new ApiError(400, 'The id is not valid.');
  return id;
}
