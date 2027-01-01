import { Position } from '@xyflow/react';

import { JQHandleIdPrefix } from '../enums';
import type { CollapsedHandleConfig } from './CollapsedHandles';

interface OperandConnectionState {
  isChildNode: boolean;
  hasOperatorConnection: boolean;
  hasTopConnection: boolean;
}

/** The operator dots a collapsed card exposes when its node can be an operand:
 *  the right one always, the left one only while nothing flows in from the top. */
export const operandCollapsedHandles = (
  nodeId: string,
  { isChildNode, hasOperatorConnection, hasTopConnection }: OperandConnectionState,
): CollapsedHandleConfig[] => {
  if (isChildNode && !hasOperatorConnection) return [];
  const right: CollapsedHandleConfig = {
    id: `${JQHandleIdPrefix.OperatorRight}:${nodeId}`,
    position: Position.Right,
    type: 'source',
    handleType: 'source',
  };
  if (hasTopConnection) return [right];
  return [
    {
      id: `${JQHandleIdPrefix.OperatorLeft}:${nodeId}`,
      position: Position.Left,
      type: 'source',
      handleType: 'source',
    },
    right,
  ];
};
