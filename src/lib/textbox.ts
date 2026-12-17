import type { TextComposition } from './text-input-method.js';

/** How editing ended: an outside click or tap, or anything else (Enter, the exit trigger, `exit()`, a touch keyboard's Done). */
export type TextBoxExitReason = 'exit' | 'outside';

/** Public instance API exposed by TextBox through bind:this. */
export interface TextBoxController {
  /** Enter when mounted, enabled, and its parent InputFrame is active. Resolves after focus. */
  enter(): Promise<void>;
  /** Exit when its editing frame is topmost. Preserves text and restores opener focus. */
  exit(): Promise<void>;
  /** Run `change` against the editor's composition (marked text, insert, delete). False before mount. */
  edit(change: (composition: TextComposition) => void): boolean;
}
