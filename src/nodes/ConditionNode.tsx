import type { Node, NodeProps } from '@xyflow/react';
import { Position, useReactFlow } from '@xyflow/react';
import { GitBranch, Plus } from 'lucide-react';
import { memo, useCallback, useMemo } from 'react';

import { JQHandleIdPrefix, JQNodeType } from '../enums';
import { Button } from '../primitives';
import { useSnapshot } from '../SnapshotContext';
import { useTransformerReadOnly } from '../TransformerContext';
import type { JQConditionBranch, JQConditionData } from '../types';
import type { CollapsedHandleConfig } from './CollapsedHandles';
import { CollapsedHandles } from './CollapsedHandles';
import { ConditionBranchRow } from './condition/ConditionBranchRow';
import { TransformerHandle } from './TransformerHandle';
import { TransformerNode } from './TransformerNode';

type ConditionNodeProps = NodeProps<Node<JQConditionData>>;

export const ConditionNode = memo(({ id, data, selected }: ConditionNodeProps) => {
  const { updateNodeData } = useReactFlow<Node<JQConditionData>>();
  const takeSnapshot = useSnapshot();
  const readOnly = useTransformerReadOnly();

  const updateBranches = useCallback(
    (reduce: (branches: JQConditionBranch[]) => JQConditionBranch[]) => {
      takeSnapshot();
      updateNodeData(id, (node) => ({ branches: reduce(node.data.branches) }));
    },
    [id, updateNodeData, takeSnapshot],
  );

  const addBranch = useCallback(() => {
    updateBranches((branches) => [...branches, { id: crypto.randomUUID() }]);
  }, [updateBranches]);

  const removeBranch = useCallback(
    (branchId: string) => {
      updateBranches((branches) => branches.filter((b) => b.id !== branchId));
    },
    [updateBranches],
  );

  const collapsed = !selected;

  // A generated content summary for the promoted card name slot (Condition has no
  // free-text content of its own): how many branches feed the decision.
  const branchCount = data.branches.length;
  const summary = `if · ${String(branchCount)} branch${branchCount === 1 ? '' : 'es'}`;

  const collapsedHandles: CollapsedHandleConfig[] = useMemo(
    () => [
      ...data.branches.flatMap((_, index): CollapsedHandleConfig[] => [
        {
          id: `${JQHandleIdPrefix.If}:${String(index)}`,
          position: Position.Right,
          type: 'source',
          handleType: 'source',
        },
        {
          id: `${JQHandleIdPrefix.Then}:${String(index)}`,
          position: Position.Right,
          type: 'source',
          handleType: 'source',
        },
      ]),
      {
        id: JQHandleIdPrefix.Else,
        position: Position.Right,
        type: 'source',
        handleType: 'source',
      },
    ],
    [data.branches],
  );

  return (
    <TransformerNode
      id={id}
      nodeType={JQNodeType.Condition}
      title="Condition"
      icon={<GitBranch className="jqs-jq-icon" />}
      selected={selected}
      collapsed={collapsed}
      summary={summary}
    >
      {collapsed ? (
        <CollapsedHandles nodeId={id} nodeType={JQNodeType.Condition} handles={collapsedHandles} />
      ) : (
        <div className="jqs-jq-branches">
          {data.branches.map((branch, index) => (
            <ConditionBranchRow
              key={branch.id}
              nodeId={id}
              branchId={branch.id}
              index={index}
              readOnly={readOnly}
              onRemove={removeBranch}
            />
          ))}

          <div className="jqs-jq-branch jqs-jq-branch--else">
            <span className="jqs-jq-branch__label">else</span>
            <div className="jqs-jq-branch__handle jqs-jq-branch__handle--else">
              <TransformerHandle
                nodeId={id}
                nodeType={JQNodeType.Condition}
                position={Position.Right}
                type="source"
                handleType="source"
                id={JQHandleIdPrefix.Else}
              />
            </div>
          </div>

          {!readOnly && (
            <Button onClick={addBranch} style={{ width: '100%', justifyContent: 'center' }}>
              <Plus className="jqs-jq-icon-sm" /> Add else if
            </Button>
          )}
        </div>
      )}
    </TransformerNode>
  );
});

ConditionNode.displayName = 'ConditionNode';
