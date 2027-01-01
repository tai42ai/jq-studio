/**
 * @fileoverview Chain expression builder.
 */

import { JQHandleIdPrefix, JQNodeType } from '../../../../enums';
import { type JQEdge, type JQNode } from '../../../../types';
import { type ConversionContext } from '../types';
import { classifyEdge } from '../utils/edge-classifier';
import { commentParts, type ExpressionPart, joinExpressionParts } from '../utils/expression-parts';
import { findOutermostOperator, findPipeChainEnd } from '../utils/operator-resolver';
import { edgeTargetNode, enterChainNode, validateVariableName } from '../utils/validators';
import { shouldCreateVariable } from '../utils/variable-checker';

export type NodeExpressionFn = (
  node: JQNode,
  context: ConversionContext,
  indent?: number,
) => string;

/** A `<expr> as $name` part with nothing after it, which jq rejects. */
interface OpenBinding {
  part: ExpressionPart;
  /** Without the `$`. */
  varName: string;
}

/**
 * What follows `<expr> as $name` runs on the input of `<expr>`, not on its value;
 * `pipeAfterDeclare` pipes the value on.
 *
 * @returns The binding left open, or null when the part is complete
 */
function pushChainPart(
  parts: ExpressionPart[],
  node: JQNode,
  nodeExpr: string,
  createsVariable: boolean,
): OpenBinding | null {
  if (!createsVariable) {
    parts.push({ type: 'expression', text: nodeExpr });
    return null;
  }

  const varName = node.data.name ?? '';
  validateVariableName(varName);

  if (node.data.pipeAfterDeclare) {
    parts.push({ type: 'expression', text: `${nodeExpr} as $${varName} | $${varName}` });
    return null;
  }

  const part: ExpressionPart = { type: 'expression', text: `${nodeExpr} as $${varName}` };
  parts.push(part);
  return { part, varName };
}

/** The value of a chain that ends on a binding is the bound one. */
function closeOpenBinding(openBinding: OpenBinding | null): void {
  if (!openBinding) return;
  openBinding.part.text += ` | $${openBinding.varName}`;
}

function nextChainNode(
  nextEdge: JQEdge | undefined,
  context: ConversionContext,
  visited: Set<string>,
): JQNode | null {
  if (!nextEdge) return null;

  const nextNode = edgeTargetNode(context, nextEdge);
  enterChainNode(visited, nextNode, nextEdge);
  return nextNode;
}

/**
 * @throws {Error} If the chain loops back on a node it already passed through
 * @throws {Error} If a node that creates a variable has no valid jq variable name
 */
export function walkChain(
  entryNode: JQNode,
  context: ConversionContext,
  nodeExpressionFn: NodeExpressionFn,
  indent: number,
): ExpressionPart[] {
  const parts: ExpressionPart[] = [];
  const visited = new Set<string>([entryNode.id]);
  let openBinding: OpenBinding | null = null;
  let currentNode: JQNode | null = entryNode;

  while (currentNode) {
    if (currentNode.data.type === JQNodeType.Comment) {
      parts.push(...commentParts(currentNode.data.text));
      const commentOutgoing: JQEdge[] = context.edgesBySource.get(currentNode.id) ?? [];
      const commentNextEdge: JQEdge | undefined = commentOutgoing.find(
        (e) => classifyEdge(e).isBottomHandle,
      );
      currentNode = nextChainNode(commentNextEdge, context, visited);
      continue;
    }

    const outgoingEdges = context.edgesBySource.get(currentNode.id) ?? [];

    const hasOperatorEdge = outgoingEdges.some(
      (e) =>
        (e.sourceHandle ?? '').startsWith(JQHandleIdPrefix.OperatorLeft) ||
        (e.sourceHandle ?? '').startsWith(JQHandleIdPrefix.OperatorRight),
    );

    let nodeExpr: string;
    let pipeChainEndNode: JQNode = currentNode;
    if (hasOperatorEdge) {
      const operatorNode = findOutermostOperator(currentNode.id, context);
      nodeExpr = nodeExpressionFn(operatorNode, context, indent);
      // The nodes piped into the operands are already in the operator's expression
      pipeChainEndNode = findPipeChainEnd(currentNode, context);
    } else {
      nodeExpr = nodeExpressionFn(currentNode, context, indent);
    }

    openBinding = pushChainPart(
      parts,
      currentNode,
      nodeExpr,
      shouldCreateVariable(currentNode, context),
    );

    const endOutgoing: JQEdge[] = context.edgesBySource.get(pipeChainEndNode.id) ?? [];
    const nextEdge: JQEdge | undefined = endOutgoing.find((e) => classifyEdge(e).isBottomHandle);
    currentNode = nextChainNode(nextEdge, context, visited);
  }

  closeOpenBinding(openBinding);

  return parts;
}

/**
 * @throws {Error} If the chain consists of Comment nodes only
 * @throws {Error} If the chain loops back on a node it already passed through
 */
export function buildBranchChainExpression(
  entryNode: JQNode,
  context: ConversionContext,
  nodeExpressionFn: NodeExpressionFn,
  indent: number,
): string {
  const parts = walkChain(entryNode, context, nodeExpressionFn, indent);
  return joinExpressionParts(parts, entryNode.id, true);
}
