import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { PathSegment } from '../../types';
import { PathSegmentRow } from './PathSegmentRow';

const renderRow = (seg: PathSegment) => {
  const onUpdate = vi.fn();
  render(
    <PathSegmentRow
      seg={seg}
      index={2}
      readOnly={false}
      onUpdate={onUpdate}
      onRemove={vi.fn()}
      onModeToggle={vi.fn()}
      onArrayModeToggle={vi.fn()}
    />,
  );
  return onUpdate;
};

describe('PathSegmentRow array inputs', () => {
  it('reports an edited index as the segment value', () => {
    const onUpdate = renderRow({ id: 's', type: 'index', value: '1' });

    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '7' } });

    expect(onUpdate).toHaveBeenCalledExactlyOnceWith(2, { value: '7' });
  });

  it('reports the start and the end of a range apart', () => {
    const onUpdate = renderRow({ id: 's', type: 'range', value: '1', rangeEnd: '4' });

    fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '2' } });
    fireEvent.change(screen.getByPlaceholderText('5'), { target: { value: '9' } });

    expect(onUpdate.mock.calls).toEqual([
      [2, { value: '2' }],
      [2, { rangeEnd: '9' }],
    ]);
  });
});
