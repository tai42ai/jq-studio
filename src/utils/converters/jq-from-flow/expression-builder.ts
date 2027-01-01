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

/**
 * Builds the main expression chain starting from the Start node's "flow" handle.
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
  const parts = walkChain(flowEntryNode, context, generateNodeExpression, 0);
  return joinExpressionParts(parts, flowEntryNode.id);
}
