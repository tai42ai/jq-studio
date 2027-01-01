/**
 * @fileoverview The pipe chain an operator reads as one operand.
 */

import { JQHandleIdPrefix } from '../../../../enums';
import { type JQEdge, type JQNode } from '../../../../types';
import { type ConversionContext } from '../types';
import { classifyEdge } from './edge-classifier';
import { edgeTargetNode, enterChainNode } from './validators';

/** Reports whether an edge leaves a node through an operator operand handle. */
export function isOperatorOperandEdge(edge: JQEdge): boolean {
  const handle = edge.sourceHandle ?? '';
  return (
    handle.startsWith(JQHandleIdPrefix.OperatorLeft) ||
    handle.startsWith(JQHandleIdPrefix.OperatorRight)
  );
}

/**
 * Walks an operand's bottom-handle pipe chain, yielding the entry node and then
 * each node piped after it. Stops before a node that has operator edges of its
 * own, which belongs to a different operator chain.
 *
 * @param entry - The node the operator's operand edge leaves from
 * @param context - Conversion context with edge maps
 * @throws {Error} If the chain loops back on a node it already passed through
 */
export function* operandPipeChain(entry: JQNode, context: ConversionContext): Generator<JQNode> {
  yield entry;

  // Named nodes create `as $var` — their bottom edge is the main chain
  // continuation after the variable assignment, not part of the operand.
  if (entry.data.name) return;

  // Edge creation order check: if the entry node's bottom edge appears after
  // all operator edges, it was created by an outer Pipe AFTER the operator,
  // meaning it's the main chain continuation — not part of the operand.
  const entryOutgoing = context.edgesBySource.get(entry.id) ?? [];
  const entryBottomEdge = entryOutgoing.find((e) => classifyEdge(e).isBottomHandle);
  if (entryBottomEdge) {
    const opEdges = entryOutgoing.filter(isOperatorOperandEdge);
    if (opEdges.length > 0) {
      const bottomIdx = entryOutgoing.indexOf(entryBottomEdge);
      const lastOpIdx = Math.max(...opEdges.map((e) => entryOutgoing.indexOf(e)));
      if (bottomIdx > lastOpIdx) return;
    }
  }

  const visited = new Set<string>([entry.id]);
  let current = entry;

  for (;;) {
    const outgoing = context.edgesBySource.get(current.id) ?? [];
    const bottomEdge = outgoing.find((e) => classifyEdge(e).isBottomHandle);
    if (!bottomEdge) return;

    const nextNode = edgeTargetNode(context, bottomEdge);

    // Stop if next node has its own operator connections
    const nextOutgoing = context.edgesBySource.get(nextNode.id) ?? [];
    if (nextOutgoing.some(isOperatorOperandEdge)) return;

    enterChainNode(visited, nextNode, bottomEdge);
    yield nextNode;
    current = nextNode;
  }
}
