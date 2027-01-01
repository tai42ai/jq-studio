/**
 * @fileoverview Creates Array and Object Value nodes with item/field connections.
 */

import { JQHandleIdPrefix, JQNodeType, ValueType } from '../../../../enums';
import { type JQValueData } from '../../../../types';
import { type ASTNode, type ConversionContext } from '../types';
import { createEdge } from './utils';
import { addValueNode } from './value-creator';

/**
 * Creates a collection Value node and connects each member's value to the
 * member's handle.
 *
 * @param data - The node's value data
 * @param members - Each member's source handle ID and value AST node
 * @param context - Conversion context
 * @param convertASTNode - Function to convert AST nodes to visual nodes
 * @returns The created node ID
 */
function createCollectionNode(
  data: JQValueData,
  members: { handleId: string; value: ASTNode }[],
  context: ConversionContext,
  convertASTNode: (node: ASTNode, ctx: ConversionContext) => string,
): string {
  const nodeId = addValueNode(data, context);

  for (const { handleId, value } of members) {
    const valueNodeId = convertASTNode(value, context);
    createEdge(nodeId, valueNodeId, handleId, JQHandleIdPrefix.Top, context);
  }

  return nodeId;
}

/**
 * Creates an Array Value node with item connections.
 *
 * @param elements - Array element AST nodes
 * @param context - Conversion context
 * @param convertASTNode - Function to convert AST nodes to visual nodes
 * @returns The created node ID
 */
export function createArrayNode(
  elements: ASTNode[],
  context: ConversionContext,
  convertASTNode: (node: ASTNode, ctx: ConversionContext) => string,
): string {
  return createCollectionNode(
    {
      type: JQNodeType.Value,
      valueType: ValueType.Array,
      items: elements.map((_, index) => ({ id: `item_${String(index)}` })),
    },
    elements.map((value, index) => ({
      handleId: `${JQHandleIdPrefix.Item}:item_${String(index)}`,
      value,
    })),
    context,
    convertASTNode,
  );
}

/**
 * Creates an Object Value node with field connections.
 *
 * @param fields - Object field definitions
 * @param context - Conversion context
 * @param convertASTNode - Function to convert AST nodes to visual nodes
 * @returns The created node ID
 */
export function createObjectNode(
  fields: { key: string; value: ASTNode }[],
  context: ConversionContext,
  convertASTNode: (node: ASTNode, ctx: ConversionContext) => string,
): string {
  return createCollectionNode(
    {
      type: JQNodeType.Value,
      valueType: ValueType.Object,
      fields: fields.map((field, index) => ({
        id: `field_${String(index)}`,
        name: field.key,
      })),
    },
    fields.map(({ value }, index) => ({
      handleId: `${JQHandleIdPrefix.Field}:field_${String(index)}`,
      value,
    })),
    context,
    convertASTNode,
  );
}
