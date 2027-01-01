/**
 * @fileoverview The parts a chain contributes to the jq output, and their join.
 */

/**
 * A part of the expression output — either a jq expression or a comment line.
 */
export interface ExpressionPart {
  type: 'expression' | 'comment';
  text: string;
}

/**
 * Splits a Comment node's text into one comment part per non-blank line.
 *
 * Every chain walker renders a Comment node this way, so the `# text` lines a
 * multiline comment produces are identical in every context.
 */
export function commentParts(text: string): ExpressionPart[] {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => ({ type: 'comment' as const, text: line.trim() }));
}

/**
 * Joins expression parts with smart formatting:
 * - Expression parts get `| ` prefix (except the first expression)
 * - Comment parts get `# ` prefix (never `| ` prefix)
 * - Each part goes on its own line; an inline join keeps parts on one line
 *   except where a comment forces a line break
 *
 * A jq `#` comment runs to the end of its line, so whatever follows a comment
 * part starts on a new line even in an inline join — separating it with a space
 * would comment out the rest of the chain. An inline join that ends on a comment
 * is terminated with a newline for the same reason: an inline result is embedded
 * in surrounding syntax (`f(<join>)`, `f(<join>; …)`, `def f: <join>;`,
 * `(<join>)`), and an unterminated comment line swallows the delimiter that
 * follows it.
 *
 * Comments annotate an expression, they are not one: a chain whose nodes
 * contribute no expression part has nothing to emit into the position it
 * occupies, so it is rejected here rather than turned into uncompilable jq.
 *
 * @param parts - The expression parts to join
 * @param chainEntryNodeId - The id of the node the chain starts at, named in the
 *   comments-only error
 * @param inline - If true, join with ` | ` instead of newlines, apart from the
 *   line breaks comments force (for param, function-body, branch and operand chains)
 * @throws {Error} If no part is an expression
 */
export function joinExpressionParts(
  parts: ExpressionPart[],
  chainEntryNodeId: string,
  inline = false,
): string {
  if (!parts.some((part) => part.type === 'expression')) {
    throw new Error(
      `Chain starting at node ${chainEntryNodeId} cannot consist of comments only — ` +
        'connect a node that produces a value',
    );
  }

  let joined = '';
  let isFirst = true;
  let needsPipe = false;
  let previousWasComment = false;
  for (const part of parts) {
    if (isFirst) {
      isFirst = false;
    } else {
      joined += !inline || previousWasComment ? '\n' : ' ';
    }
    if (part.type === 'comment') {
      joined += `# ${part.text}`;
      // Comments don't produce values — don't set needsPipe
    } else {
      joined += needsPipe ? `| ${part.text}` : part.text;
      needsPipe = true;
    }
    previousWasComment = part.type === 'comment';
  }
  if (inline && previousWasComment) {
    joined += '\n';
  }
  return joined;
}
