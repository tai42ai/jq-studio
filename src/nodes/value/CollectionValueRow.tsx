import { Position } from '@xyflow/react';
import { Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';

import { JQNodeType } from '../../enums';
import { TransformerHandle } from '../TransformerHandle';

interface CollectionValueRowProps {
  nodeId: string;
  /** The source handle wired to the value that fills this slot. */
  handleId: string;
  readOnly: boolean;
  removeLabel: string;
  onRemove: () => void;
  /** What names the slot: an item's index, a field's key input. */
  children: ReactNode;
}

/** One slot of an array or object literal: its name, a remove control and its
 *  source handle. */
export const CollectionValueRow = ({
  nodeId,
  handleId,
  readOnly,
  removeLabel,
  onRemove,
  children,
}: CollectionValueRowProps) => (
  <div className="jqs-jq-collection__row">
    {children}
    {!readOnly && (
      <button type="button" onClick={onRemove} className="jqs-jq-icon-btn" aria-label={removeLabel}>
        <Trash2 className="jqs-jq-icon-sm" />
      </button>
    )}
    <div className="jqs-jq-collection__handle">
      <TransformerHandle
        nodeId={nodeId}
        nodeType={JQNodeType.Value}
        position={Position.Right}
        type="source"
        handleType="source"
        id={handleId}
        label=""
      />
    </div>
  </div>
);
