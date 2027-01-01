/**
 * @fileoverview When the canvas's initial load settles, and that it happens once
 * per mount.
 */
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { roundTripVerdictMock } = vi.hoisted(() => ({ roundTripVerdictMock: vi.fn() }));
vi.mock('../utils/converters/faithfulness-guard', () => ({
  roundTripVerdict: roundTripVerdictMock,
}));

import { useInitialLoad } from './use-initial-load';

const load = (initialExpression: string | undefined) => {
  const params = {
    declaredVariables: [] as readonly string[],
    setNodes: vi.fn(),
    setEdges: vi.fn(),
    nodeCountersRef: { current: {} },
    scheduleFit: vi.fn(),
  };
  const hook = renderHook(
    (props: { initialExpression: string | undefined; declaredVariables: readonly string[] }) =>
      useInitialLoad({ ...params, ...props }),
    { initialProps: { initialExpression, declaredVariables: params.declaredVariables } },
  );
  return { ...hook, ...params };
};

const checksAnswered = () =>
  act(async () => {
    await Promise.resolve();
  });

beforeEach(() => {
  roundTripVerdictMock.mockReset();
  roundTripVerdictMock.mockResolvedValue('faithful');
});

describe('useInitialLoad', () => {
  it.each([undefined, '', '  '])('settles at once with nothing to load (%j)', (expression) => {
    const { result, setNodes } = load(expression);

    expect(result.current).toMatchObject({
      initialLoadSettled: true,
      parseFailed: false,
      entryUnfaithful: false,
    });
    expect(roundTripVerdictMock).not.toHaveBeenCalled();
    expect(setNodes).not.toHaveBeenCalled();
  });

  it('settles an unparseable expression as failed until the author starts empty', () => {
    const logged = vi.spyOn(console, 'error').mockReturnValue(undefined);
    const { result } = load('((');

    expect(result.current).toMatchObject({ initialLoadSettled: true, parseFailed: true });
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();

    act(() => {
      result.current.startEmpty();
    });
    expect(result.current).toMatchObject({ initialLoadSettled: true, parseFailed: false });
  });

  it('adopts the graph, and settles, only once it is proven faithful', async () => {
    const { result, setNodes, setEdges, scheduleFit } = load('.a');
    expect(result.current.initialLoadSettled).toBe(false);
    expect(setNodes).not.toHaveBeenCalled();

    await checksAnswered();

    expect(result.current.initialLoadSettled).toBe(true);
    expect(setNodes).toHaveBeenCalledTimes(1);
    expect(setEdges).toHaveBeenCalledTimes(1);
    expect(scheduleFit).toHaveBeenCalledTimes(1);
  });

  it('never replaces the graph when the expression or the names change after mount', async () => {
    const { rerender, setNodes } = load('.a');
    await checksAnswered();

    rerender({ initialExpression: '.b', declaredVariables: ['x'] });
    await checksAnswered();

    expect(roundTripVerdictMock).toHaveBeenCalledExactlyOnceWith('.a', []);
    expect(setNodes).toHaveBeenCalledTimes(1);
  });
});
