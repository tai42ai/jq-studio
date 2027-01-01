import { fireEvent, render, screen } from '@testing-library/react';
import { type NodeTypes, ReactFlow } from '@xyflow/react';
import { describe, expect, it, vi } from 'vitest';

import { JQNodeType } from '../enums';
import { SnapshotProvider } from '../SnapshotContext';
import { TransformerProvider } from '../TransformerContext';
import type { JQNode } from '../types';
import { ValidationProvider } from '../ValidationContext';
import { ConditionNode } from './ConditionNode';

const nodeTypes: NodeTypes = { [JQNodeType.Condition]: ConditionNode };

const condition: JQNode = {
  id: 'c1',
  type: JQNodeType.Condition,
  position: { x: 0, y: 0 },
  selected: true,
  data: { type: JQNodeType.Condition, branches: [{ id: 'b0' }, { id: 'b1' }] },
};

const renderCondition = () => {
  const takeSnapshot = vi.fn();
  render(
    <TransformerProvider>
      <ValidationProvider value={new Map()}>
        <SnapshotProvider value={takeSnapshot}>
          <div style={{ width: 800, height: 600 }}>
            <ReactFlow defaultNodes={[condition]} defaultEdges={[]} nodeTypes={nodeTypes} />
          </div>
        </SnapshotProvider>
      </ValidationProvider>
    </TransformerProvider>,
  );
  return takeSnapshot;
};

describe('ConditionNode branches', () => {
  it('adds a branch, recording one undo step', async () => {
    const takeSnapshot = renderCondition();

    fireEvent.click(screen.getByText('Add else if'));

    expect(await screen.findAllByText('else if')).toHaveLength(2);
    expect(takeSnapshot).toHaveBeenCalledOnce();
  });

  it('removes the chosen branch, recording one undo step', async () => {
    const takeSnapshot = renderCondition();

    fireEvent.click(screen.getByLabelText('Remove branch'));

    await vi.waitFor(() => {
      expect(screen.queryByText('else if')).not.toBeInTheDocument();
    });
    expect(takeSnapshot).toHaveBeenCalledOnce();
  });
});
