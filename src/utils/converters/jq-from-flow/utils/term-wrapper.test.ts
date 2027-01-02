// @vitest-environment node
/**
 * @fileoverview Tests for the rule that parenthesises an expression as one term,
 * and for the first-line read it stands on.
 */

import { describe, expect, it } from 'vitest';

import { JQHandleIdPrefix, ValueType } from '../../../../enums';
import {
  createChainEdge,
  createCommentNode,
  createEdge,
  createFlowEdge,
  createFunctionCallNode,
  createPathNode,
  createPathSegment,
  createStartNode,
  createStringNode,
  createValueNode,
  execJq,
} from '../../test-helpers';
import { convertFlowToJQ } from '../index';
import { asTerm, firstExpressionLine } from './term-wrapper';

/** `.a` as an unnamed Value node, so it contributes no `as $var` binding. */
const fieldA = (id: string) =>
  createPathNode(
    id,
    [createPathSegment(`${id}_s1`, 'root', ''), createPathSegment(`${id}_s2`, 'field', 'a')],
    { name: '' },
  );

/** An object with a single field `k`, unnamed so it binds no variable. */
const objK = (id: string) =>
  createValueNode(id, ValueType.Object, undefined, {
    name: '',
    fields: [{ id: 'f0', name: 'k' }],
  });

describe('firstExpressionLine', () => {
  it('should return the first line that is not a comment', () => {
    expect(firstExpressionLine('# note\n  if true then\n  1\nend')).toBe('if true then');
  });

  it('should reject an expression whose every line is a comment or blank', () => {
    expect(() => firstExpressionLine('# note\n\n# more\n')).toThrow(
      'Expression has no line that is not a comment',
    );
  });
});

describe('The wrapping rule reading past comments and string literals', () => {
  it('should parenthesise a field chain whose comment holds an unbalanced bracket and quote', async () => {
    // A Comment node's text is the flow author's, so it may hold anything. Counted as
    // code, the `(` opens a bracket and the `"` opens a string that never closes, and
    // the `| length` that follows lands inside both — the field value would go in
    // unparenthesised.
    const nodes = [
      createStartNode(),
      objK('obj'),
      createCommentNode('c1', 'note ( unbalanced " quote'),
      fieldA('v'),
      createFunctionCallNode('len', 'length', { name: '' }),
    ];
    const edges = [
      createFlowEdge('e1', 'start', 'obj'),
      createEdge('e2', 'obj', 'c1', `${JQHandleIdPrefix.Field}:f0`, JQHandleIdPrefix.Top),
      createChainEdge('e3', 'c1', 'v'),
      createChainEdge('e4', 'v', 'len'),
    ];

    const result = convertFlowToJQ(nodes, edges);

    expect(result).toBe('{\n  "k": (# note ( unbalanced " quote\n.a | length)\n}');
    await expect(execJq(result, { a: 'hello' })).resolves.toEqual({ k: 5 });
  });

  it('should parenthesise a field chain whose string literal holds an unbalanced bracket', async () => {
    // The `(` here is a character of the string's value, not a bracket. Counted as
    // code it opens a nesting the `| length` never leaves, so the pipe reads as one
    // jq already delimits and the field value would go in unparenthesised.
    const nodes = [
      createStartNode(),
      objK('obj'),
      createStringNode('s', '(', { name: '' }),
      createFunctionCallNode('len', 'length', { name: '' }),
    ];
    const edges = [
      createFlowEdge('e1', 'start', 'obj'),
      createEdge('e2', 'obj', 's', `${JQHandleIdPrefix.Field}:f0`, JQHandleIdPrefix.Top),
      createChainEdge('e3', 's', 'len'),
    ];

    const result = convertFlowToJQ(nodes, edges);

    expect(result).toBe('{"k": ("(" | length)}');
    await expect(execJq(result, {})).resolves.toEqual({ k: 1 });
  });
});

describe('The wrapping rule reading a bracket count it cannot trust', () => {
  it('should parenthesise an expression whose closing bracket opens no nesting', () => {
    // The stray `)` leaves the count below the level the expression started at, so
    // the `|` after it reads as one a bracket already encloses and the expression
    // would go into its position unparenthesised.
    expect(asTerm('.a) | length')).toBe('(.a) | length)');
  });
});
