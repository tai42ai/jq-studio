/**
 * @fileoverview Function call and declaration expression generators.
 */

import { JQHandleIdPrefix, JQNodeType } from '../../../../enums';
import { type JQEdge, type JQFunctionCallData, type JQNode } from '../../../../types';
import { getFunctionDefById } from '../../../function-resolver';
import { type ConversionContext } from '../types';
import { isMultiline } from '../utils/formatter';
import { edgeTargetNode, validateVariableName } from '../utils/validators';
import { buildBranchChainExpression, type NodeExpressionFn } from './chain-builder';

/**
 * Reads the argument position a parameter edge carries in its
 * `param---:<index>` source handle.
 *
 * The call's arguments are ordered by that index alone; a handle without a
 * whole number after the colon would leave the order to edge storage — jq
 * compiles `range(9; 5)` where the flow draws `range(5; 9)`.
 *
 * @param node - The FunctionCall node the edge leaves
 * @param edge - The parameter edge
 * @returns The zero-based argument position
 * @throws {Error} If the handle carries no whole-number index
 */
function parameterIndex(node: JQNode, edge: JQEdge): number {
  const handle = edge.sourceHandle ?? '';
  const index = handle.split(':')[1] ?? '';
  if (!/^\d+$/.test(index)) {
    throw new Error(
      `FunctionCall node ${node.id} parameter edge ${edge.id} leaves handle "${handle}", ` +
        'which carries no argument position — reconnect the parameter from a ' +
        `"${JQHandleIdPrefix.Param}:<index>" handle`,
    );
  }
  return parseInt(index, 10);
}

/**
 * Generates a jq expression for a FunctionCall node.
 *
 * @param node - The FunctionCall node
 * @param context - Conversion context
 * @param nodeExpressionFn - Function to generate expressions for child nodes
 * @param indent - Current indentation level (default 0)
 * @returns The jq expression string
 * @throws {Error} If the function is not selected
 * @throws {Error} If a parameter handle carries no argument position
 */
export function generateFunctionCallExpression(
  node: JQNode,
  context: ConversionContext,
  nodeExpressionFn: NodeExpressionFn,
  indent = 0,
): string {
  const data = node.data as JQFunctionCallData;

  if (!data.selectedFunction) {
    throw new Error(`FunctionCall node ${node.id} has no selected function`);
  }

  // Look up the function definition to get the actual function name
  // For built-in functions, selectedFunction is the ID (e.g., 'range_1')
  // For custom functions, selectedFunction is already the name
  const functionDef = getFunctionDefById(data.selectedFunction);
  const functionName = functionDef ? functionDef.name : data.selectedFunction;

  // Get parameter and root connections
  const outgoingEdges = context.edgesBySource.get(node.id) ?? [];

  // Check for root/input connection
  const rootEdge = outgoingEdges.find((e) =>
    (e.sourceHandle ?? '').startsWith(`${JQHandleIdPrefix.Root}:`),
  );

  // The root handle supplies the call's input, so the chain hanging off the root
  // node is piped into the call the same way every other side handle's chain is
  // walked — a node chained under the root contributes to the input, it is not
  // decoration to drop.
  let rootPrefix = '';
  if (rootEdge) {
    const rootNode = edgeTargetNode(context, rootEdge);
    rootPrefix = buildBranchChainExpression(rootNode, context, nodeExpressionFn, indent) + ' | ';
  }

  // Get parameter connections (param:0, param:1, etc.)
  // Every parameter edge's position is read before any sorting, so a handle carrying no
  // position is rejected even when the call has a single parameter and nothing is compared.
  const paramEdges = outgoingEdges
    .filter((e) => (e.sourceHandle ?? '').startsWith(JQHandleIdPrefix.Param))
    .map((e) => ({ edge: e, index: parameterIndex(node, e) }))
    .sort((a, b) => a.index - b.index)
    .map((entry) => entry.edge);

  if (paramEdges.length === 0) {
    // No parameters
    return `${rootPrefix}${functionName}`;
  }

  // Generate parameter expressions
  const params: string[] = [];
  for (const edge of paramEdges) {
    // Build the full chain expression starting from the parameter entry node
    const paramExpr = buildBranchChainExpression(
      edgeTargetNode(context, edge),
      context,
      nodeExpressionFn,
      indent,
    );
    params.push(paramExpr);
  }

  // jq functions use semicolon to separate parameters
  return `${rootPrefix}${functionName}(${params.join('; ')})`;
}

/**
 * Generates jq function declarations from FunctionDecl nodes.
 *
 * Function declarations have the form: `def name(param1; param2): body;`
 *
 * @param startNode - The Start node
 * @param context - Conversion context
 * @param nodeExpressionFn - Function to generate expressions for child nodes
 * @returns Array of function declaration strings
 * @throws {Error} If a functions edge targets a node that is not a FunctionDecl
 */
export function generateFunctionDeclarations(
  startNode: JQNode,
  context: ConversionContext,
  nodeExpressionFn: NodeExpressionFn,
): string[] {
  const functionDecls: string[] = [];

  // Find all edges from Start node's "functions" handle
  const startEdges = context.edgesBySource.get(startNode.id) ?? [];
  const functionEdges = startEdges.filter((e) => e.sourceHandle === JQHandleIdPrefix.Functions);

  for (const edge of functionEdges) {
    const funcNode = edgeTargetNode(context, edge);
    // The functions handle only ever accepts a FunctionDecl, so an edge leaving it that
    // reaches another node type is a declaration the graph claims and cannot produce.
    // Skipping it would drop a `def` every call site still names.
    if (funcNode.data.type !== JQNodeType.FunctionDecl) {
      throw new Error(
        `Start node ${startNode.id} functions edge ${edge.id} targets ${funcNode.data.type} ` +
          `node ${edge.target} — the functions handle accepts FunctionDecl nodes only`,
      );
    }

    const funcData = funcNode.data;
    const funcName = funcData.name ?? '';
    const params = funcData.parameters ?? [];

    // Validate function name
    validateVariableName(funcName);

    // Validate parameter names
    for (const param of params) {
      validateVariableName(param);
    }

    // Register custom function
    context.customFunctions.set(funcName, params);

    // Find the logic body of the function
    const funcEdges = context.edgesBySource.get(funcNode.id) ?? [];
    const logicEdge = funcEdges.find((e) =>
      (e.sourceHandle ?? '').startsWith(JQHandleIdPrefix.Logic),
    );

    // A declaration with no logic edge is the identity function
    let bodyExpression = '.';
    if (logicEdge) {
      // Function bodies start at indent level 1
      bodyExpression = buildBranchChainExpression(
        edgeTargetNode(context, logicEdge),
        context,
        nodeExpressionFn,
        1,
      );
    }

    // Generate function declaration
    const paramSignature = params.length > 0 ? `(${params.join('; ')})` : '';
    const separator = isMultiline(bodyExpression) ? '\n  ' : ' ';
    const decl = `def ${funcName}${paramSignature}:${separator}${bodyExpression};`;

    functionDecls.push(decl);
  }

  return functionDecls;
}
