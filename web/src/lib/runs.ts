import type { RunNote } from "./store";

export function publicRun(r: RunNote) {
  return {
    callId: r.callId,
    chain: r.chain,
    agentId: r.agentId,
    status: r.status,
    output: r.output,
    error: r.error,
    model: r.model,
    inputTokens: r.inputTokens,
    outputTokens: r.outputTokens,
    amount: r.amount,
    cost: r.cost,
    settleTx: r.settleTx,
    refundTx: r.refundTx,
  };
}
