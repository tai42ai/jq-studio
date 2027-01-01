import { Plus } from 'lucide-react';
import { memo } from 'react';

import { JQHandleIdPrefix } from '../../enums';
import { Button } from '../../primitives';
import type { ValueArrayItem } from '../../types';
import { CollectionValueRow } from './CollectionValueRow';

interface ArrayValueEditorProps {
  nodeId: string;
  items: ValueArrayItem[];
  readOnly: boolean;
  onAdd: () => void;
  onRemove: (itemId: string) => void;
}

/** Editor for an array literal: one source handle per element (each wired to the
 *  value that fills that slot), plus an add-item control. */
export const ArrayValueEditor = memo(
  ({ nodeId, items, readOnly, onAdd, onRemove }: ArrayValueEditorProps) => (
    <div className="jqs-jq-collection">
      {items.map((item, index) => (
        <CollectionValueRow
          key={item.id}
          nodeId={nodeId}
          handleId={`${JQHandleIdPrefix.Item}:${item.id}`}
          readOnly={readOnly}
          removeLabel="Remove item"
          onRemove={() => {
            onRemove(item.id);
          }}
        >
          <span className="jqs-jq-row__label">[{index}]</span>
        </CollectionValueRow>
      ))}
      {!readOnly && (
        <Button onClick={onAdd} style={{ width: '100%', justifyContent: 'center' }}>
          <Plus className="jqs-jq-icon-sm" /> Add Item
        </Button>
      )}
    </div>
  ),
);

ArrayValueEditor.displayName = 'ArrayValueEditor';
