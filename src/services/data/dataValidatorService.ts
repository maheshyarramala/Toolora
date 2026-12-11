import { serializeCsv, type ResolvedCsvDelimiter } from './csvCoreService';

export type ValidationRuleType =
  | 'required'
  | 'email'
  | 'phone'
  | 'numeric'
  | 'integer'
  | 'date'
  | 'min-value'
  | 'max-value'
  | 'min-length'
  | 'max-length'
  | 'unique'
  | 'allowed-values';

export type PhoneCountryPreset = 'international' | 'IN' | 'US' | 'UK';

export interface ColumnValidationRule {
  id: string;
  columnIndex: number;
  type: ValidationRuleType;
  /** Numeric threshold for min-value, max-value, min-length, max-length */
  threshold?: number;
  /** Country preset when type === 'phone' */
  phoneCountry?: PhoneCountryPreset;
  /** Comma-separated allowed values when type === 'allowed-values' */
  allowedValues?: string[];
  /** Case sensitivity for allowed-values and unique checks */
  caseSensitive?: boolean;
}

export interface CellValidationError {
  rowIndex: number; // 0-based index into data rows
  rowNumber: number; // 1-based human row number (excluding header)
  columnIndex: number;
  columnName: string;
  value: string;
  reasons: string[];
}

export interface RowValidationResult {
  rowIndex: number;
  rowNumber: number;
  valid: boolean;
  cellErrors: Record<number, CellValidationError>;
}

export interface DatasetValidationSummary {
  totalRowsChecked: number;
  validRowCount: number;
  invalidRowCount: number;
  totalErrors: number;
  rowResults: RowValidationResult[];
  allErrors: CellValidationError[];
  invalidRowIndices: number[];
}

export const VALIDATION_RULE_LABELS: Record<ValidationRuleType, string> = {
  required: 'Required (non-empty)',
  email: 'Valid email format',
  phone: 'Valid phone format',
  numeric: 'Numeric value',
  integer: 'Integer value',
  date: 'Valid date (YYYY-MM-DD / DD/MM/YYYY / MM/DD/YYYY)',
  'min-value': 'Minimum numeric value',
  'max-value': 'Maximum numeric value',
  'min-length': 'Minimum text length',
  'max-length': 'Maximum text length',
  unique: 'Unique values (no duplicates)',
  'allowed-values': 'Allowed values list',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NUMERIC_REGEX = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
const INTEGER_REGEX = /^[+-]?\d+$/;

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidDateValue(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;

  // ISO YYYY-MM-DD or YYYY/MM/DD (optionally followed by ISO time)
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(
    trimmed,
  );
  if (isoMatch) {
    return isValidCalendarDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // DD/MM/YYYY or MM/DD/YYYY or DD-MM-YYYY
  const slashMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    const y = Number(slashMatch[3]);
    // Accept if valid as DD/MM/YYYY or MM/DD/YYYY
    return isValidCalendarDate(y, b, a) || isValidCalendarDate(y, a, b);
  }

  return false;
}

export function isValidPhoneValue(raw: string, country: PhoneCountryPreset = 'international'): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  // Reject unexpected alphabetic characters
  if (/[a-zA-Z]/.test(trimmed)) return false;

  const digits = trimmed.replace(/\D/g, '');
  switch (country) {
    case 'IN': {
      // 10 digits starting with 6-9, or 91 + 10 digits, or 0 + 10 digits
      if (/^[6-9]\d{9}$/.test(digits)) return true;
      if (/^91[6-9]\d{9}$/.test(digits)) return true;
      if (/^0[6-9]\d{9}$/.test(digits)) return true;
      return false;
    }
    case 'US': {
      // 10 digits or 1 + 10 digits (NANP)
      if (/^[2-9]\d{9}$/.test(digits)) return true;
      if (/^1[2-9]\d{9}$/.test(digits)) return true;
      return false;
    }
    case 'UK': {
      // 10-11 digits starting with 0 or 44
      if (/^0\d{9,10}$/.test(digits)) return true;
      if (/^44\d{9,10}$/.test(digits)) return true;
      return false;
    }
    case 'international':
    default: {
      // Practical E.164 / general phone check: 7 to 15 digits, optional leading +
      if (!/^[+]?[\d\s().-]+$/.test(trimmed)) return false;
      return digits.length >= 7 && digits.length <= 15;
    }
  }
}

/**
 * Validates every row against configured column rules without ever mutating
 * the original dataset.
 */
