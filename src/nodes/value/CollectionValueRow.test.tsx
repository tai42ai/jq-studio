import { fireEvent, render, screen } from '@testing-library/react';
import { ReactFlowProvider } from '@xyflow/react';
import { describe, expect, it, vi } from 'vitest';

import { TransformerProvider } from '../../TransformerContext';
import { CollectionValueRow } from './CollectionValueRow';

const renderRow = (readOnly: boolean, onRemove = vi.fn()) => {
  const { container } = render(
    <ReactFlowProvider>
      <TransformerProvider>
        <CollectionValueRow
          nodeId="v1"
          handleId="item:a"
          readOnly={readOnly}
          removeLabel="Remove item"
          onRemove={onRemove}
        >
          <span>[0]</span>
        </CollectionValueRow>
      </TransformerProvider>
    </ReactFlowProvider>,
  );
  return { container, onRemove };
};

describe('CollectionValueRow', () => {
  it('shows the slot name beside its source handle', () => {
    const { container } = renderRow(false);

    expect(screen.getByText('[0]')).toBeInTheDocument();
    expect(container.querySelector('[data-handleid="item:a"]')).toHaveClass('source');
  });

  it('removes the slot from its labelled control', () => {
    const { onRemove } = renderRow(false);

    fireEvent.click(screen.getByRole('button', { name: 'Remove item' }));

    expect(onRemove).toHaveBeenCalledOnce();
  });

  it('offers no remove control when read-only', () => {
    renderRow(true);

    expect(screen.queryByRole('button', { name: 'Remove item' })).not.toBeInTheDocument();
  });
});
