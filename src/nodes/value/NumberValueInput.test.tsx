/**
 * @fileoverview The number input's two sources of text: what the user types and
 * the stored number when it changes from outside.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { NumberValueInput } from './NumberValueInput';

const input = () => screen.getByRole<HTMLInputElement>('spinbutton');
const type = (value: string) => {
  fireEvent.change(input(), { target: { value } });
};

/** A store that takes each commit back in as the value, as the node data does. */
const StoredNumber = ({ onCommit }: { onCommit: (n: number) => void }) => {
  const [value, setValue] = useState(1);
  return (
    <NumberValueInput
      value={value}
      readOnly={false}
      onCommit={(n) => {
        onCommit(n);
        setValue(n);
      }}
    />
  );
};

describe('NumberValueInput', () => {
  it('follows the stored number when it changes from outside', () => {
    const { rerender } = render(<NumberValueInput value={1} readOnly={false} onCommit={vi.fn()} />);
    type('7');

    rerender(<NumberValueInput value={2} readOnly={false} onCommit={vi.fn()} />);

    expect(input().value).toBe('2');
  });

  it('keeps the text as typed when the committed number comes back', () => {
    const onCommit = vi.fn();
    render(<StoredNumber onCommit={onCommit} />);

    type('2.50');

    expect(onCommit).toHaveBeenCalledExactlyOnceWith(2.5);
    expect(input().value).toBe('2.50');
  });

  it('keeps an empty entry without committing it', () => {
    const onCommit = vi.fn();
    render(<StoredNumber onCommit={onCommit} />);

    type('');

    expect(onCommit).not.toHaveBeenCalled();
    expect(input().value).toBe('');
  });

  it('renders a stored NaN', () => {
    const { rerender } = render(<NumberValueInput value={1} readOnly={false} onCommit={vi.fn()} />);

    rerender(<NumberValueInput value={NaN} readOnly={false} onCommit={vi.fn()} />);

    expect(input().value).toBe('');
  });
});
