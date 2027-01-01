/**
 * @fileoverview The parts a chain contributes to the jq output, and their join.
 */

/** The `text` of a comment is one line, without its `#`. */
export interface ExpressionPart {
  type: 'expression' | 'comment';
  text: string;
}

export function commentParts(text: string): ExpressionPart[] {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => ({ type: 'comment' as const, text: line.trim() }));
}

/**
 * A jq `#` comment runs to the end of its line: whatever stands on that line after
 * a comment part is commented out, the text around an inline join included.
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
      // A comment yields no value to pipe on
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
