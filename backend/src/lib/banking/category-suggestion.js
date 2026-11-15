// Fixed keyword ruleset: first rule with a whole-word keyword hit wins.
const RULES = [
  { code: '5500', keywords: ['SERVICE CHARGE', 'BANK CHARGE', 'SMS CHARGE', 'COMMISSION', 'FEE'] },
  { code: '5200', keywords: ['SALARY', 'SALARIES', 'PAYROLL'] },
  { code: '5300', keywords: ['RENT'] },
  { code: '5400', keywords: ['ELECTRICITY', 'NEA', 'WATER', 'KUKL', 'INTERNET', 'NTC', 'NCELL'] },
];

function ruleCodeFor(description) {
  const text = description.toUpperCase().replace(/\s+/g, ' ');
  const hit = (kw) => new RegExp(String.raw`(?<![\p{L}\p{N}])${kw}(?![\p{L}\p{N}])`, 'u').test(text);
  return RULES.find((r) => r.keywords.some(hit))?.code ?? null;
}

// accountsByCode: Map of code -> { id, code, name } for the org's active EXPENSE accounts.
export function suggestAccount(line, accountsByCode) {
  if (line.status !== 'UNMATCHED' || !line.debit.gt(0)) return null;
  const code = ruleCodeFor(line.description);
  return (code && accountsByCode.get(code)) || null;
}
