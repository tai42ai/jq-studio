/**
 * @fileoverview Parenthesises a jq expression that jq would not read as one term.
 */

import { scanTopLevel } from '../../jq-lex';

/**
 * Holds only while no string literal in `expr` carries a `\(…)` interpolation: the
 * scan ends a literal at the first unescaped quote, one inside it included.
 */
function hasTopLevelPipe(expr: string): boolean {
  for (const { char, depth } of scanTopLevel(expr)) {
    // A stray closer corrupts the depth count; wrapping is the safe answer
    // (parentheses are inert in jq).
    if ((char === ')' || char === ']' || char === '}') && depth < 0) return true;
    if (char === '|' && depth === 0) return true;
  }

  return false;
}

/**
 * jq's `|` binds looser than `,`, every operator, `?`, `try` and `catch`, and an
 * object field value takes no bare `if`, `try` or `as`. An `as` binding always
 * carries a pipe.
 */
export function asTerm(expr: string): string {
  const head = firstExpressionLine(expr);
  if (hasTopLevelPipe(expr) || head.startsWith('if ') || head.startsWith('try ')) {
    return `(${expr})`;
  }
  return expr;
}

/** A chain that opens on a comment has its `#` lines ahead of its first keyword. */
export function firstExpressionLine(expr: string): string {
  for (const line of expr.split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    return trimmed;
  }
  throw new Error(
    `Expression has no line that is not a comment: ${JSON.stringify(expr)} — ` +
      'a chain of comments only is rejected where the chain is joined',
  );
}
