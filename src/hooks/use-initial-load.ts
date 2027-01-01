/**
 * The canvas's initial-load handshake. The canvas mounts with an EMPTY graph,
 * which `convertFlowToJQ` refuses, so the first `onChange` would emit that
 * placeholder BEFORE the async load adopts the real graph — and the surrounding
 * dialog would pin the placeholder as its dirty baseline. Holding emissions until
 * the load has SETTLED (graph adopted, a fallback reached, or nothing to load)
 * means the first expression the dialog sees is the graph's first REAL
 * serialization. Adoption waits on the faithfulness guard: the graph is taken
 * only once proven to round-trip to the same behaviour.
 */
import type { Edge, Node } from '@xyflow/react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import { useCallback, useEffect, useState } from 'react';

import type { JQEdge, JQNode, JQNodeData } from '../types';
import { roundTripVerdict } from '../utils/converters/faithfulness-guard';
import { convertJQToFlow } from '../utils/converters/flow-from-jq';

interface InitialLoadParams {
  initialExpression: string | undefined;
  /** Names (without `$`) of variables the host binds beside `.`; passed to
   *  the converter and the faithfulness guard so an expression that reads one is
   *  drawn rather than pushed to the text fallback. */
  declaredVariables: readonly string[];
  setNodes: Dispatch<SetStateAction<Node<JQNodeData>[]>>;
  setEdges: Dispatch<SetStateAction<Edge[]>>;
  nodeCountersRef: RefObject<Record<string, number>>;
  scheduleFit: () => void;
}

export interface InitialLoadState {
  /** The loaded expression's graph read back to DIFFERENT jq — show the neutral
   *  fallback instead of the mis-read graph. */
  entryUnfaithful: boolean;
  /** The loaded jq could not be turned into a graph at all. */
  parseFailed: boolean;
  /** The load has settled, so `onChange` emissions may begin. */
  initialLoadSettled: boolean;
  /** The author's explicit opt-in to discard the loaded expression and start blank. */
  startEmpty: () => void;
}

/** The expression the canvas mounted with, as far as it can be read at once. */
type Entry =
  /** No graph to load: a from-scratch canvas emits at once, since its empty-graph
   *  state IS the honest baseline — a first node the author then adds is a real
   *  edit that SHOULD prompt on close. */
  | { kind: 'empty' }
  | { kind: 'unparseable' }
  | {
      kind: 'graph';
      expression: string;
      declaredVariables: readonly string[];
      nodes: JQNode[];
      edges: JQEdge[];
    };

const readEntry = (expression: string | undefined, declaredVariables: readonly string[]): Entry => {
  if (!expression?.trim()) return { kind: 'empty' };
  try {
    const { nodes, edges } = convertJQToFlow(expression, declaredVariables);
    return { kind: 'graph', expression, declaredVariables, nodes, edges };
  } catch (e) {
    // A parse failure must NOT silently blank the canvas (a later one-node save
    // would overwrite the author's expression). Surface the fallback instead.
    console.error('[TransformerCanvas] Failed to load initial expression:', e);
    return { kind: 'unparseable' };
  }
};

export const useInitialLoad = ({
  initialExpression,
  declaredVariables,
  setNodes,
  setEdges,
  nodeCountersRef,
  scheduleFit,
}: InitialLoadParams): InitialLoadState => {
  // Read once per mount: the dialog remounts the canvas on each open, and a later
  // change of the initial expression must not replace the graph being edited.
  const [entry] = useState(() => readEntry(initialExpression, declaredVariables));
  const [entryUnfaithful, setEntryUnfaithful] = useState(false);
  const [parseFailed, setParseFailed] = useState(entry.kind === 'unparseable');
  const [initialLoadSettled, setInitialLoadSettled] = useState(entry.kind !== 'graph');

  useEffect(() => {
    if (entry.kind !== 'graph') return;
    let cancelled = false;
    void roundTripVerdict(entry.expression, entry.declaredVariables)
      .then((verdict) => {
        if (cancelled) return;
        if (verdict === 'unfaithful') {
          setEntryUnfaithful(true);
          setInitialLoadSettled(true);
          return;
        }
        setNodes(entry.nodes);
        setEdges(entry.edges);
        nodeCountersRef.current = {};
        scheduleFit();
        // Settle only now the real graph is committed, so the FIRST emission the
        // dialog captures as baseline is this graph's serialization.
        setInitialLoadSettled(true);
      })
      .catch(() => {
        // The verdict path is rejection-safe today, but the settle invariant — the
        // flag ALWAYS settles, or the editor would never report a change — must
        // not hinge on that staying true.
        if (!cancelled) setInitialLoadSettled(true);
      });
    return () => {
      cancelled = true;
    };
  }, [entry, setNodes, setEdges, nodeCountersRef, scheduleFit]);

  // The author's explicit opt-in to discard the loaded expression and build
  // afresh — the ONLY path from either non-destructive fallback to an editable
  // (blank) canvas. Until it is taken, the original text is preserved verbatim.
  const startEmpty = useCallback(() => {
    setParseFailed(false);
    setEntryUnfaithful(false);
  }, []);

  return { entryUnfaithful, parseFailed, initialLoadSettled, startEmpty };
};