export function validateDataset(
  headers: string[],
  rows: string[][],
  rules: ColumnValidationRule[],
): DatasetValidationSummary {
  const activeRules = rules.filter(
    (rule) => rule.columnIndex >= 0 && rule.columnIndex < headers.length,
  );

  // Precompute duplicate maps for 'unique' rules
  const uniqueValueRows = new Map<string, Map<string, number[]>>();
  for (const rule of activeRules) {
    if (rule.type !== 'unique') continue;
    const valueMap = new Map<string, number[]>();
    for (let r = 0; r < rows.length; r += 1) {
      const raw = (rows[r]?.[rule.columnIndex] ?? '').trim();
      if (!raw) continue;
      const key = rule.caseSensitive ? raw : raw.toLowerCase();
      const list = valueMap.get(key) ?? [];
      list.push(r + 1);
      valueMap.set(key, list);
    }
    uniqueValueRows.set(rule.id, valueMap);
  }

  const rowResults: RowValidationResult[] = [];
  const allErrors: CellValidationError[] = [];
  const invalidRowIndices: number[] = [];
  let validRowCount = 0;
  let invalidRowCount = 0;

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex] ?? [];
    const rowNumber = rowIndex + 1;
    const cellErrors: Record<number, CellValidationError> = {};

    const addReason = (colIndex: number, value: string, reason: string) => {
      if (!cellErrors[colIndex]) {
        cellErrors[colIndex] = {
          rowIndex,
          rowNumber,
          columnIndex: colIndex,
          columnName: headers[colIndex] ?? `column_${colIndex + 1}`,
          value,
          reasons: [],
        };
      }
      cellErrors[colIndex].reasons.push(reason);
    };

    for (const rule of activeRules) {
      const colIdx = rule.columnIndex;
      const rawValue = row[colIdx] ?? '';
      const trimmed = rawValue.trim();

      if (rule.type === 'required') {
        if (trimmed.length === 0) {
          addReason(colIdx, rawValue, 'Required value is missing.');
        }
        continue;
      }

      // Non-required rules skip completely empty cells (combine with Required to forbid blanks)
      if (trimmed.length === 0) {
        continue;
      }

      switch (rule.type) {
        case 'email':
          if (!EMAIL_REGEX.test(trimmed)) {
            addReason(colIdx, rawValue, 'Invalid email format.');
          }
          break;

        case 'phone':
          if (!isValidPhoneValue(trimmed, rule.phoneCountry ?? 'international')) {
            addReason(
              colIdx,
              rawValue,
              `Invalid phone format (${rule.phoneCountry ?? 'international'}).`,
            );
          }
          break;

        case 'numeric':
          if (!NUMERIC_REGEX.test(trimmed) || !Number.isFinite(Number(trimmed))) {
            addReason(colIdx, rawValue, 'Must be a numeric value.');
          }
          break;

        case 'integer':
          if (!INTEGER_REGEX.test(trimmed)) {
            addReason(colIdx, rawValue, 'Must be a whole integer.');
          }
          break;

        case 'date':
          if (!isValidDateValue(trimmed)) {
            addReason(colIdx, rawValue, 'Invalid calendar date.');
          }
          break;

        case 'min-value': {
          const min = rule.threshold;
          if (typeof min === 'number' && Number.isFinite(min)) {
            if (!NUMERIC_REGEX.test(trimmed) || !Number.isFinite(Number(trimmed))) {
              addReason(colIdx, rawValue, `Must be numeric (minimum ${min}).`);
            } else if (Number(trimmed) < min) {
              addReason(colIdx, rawValue, `Value ${trimmed} is below minimum ${min}.`);
            }
          }
          break;
        }

        case 'max-value': {
          const max = rule.threshold;
          if (typeof max === 'number' && Number.isFinite(max)) {
            if (!NUMERIC_REGEX.test(trimmed) || !Number.isFinite(Number(trimmed))) {
              addReason(colIdx, rawValue, `Must be numeric (maximum ${max}).`);
            } else if (Number(trimmed) > max) {
              addReason(colIdx, rawValue, `Value ${trimmed} exceeds maximum ${max}.`);
            }
          }
          break;
        }

        case 'min-length': {
          const minLen = rule.threshold;
          if (typeof minLen === 'number' && Number.isFinite(minLen) && rawValue.length < minLen) {
            addReason(
              colIdx,
              rawValue,
              `Length ${rawValue.length} is shorter than minimum ${minLen}.`,
            );
          }
          break;
        }

        case 'max-length': {
          const maxLen = rule.threshold;
          if (typeof maxLen === 'number' && Number.isFinite(maxLen) && rawValue.length > maxLen) {
            addReason(
              colIdx,
              rawValue,
              `Length ${rawValue.length} exceeds maximum ${maxLen}.`,
            );
          }
          break;
        }

        case 'unique': {
          const valueMap = uniqueValueRows.get(rule.id);
          const key = rule.caseSensitive ? trimmed : trimmed.toLowerCase();
          const occurrences = valueMap?.get(key) ?? [];
          if (occurrences.length > 1) {
            const others = occurrences.filter((n) => n !== rowNumber).slice(0, 5);
            addReason(
              colIdx,
              rawValue,
              `Duplicate value (also in row ${others.join(', ')}${occurrences.length > 6 ? '…' : ''}).`,
            );
          }
          break;
        }

        case 'allowed-values': {
          const list = (rule.allowedValues ?? []).map((v) => v.trim()).filter(Boolean);
          if (list.length > 0) {
            const matched = rule.caseSensitive
              ? list.includes(trimmed)
              : list.some((allowed) => allowed.toLowerCase() === trimmed.toLowerCase());
            if (!matched) {
              addReason(
                colIdx,
                rawValue,
                `Value "${trimmed}" is not in allowed list (${list.join(', ')}).`,
              );
            }
          }
          break;
        }
      }
    }

    const rowErrors = Object.values(cellErrors);
    const isValid = rowErrors.length === 0;
    if (isValid) {
      validRowCount += 1;
    } else {
      invalidRowCount += 1;
      invalidRowIndices.push(rowIndex);
      allErrors.push(...rowErrors);
    }

    rowResults.push({
      rowIndex,
      rowNumber,
      valid: isValid,
      cellErrors,
    });
  }

  return {
    totalRowsChecked: rows.length,
    validRowCount,
    invalidRowCount,
    totalErrors: allErrors.reduce((sum, item) => sum + item.reasons.length, 0),
    rowResults,
    allErrors,
    invalidRowIndices,
  };
}

