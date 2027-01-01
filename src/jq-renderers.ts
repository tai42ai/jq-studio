/**
 * The React Flow renderers of the jq graph: which component draws each node kind
 * and the wire between two nodes, the same on every surface that shows a graph.
 */
import type { DefaultEdgeOptions, EdgeTypes, NodeTypes } from '@xyflow/react';

import { JQ_GRADIENT_EDGE_TYPE, JQNodeType } from './enums';
import { JqGradientEdge } from './jq-gradient-edge';
import { CommentNode } from './nodes/CommentNode';
import { ConditionNode } from './nodes/ConditionNode';
import { FunctionCallNode } from './nodes/FunctionCallNode';
import { FunctionDeclNode } from './nodes/FunctionDeclNode';
import { OperatorNode } from './nodes/OperatorNode';
import { StartNode } from './nodes/StartNode';
import { TryCatchNode } from './nodes/TryCatchNode';
import { ValueNode } from './nodes/ValueNode';

export const jqNodeTypes: NodeTypes = {
  [JQNodeType.Start]: StartNode,
  [JQNodeType.FunctionDecl]: FunctionDeclNode,
  [JQNodeType.FunctionCall]: FunctionCallNode,
  [JQNodeType.Value]: ValueNode,
  [JQNodeType.Operator]: OperatorNode,
  [JQNodeType.Condition]: ConditionNode,
  [JQNodeType.TryCatch]: TryCatchNode,
  [JQNodeType.Comment]: CommentNode,
};

export const jqEdgeTypes: EdgeTypes = {
  [JQ_GRADIENT_EDGE_TYPE]: JqGradientEdge,
};

export const jqDefaultEdgeOptions: DefaultEdgeOptions = { type: JQ_GRADIENT_EDGE_TYPE };
