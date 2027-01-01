/**
 * @fileoverview Main expression chain builder for JQ from Flow converter.
 */

import { JQHandleIdPrefix } from '../../../enums';
import { type JQNode } from '../../../types';
import { walkChain } from './generators/chain-builder';
import { generateNodeExpression } from './generators/node-generator';
import { type ConversionContext } from './types';
import { joinExpressionParts } from './utils/expression-parts';
import { edgeTargetNode } from './utils/validators';
import { shouldCreateVariable } from './utils/variable-checker';

/**
 * Builds the main expression chain starting from the Start node's "flow" handle.
 *
 * The chain is walked under the standard name-based variable rules and joined
 * one part per line: expressions piped with `| `, Comment nodes as `# text`
 * lines. A binding the chain ends on is closed with `| $name` so the chain
 * yields the value it binds; a chain of nothing but Comment nodes has no
 * expression to emit and is rejected.
 *
 * @param startNode - The Start node
 * @param context - Conversion context
 * @returns The main jq expression string
 * @throws {Error} If the chain consists of comments only
 * @throws {Error} If the chain loops back on a node it already passed through
 */
export function buildMainExpression(startNode: JQNode, context: ConversionContext): string {
  // Find the flow entry point
  const startEdges = context.edgesBySource.get(startNode.id) ?? [];
  const flowEdge = startEdges.find((e) => e.sourceHandle === JQHandleIdPrefix.Flow);

  if (!flowEdge) {
    return '.';
  }

  const flowEntryNode = edgeTargetNode(context, flowEdge);
  const parts = walkChain(flowEntryNode, context, generateNodeExpression, 0, shouldCreateVariable);
  return joinExpressionParts(parts, flowEntryNode.id);
}
