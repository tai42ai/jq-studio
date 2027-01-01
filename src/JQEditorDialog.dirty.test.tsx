/**
 * @fileoverview Covers the unsaved-changes guard on close. Escape / overlay /
 * Cancel all route through one dirty check: an edited expression prompts a
 * confirm before it is dropped; a clean editor (or a read-only viewer) closes
 * straight through. The dirty baseline is the editor's FIRST emitted expression
 * (the faithful round-trip of the loaded graph), so a pure reformat never reads
 * as an unsaved change. The real TransformerEditor is mocked here so the test
 * drives `onChange` / `onRequestClose` deterministically without a laid-out canvas.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./transformer-editor', () => ({
  TransformerEditor: ({
    onChange,
    onRequestClose,
    onHasLogicNodeChange,
    onLogicLessSave,
  }: {
    onChange?: (expr: string) => void;
    onRequestClose?: () => void;
    onHasLogicNodeChange?: (hasLogicNode: boolean) => void;
    onLogicLessSave?: () => void;
  }) => (
    <div>
      <button type="button" onClick={() => onChange?.('BASELINE')}>
        seed
      </button>
      <button type="button" onClick={() => onChange?.('EDITED')}>
        edit
      </button>
      <button type="button" onClick={() => onRequestClose?.()}>
        editor-close
      </button>
      <button type="button" onClick={() => onHasLogicNodeChange?.(true)}>
        logic-added
      </button>
      <button type="button" onClick={() => onHasLogicNodeChange?.(false)}>
        logic-removed
      </button>
      <button type="button" onClick={() => onLogicLessSave?.()}>
        logic-less-save
      </button>
    </div>
  ),
}));

import { JQEditorDialog } from './JQEditorDialog';

const cancelButton = () => screen.getByRole('button', { name: /Cancel|Close/ });

describe('JQEditorDialog unsaved-changes guard', () => {
  it('prompts before closing when the expression has been edited', () => {
    const onClose = vi.fn();
    render(<JQEditorDialog open initialExpression=".a" onSave={vi.fn()} onClose={onClose} />);

    fireEvent.click(screen.getByText('seed')); // baseline round-trip
    fireEvent.click(screen.getByText('edit')); // a real edit → dirty
    fireEvent.click(cancelButton());

    // The close is intercepted by the confirm — not dropped.
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Discard unsaved changes?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Discard/ }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes straight through when nothing was edited past the round-trip baseline', () => {
    const onClose = vi.fn();
    render(<JQEditorDialog open initialExpression=".a" onSave={vi.fn()} onClose={onClose} />);

    fireEvent.click(screen.getByText('seed')); // baseline only, no edit
    fireEvent.click(cancelButton());

    expect(screen.queryByText('Discard unsaved changes?')).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('a read-only viewer never guards (there are no edits to lose)', () => {
    const onClose = vi.fn();
    render(
      <JQEditorDialog open initialExpression=".a" onSave={vi.fn()} onClose={onClose} readOnly />,
    );

    fireEvent.click(cancelButton());

    expect(screen.queryByText('Discard unsaved changes?')).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('the editor’s own close affordance is guarded too', () => {
    const onClose = vi.fn();
    render(<JQEditorDialog open initialExpression=".a" onSave={vi.fn()} onClose={onClose} />);

    fireEvent.click(screen.getByText('seed'));
    fireEvent.click(screen.getByText('edit'));
    fireEvent.click(screen.getByText('editor-close'));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Discard unsaved changes?')).toBeInTheDocument();
  });
});

describe('JQEditorDialog state per open', () => {
  const dialog = (open: boolean, onClose: () => void, initialExpression = '.a') => (
    <JQEditorDialog
      open={open}
      initialExpression={initialExpression}
      onSave={vi.fn()}
      onClose={onClose}
    />
  );

  it('forgets the edits, the confirm and the refusal of the previous open', () => {
    const onClose = vi.fn();
    const { rerender } = render(dialog(true, onClose));
    fireEvent.click(screen.getByText('seed'));
    fireEvent.click(screen.getByText('edit'));
    fireEvent.click(screen.getByText('logic-less-save'));
    fireEvent.click(screen.getByText('editor-close'));
    expect(screen.getByText('Discard unsaved changes?')).toBeInTheDocument();

    rerender(dialog(false, onClose));
    rerender(dialog(true, onClose));

    expect(screen.queryByText('Discard unsaved changes?')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // The first emission of this open is its baseline, whatever the last one held.
    fireEvent.click(screen.getByText('edit'));
    fireEvent.click(screen.getByText('editor-close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('takes a new baseline when the initial expression changes while open', () => {
    const onClose = vi.fn();
    const { rerender } = render(dialog(true, onClose));
    fireEvent.click(screen.getByText('seed'));
    fireEvent.click(screen.getByText('edit'));

    rerender(dialog(true, onClose, '.b'));
    fireEvent.click(screen.getByText('editor-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('clears the logic-less refusal for good once a logic node exists', () => {
    render(dialog(true, vi.fn()));
    fireEvent.click(screen.getByText('logic-less-save'));
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.click(screen.getByText('logic-added'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('logic-removed'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