export function buildInvalidRowsCsv(
  headers: string[],
  rows: string[][],
  summary: DatasetValidationSummary,
  options: {
    delimiter?: ResolvedCsvDelimiter;
    protectFormulaInjection?: boolean;
    includeUtf8Bom?: boolean;
  } = {},
): string {
  const outHeaders = [...headers, 'validation_errors'];
  const outRows = summary.invalidRowIndices.map((idx) => {
    const rowResult = summary.rowResults[idx];
    const reasons = Object.values(rowResult.cellErrors)
      .map((err) => `${err.columnName}: ${err.reasons.join(' ')}`)
      .join(' | ');
    return [...(rows[idx] ?? []), reasons];
  });

  return serializeCsv(outHeaders, outRows, {
    delimiter: options.delimiter ?? ',',
    protectFormulaInjection: options.protectFormulaInjection ?? true,
    includeUtf8Bom: options.includeUtf8Bom ?? true,
  });
}

export function buildValidationReportCsv(
  summary: DatasetValidationSummary,
  options: {
    protectFormulaInjection?: boolean;
    includeUtf8Bom?: boolean;
  } = {},
): string {
  const reportHeaders = ['row_number', 'column_name', 'cell_value', 'error_reasons'];
  const reportRows = summary.allErrors.map((err) => [
    String(err.rowNumber),
    err.columnName,
    err.value,
    err.reasons.join(' | '),
  ]);

  return serializeCsv(reportHeaders, reportRows, {
    delimiter: ',',
    protectFormulaInjection: options.protectFormulaInjection ?? true,
    includeUtf8Bom: options.includeUtf8Bom ?? true,
  });
}

export function buildValidationReportJson(
  summary: DatasetValidationSummary,
  rules: ColumnValidationRule[],
  headers: string[],
): string {
  return JSON.stringify(
    {
      summary: {
        totalRowsChecked: summary.totalRowsChecked,
        validRowCount: summary.validRowCount,
        invalidRowCount: summary.invalidRowCount,
        totalErrors: summary.totalErrors,
      },
      rulesApplied: rules.map((r) => ({
        column: headers[r.columnIndex] ?? `column_${r.columnIndex + 1}`,
        type: r.type,
        threshold: r.threshold,
        phoneCountry: r.phoneCountry,
        allowedValues: r.allowedValues,
      })),
      errors: summary.allErrors.map((err) => ({
        rowNumber: err.rowNumber,
        column: err.columnName,
        value: err.value,
        reasons: err.reasons,
      })),
    },
    null,
    2,
  );
}
