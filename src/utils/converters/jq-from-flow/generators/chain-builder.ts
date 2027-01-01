/**
 * @fileoverview Chain expression builder.
 *
 * Walks a chain from its entry node along bottom-handle edges, collecting one
 * part per node; the main chain, every branch, parameter and function-body chain
 * is walked here.
 */

import { JQHandleIdPrefix, JQNodeType } from '../../../../enums';
import { type JQEdge, type JQNode } from '../../../../types';
import { type ConversionContext } from '../types';
import { classifyEdge } from '../utils/edge-classifier';
import { commentParts, type ExpressionPart, joinExpressionParts } from '../utils/expression-parts';
import { findOutermostOperator, findPipeChainEnd } from '../utils/operator-resolver';
import { edgeTargetNode, enterChainNode, validateVariableName } from '../utils/validators';
import { shouldCreateVariable } from '../utils/variable-checker';

/** Signature of the recursive node generator the generators receive as an argument. */
export type NodeExpressionFn = (
  node: JQNode,
  context: ConversionContext,
  indent?: number,
) => string;

/**
 * A `<expr> as $name` part whose body has not been emitted yet.
 *
 * jq reads `as` as a binding over the expression that follows it, so the part is
 * not a complete expression on its own.
 */
interface OpenBinding {
  /** The part carrying the binding, mutated when the binding is closed. */
  part: ExpressionPart;
  /** The bound variable's name, without the `$`. */
  varName: string;
}

/**
 * Appends the part a chain node contributes and reports whether that part left a
 * variable binding open.
 *
 * A named node contributes `<expr> as $name`, which binds `$name` over whatever
 * the chain pipes into next — so the part only stands on its own once something
 * reads the binding. `pipeAfterDeclare` says the node wants the chain to carry on
 * from `$name`; otherwise the chain carries on from the node's input and the
 * binding stays open, for {@link closeOpenBinding} to settle at the end of the walk.
 *
 * @param parts - The parts collected so far, appended to in place
 * @param node - The chain node contributing the part
 * @param nodeExpr - The node's own generated expression
 * @param createsVariable - Whether the node binds its expression to its name
 * @returns The binding the part left open, or null when the part is complete
 * @throws {Error} If the node's name is not a valid jq variable name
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

/**
 * Closes a binding the chain ended on by piping the bound variable out of it.
 *
 * `<expr> as $name` with nothing after it is a jq syntax error, and the value the
 * chain is expected to yield in that position is the one the binding names.
 *
 * @param openBinding - The binding {@link pushChainPart} left open, if any
 */
function closeOpenBinding(openBinding: OpenBinding | null): void {
  if (!openBinding) return;
  openBinding.part.text += ` | $${openBinding.varName}`;
}

/**
 * Resolves the node a chain walk's bottom-handle edge leads to.
 *
 * A node with no bottom-handle edge is the end of its chain — the walk stops there
 * because the flow draws nothing after it. A node the walk already passed through
 * is a chain that loops, which has no end at all.
 *
 * @param nextEdge - The bottom-handle edge leaving the node, or undefined at the chain's end
 * @param context - Conversion context
 * @param visited - The node ids this walk has passed through, added to in place
 * @returns The next node in the chain, or null when the chain ends
 * @throws {Error} If the edge leads back to a node this walk already passed through
 */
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
 * Walks a chain from its entry node, following bottom-handle edges to the end of
 * the sub-flow, and returns the parts its nodes contribute, in chain order.
 *
 * For each node in the chain:
 * - A Comment node contributes one comment part per non-blank line of its text
 *   and never calls nodeExpressionFn.
 * - A node with operator-handle edges contributes the outermost operator's
 *   expression instead of its own, and the next bottom-handle hop is taken from
 *   `findPipeChainEnd` instead of from the node directly — that walks past the
 *   pipe-chain nodes feeding the operands, and returns the node itself when the
 *   node is named or when its bottom edge comes after its operator edges.
 * - A node for which `createsVariable` answers true contributes
 *   `<expr> as $name`, with `| $name` appended when `pipeAfterDeclare` is set or
 *   when the chain ends on the binding.
 * - Every other node contributes exactly what nodeExpressionFn returns for it.
 *
 * @param entryNode - The node the chain starts at
 * @param context - Conversion context
 * @param nodeExpressionFn - Function to generate expressions for the chain's nodes
 * @param indent - The indentation level the nodes' expressions are generated at
 * @param createsVariable - Whether a chain node binds its expression to its name
 * @returns The chain's parts, a binding the chain ended on closed
 * @throws {Error} If the chain loops back on a node it already passed through
 * @throws {Error} If a node that creates a variable has no valid jq variable name
 */
export function walkChain(
  entryNode: JQNode,
  context: ConversionContext,
  nodeExpressionFn: NodeExpressionFn,
  indent: number,
  createsVariable: (node: JQNode, context: ConversionContext) => boolean,
): ExpressionPart[] {
  const parts: ExpressionPart[] = [];
  const visited = new Set<string>([entryNode.id]);
  let openBinding: OpenBinding | null = null;
  let currentNode: JQNode | null = entryNode;

  while (currentNode) {
    // Comment nodes emit `# text` lines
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

    // Detect operator chain — find outermost operator by traversing shared operand edges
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
      // Skip past pipe chain nodes consumed by operator operands
      pipeChainEndNode = findPipeChainEnd(currentNode, context);
    } else {
      nodeExpr = nodeExpressionFn(currentNode, context, indent);
    }

    openBinding = pushChainPart(
      parts,
      currentNode,
      nodeExpr,
      createsVariable(currentNode, context),
    );

    // Follow bottom handle from pipe chain end to next node
    const endOutgoing: JQEdge[] = context.edgesBySource.get(pipeChainEndNode.id) ?? [];
    const nextEdge: JQEdge | undefined = endOutgoing.find((e) => classifyEdge(e).isBottomHandle);
    currentNode = nextChainNode(nextEdge, context, visited);
  }

  closeOpenBinding(openBinding);

  return parts;
}

/**
 * Builds a piped expression chain starting from a branch entry node, under the
 * standard name-based variable rules.
 *
 * Parts are joined inline: expressions separated by ` | `, comment parts rendered
 * as `# text` without a pipe. A `# text` part runs to the end of its line, so the
 * part following one continues on the next line, and a chain ending on a comment
 * is terminated with a newline so the branch's surrounding syntax survives.
 *
 * @throws {Error} If the chain consists of Comment nodes only — a branch needs an
 *   expression, and comments alone cannot supply one
 * @throws {Error} If the chain loops back on a node it already passed through
 */
export function buildBranchChainExpression(
  entryNode: JQNode,
  context: ConversionContext,
  nodeExpressionFn: NodeExpressionFn,
  indent: number,
): string {
  const parts = walkChain(entryNode, context, nodeExpressionFn, indent, shouldCreateVariable);
  return joinExpressionParts(parts, entryNode.id, true);
}
