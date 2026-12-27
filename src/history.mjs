// @ts-check

function validateCommand(cmd) {
  if (!cmd || typeof cmd.apply !== 'function' || typeof cmd.revert !== 'function') {
    throw new TypeError('command must have apply and revert functions');
  }
}

/**
 * Undo/redo over commands with an inverse. A batch is one history entry.
 * Stack mutations occur only after apply/revert succeeds to preserve consistency on errors.
 * @typedef {{label:string,apply:(s:any)=>any,revert:(s:any)=>any}} Command
 * @param {number} [limit=20]
 */
export function createHistory(limit = 20) {
  if (typeof limit !== 'number' || Number.isNaN(limit) || limit < 0 || (Number.isFinite(limit) && !Number.isInteger(limit))) {
    throw new RangeError('limit must be a non-negative integer or Infinity');
  }
  /** @type {Command[]} */ let past = [];
  /** @type {Command[]} */ let future = [];

  return {
    execute(state, cmd) {
      validateCommand(cmd);
      const next = cmd.apply(state);
      if (limit > 0) {
        past.push(cmd);
        if (past.length > limit) past.shift();
      }
      future = [];
      return next;
    },
    undo(state) {
      if (past.length === 0) return state;
      const cmd = past[past.length - 1];
      const prev = cmd.revert(state);
      past.pop();
      future.push(cmd);
      return prev;
    },
    redo(state) {
      if (future.length === 0) return state;
      const cmd = future[future.length - 1];
      const next = cmd.apply(state);
      future.pop();
      past.push(cmd);
      return next;
    },
    batch(label, cmds) {
      if (!Array.isArray(cmds)) throw new TypeError('cmds must be an array');
      for (const c of cmds) validateCommand(c);
      return {
        label: String(label ?? ''),
        apply: s => cmds.reduce((a, c) => c.apply(a), s),
        revert: s => [...cmds].reverse().reduce((a, c) => c.revert(a), s),
      };
    },
    clear() {
      past = [];
      future = [];
    },
    get canUndo() { return past.length > 0; },
    get canRedo() { return future.length > 0; },
    get size() { return past.length; },
    get redoSize() { return future.length; },
  };
}
