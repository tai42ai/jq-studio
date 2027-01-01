/**
 * @fileoverview Parenthesises a jq expression that jq would not read as one term.
 */

import { scanTopLevel } from '../../jq-lex';

/**
 * Reports whether an expression carries a `|` outside every bracket, string
 * literal and comment, or a closing bracket the count never opened.
 *
 * Brackets are counted so the pipes a nested `f(.a | length)`, `[…]` or `{…}`
 * already encloses do not count. A `"…"` literal is skipped: every generated
 * literal comes from `escapeJqString`, which escapes backslashes first, so
 * no `\(…)` interpolation can reopen jq code inside one. A `#` comment is
 * skipped to the end of its line, because a Comment node's text is written by
 * the flow's author and may hold anything — brackets, quotes and pipes included.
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
 * Parenthesises an expression that jq would not read as a single *term*.
 *
 * This is the converter's one wrapping rule. A term is jq's atomic unit — a
 * literal, a path, a `f(…)` call, a bracketed `(…)` / `[…]` / `{…}` — and every
 * position this converter embeds an expression into that is sensitive to binding
 * accepts a term unchanged:
 *
 * - both operands of a binary operator, and the operand of the postfix `?`:
 *   `|` binds looser than every operator, so `(.items | length) == .n` emitted
 *   bare reads as `.items | (length == .n)`, and `?` attaches to the term on its
 *   left, so a bare `.a | length?` suppresses errors from `length` alone
 * - an array item: `|` binds looser than `,`, so a bare piped item swallows the
 *   items after it
 * - an object field value: jq reads a field value as a term or a pipe of terms,
 *   so `if`, `try`, `as` and bare operators are syntax errors there
 * - a try and a catch branch: `try` and `catch` bind tighter than `|`, so a bare
 *   piped branch leaves its tail outside the construct it belongs to
 *
 * Two shapes are not terms. One carries a pipe outside every bracket, string and
 * comment — which is also how a chain's `<expr> as $name` binding shows up, since
 * the walkers always close a binding by piping the bound name out of it. The
 * other opens on `if` or `try`, whose own text ends at `end` or at the branch,
 * not at a bracket. A chain that ends on a comment needs no parentheses: the
 * inline join already terminates it with a newline, so whatever the position
 * appends starts on a line of its own.
 *
 * The positions jq delimits already are left alone — the program's top level, a
 * call's arguments (`f(…; …)`), a `def` body, an `if` / `then` / `else` branch,
 * and the left side of the pipe a call's root input builds. Each of those reads a
 * whole expression, ended by the syntax around it, so parentheses there would say
 * nothing the grammar does not already say.
 */
export function asTerm(expr: string): string {
  const head = firstExpressionLine(expr);
  if (hasTopLevelPipe(expr) || head.startsWith('if ') || head.startsWith('try ')) {
    return `(${expr})`;
  }
  return expr;
}

/**
 * Returns the first line of a chain expression that is not a `# text` comment
 * line, trimmed — the line a keyword test such as `if` / `try` has to read.
 *
 * A chain that opens with a Comment node puts its comment lines ahead of the
 * expression, so the keyword is not at the start of the string.
 *
 * Every expression reaching here holds one: the chain join builds each chain and
 * rejects one made of comments only, and a node's own generated expression never
 * consists of comments. An expression without such a line is a walker that
 * stopped enforcing that, and answering with an empty line would hand the keyword
 * test a head no expression has.
 *
 * @throws {Error} If every line is blank or a comment
 */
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
