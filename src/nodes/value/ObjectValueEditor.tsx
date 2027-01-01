import { Plus } from 'lucide-react';
import { memo } from 'react';

import { JQHandleIdPrefix } from '../../enums';
import { Button, TextInput } from '../../primitives';
import type { ValueObjectField } from '../../types';
import { CollectionValueRow } from './CollectionValueRow';

interface ObjectValueEditorProps {
  nodeId: string;
  fields: ValueObjectField[];
  readOnly: boolean;
  onAdd: () => void;
  onRemove: (fieldId: string) => void;
  onRenameField: (fieldId: string, name: string) => void;
  onFocus: () => void;
}

/** Editor for an object literal: an editable key plus a source handle per field
 *  (each wired to the value that fills it), plus an add-field control. */
export const ObjectValueEditor = memo(
  ({
    nodeId,
    fields,
    readOnly,
    onAdd,
    onRemove,
    onRenameField,
    onFocus,
  }: ObjectValueEditorProps) => (
    <div className="jqs-jq-collection">
      {fields.map((field) => (
        <CollectionValueRow
          key={field.id}
          nodeId={nodeId}
          handleId={`${JQHandleIdPrefix.Field}:${field.id}`}
          readOnly={readOnly}
          removeLabel="Remove field"
          onRemove={() => {
            onRemove(field.id);
          }}
        >
          <TextInput
            value={field.name}
            onChange={(e) => {
              onRenameField(field.id, e.target.value);
            }}
            onFocus={onFocus}
            readOnly={readOnly}
            placeholder="key"
          />
        </CollectionValueRow>
      ))}
      {!readOnly && (
        <Button onClick={onAdd} style={{ width: '100%', justifyContent: 'center' }}>
          <Plus className="jqs-jq-icon-sm" /> Add Field
        </Button>
      )}
    </div>
  ),
);

ObjectValueEditor.displayName = 'ObjectValueEditor';
