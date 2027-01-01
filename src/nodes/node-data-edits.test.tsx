import { fireEvent, render, screen } from '@testing-library/react';
import { type NodeTypes, ReactFlow, useNodes } from '@xyflow/react';
import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { JQNodeType, ValueType } from '../enums';
import { PrimitivesProvider } from '../primitives';
import type { AnySelectProps } from '../primitives/types';
import { SnapshotProvider } from '../SnapshotContext';
import { TransformerProvider } from '../TransformerContext';
import type { JQNode, JQNodeData } from '../types';
import { ValidationProvider } from '../ValidationContext';
import { CommentNode } from './CommentNode';
import { FunctionDeclNode } from './FunctionDeclNode';
import { OperatorNode } from './OperatorNode';
import { ValueNode } from './ValueNode';

const nodeTypes: NodeTypes = {
  [JQNodeType.Comment]: CommentNode,
  [JQNodeType.FunctionDecl]: FunctionDeclNode,
  [JQNodeType.Operator]: OperatorNode,
  [JQNodeType.Value]: ValueNode,
};

const PickMinus = ({ onValueChange }: AnySelectProps) => (
  <button
    type="button"
    onClick={() => {
      onValueChange?.('-');
    }}
  >
    pick -
  </button>
);

/** Renders the edited node beside a collapsed one of the same data, and reads both back. */
const renderPair = (data: JQNodeData) => {
  let nodes: JQNode[] = [];
  const Probe = () => {
    const current = useNodes<JQNode>();
    useEffect(() => {
      nodes = current;
    }, [current]);
    return null;
  };
  const node = (id: string, selected: boolean): JQNode => ({
    id,
    type: data.type,
    position: { x: 0, y: 0 },
    selected,
    data,
  });
  render(
    <PrimitivesProvider primitives={{ Select: PickMinus }}>
      <TransformerProvider>
        <ValidationProvider value={new Map()}>
          <SnapshotProvider value={vi.fn()}>
            <div style={{ width: 800, height: 600 }}>
              <ReactFlow
                defaultNodes={[node('edited', true), node('other', false)]}
                defaultEdges={[]}
                nodeTypes={nodeTypes}
              >
                <Probe />
              </ReactFlow>
            </div>
          </SnapshotProvider>
        </ValidationProvider>
      </TransformerProvider>
    </PrimitivesProvider>,
  );
  return {
    /** Waits for the edited node's data, the other node's being untouched. */
    expectEdited: (patch: Partial<JQNodeData>) =>
      vi.waitFor(() => {
        expect(nodes.map((n) => [n.id, n.data])).toEqual([
          ['edited', { ...data, ...patch }],
          ['other', data],
        ]);
      }),
  };
};

const type = (placeholder: string, value: string) => {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
};

describe('an edit on a card changes its own node data and keeps the rest', () => {
  it('comment text', async () => {
    const { expectEdited } = renderPair({ type: JQNodeType.Comment, text: 'a', label: 'kept' });
    type('Add a comment...', 'b');
    await expectEdited({ text: 'b' });
  });

  it('operator', async () => {
    const { expectEdited } = renderPair({
      type: JQNodeType.Operator,
      operator: '+',
      label: 'kept',
    });
    fireEvent.click(screen.getByText('pick -'));
    await expectEdited({ operator: '-' });
  });

  it('function name and parameters', async () => {
    const { expectEdited } = renderPair({
      type: JQNodeType.FunctionDecl,
      name: 'f',
      parameters: ['a'],
    });
    type('my_function', 'g');
    await expectEdited({ name: 'g' });
    fireEvent.click(screen.getByLabelText('Add parameter'));
    await expectEdited({ name: 'g', parameters: ['a', 'param2'] });
    type('param2', 'b');
    await expectEdited({ name: 'g', parameters: ['a', 'b'] });
  });

  it('a cleared name and the pipe choice', async () => {
    const { expectEdited } = renderPair({
      type: JQNodeType.Value,
      valueType: ValueType.Null,
      name: 'x',
      pipeAfterDeclare: false,
    });
    fireEvent.click(screen.getByLabelText('Pipe $x'));
    await expectEdited({ pipeAfterDeclare: true });
    type('variable_name', '');
    await expectEdited({ name: undefined, pipeAfterDeclare: true });
  });
});
