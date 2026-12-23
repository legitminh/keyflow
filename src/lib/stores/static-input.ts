import { input_token_interaction, type InteractionHandlers, type InteractionDetails, type InteractionExitReason } from '../interaction.js';
import { writable, type Writable } from 'svelte/store';
import {
  detect_shortcut_platform, normalize_event_key, parse_shortcut, shortcut_key_label,
  type Shortcut, type ShortcutPlatform
} from '../shortcuts.js';
import { flash_input_token, hold_input_token } from './activation.js';
import { reserve_input_keys } from './input.js';

export interface StaticShortcutDescription {
  keys: readonly string[];
  /** When the binding runs; see StaticFire. */
  fire?: StaticFire;
  /** Zero-based registration order among multi-key bindings in this frame. */
  color_index?: number;
  label: string;
  labels: readonly string[];
  /** Cached trie path lets each visualizer check its prefix with one indexed lookup. */
  nodes: readonly object[];
}
export interface StaticInputToken extends InteractionHandlers {
  on_close(): void;
  description: Writable<StaticShortcutDescription>;
}
export const empty_static_description: StaticShortcutDescription = { keys: [], label: '', labels: [], nodes: [] };
// Preserve token identity through Svelte $state and bind:myToken, like frame references.
class StaticToken implements StaticInputToken {
  description = writable(empty_static_description);
  on_enter?: InteractionHandlers['on_enter'];
  on_exit?: InteractionHandlers['on_exit'];
  on_pressed_down?: InteractionHandlers['on_pressed_down'];
  on_pressed_up?: InteractionHandlers['on_pressed_up'];
  on_cursor_enter?: InteractionHandlers['on_cursor_enter'];
  on_cursor_exit?: InteractionHandlers['on_cursor_exit'];
  constructor(public on_close: () => void, handlers: InteractionHandlers) {
    this.on_pressed_down = handlers.on_pressed_down;
    this.on_pressed_up = handlers.on_pressed_up;
    this.on_cursor_enter = handlers.on_cursor_enter;
    this.on_cursor_exit = handlers.on_cursor_exit;
    this.on_enter = handlers.on_enter;
    this.on_exit = handlers.on_exit;
  }
}
export function create_static_token(on_close: () => void = () => {}, handlers: InteractionHandlers = {}): StaticInputToken {
  return new StaticToken(on_close, handlers);
}

/**
 * When a binding runs `on_close`: `'press'` as its last key goes down, `'release'` as it comes up, or
 * `'hold'` never — a hold binding is a layer that is active (on_pressed_down) until one of its keys is
 * released (on_pressed_up). Modifier chords default to `'press'`, like OS shortcuts; others to `'release'`.
 */
export type StaticFire = 'press' | 'release' | 'hold';
export interface StaticBindingOptions { fire?: StaticFire }

interface Node { children: Map<string, Node>; token?: StaticInputToken; fire?: 'press' | 'release'; holds: StaticInputToken[]; depth: number }
const node = (depth: number): Node => ({ children: new Map(), holds: [], depth });
type KeyEvent = Pick<KeyboardEvent, 'key' | 'code' | 'repeat'> & Pick<InteractionDetails, 'source' | 'original_event'>;
export interface StaticProgress {
  node: object | null;
  depth: number;
  complete: boolean;
  /** Every node of the current path, root first. A display matches the longest common prefix. */
  nodes: readonly object[];
}
/** Modifiers report their own keyup on macOS even while Command is held; other keys do not. */
const modifiers = new Set(['meta', 'control', 'alt', 'shift']);
const idle: StaticProgress = { node: null, depth: 0, complete: false, nodes: [] };
/**
 * One step of the current path. Held steps (modifiers and hold layers) end when their key is released.
 * A virtual keyboard taps its modifiers, so a virtual modifier latches until the next binding instead.
 */
interface Step { key: string; identity: string; node: Node; down: boolean; latched: boolean }
interface Binding { shortcut: Shortcut; fire?: StaticFire }

export const default_static_fire = (keys: readonly string[]): StaticFire =>
  keys.slice(0, -1).some((key) => modifiers.has(key)) ? 'press' : 'release';

/** Ordered trie lookup: O(path length) per event, plus O(n) store notifications to mounted displays. */
export class StaticInputManager {
  readonly progress = writable<StaticProgress>(idle);
  private root = node(0);
  private path: Step[] = [];
  /**
   * Plain one-key holds pressed while another hold is down (w then d to move diagonally), and holds on a
   * modifier alone (⇧ to do the opposite while held). They run beside the path instead of extending it, so
   * any number can be held and released in any order, and other shortcuts keep working.
   */
  private beside = new Map<string, { key: string; node: Node }>();
  /** Modifiers held outside the path: they keep chords like ⇧⌘Z from matching ⌘Z. */
  private stray = new Map<string, string>();
  private bindings = new Map<StaticInputToken, Binding>();
  private platform: ShortcutPlatform = detect_shortcut_platform();

  constructor(private reserve: (owner: object, keys: readonly string[]) => void = () => {}) {}

  private get cursor() { return this.path.length ? this.path[this.path.length - 1].node : this.root; }

  validate_platform(platform: ShortcutPlatform) {
    this.rebuild(this.bindings, platform, false);
  }

  clear() {
    for (const token of this.bindings.keys()) {
      input_token_interaction(token).cancel('unregistered');
      this.reserve(token, []);
      token.description.set(empty_static_description);
    }
    this.bindings.clear();
    this.root = node(0);
    this.reset();
  }

  configure(platform: ShortcutPlatform) {
    this.rebuild(this.bindings, platform); // Validate collisions before changing live bindings.
    this.platform = platform;
  }

  register(token: StaticInputToken, shortcut: Shortcut, options: StaticBindingOptions = {}): () => void {
    if (this.bindings.has(token)) throw new RangeError('Static token is already registered');
    const snapshot = typeof shortcut === 'string' ? shortcut : [...shortcut];
    const next = new Map(this.bindings).set(token, { shortcut: snapshot, fire: options.fire });
    this.rebuild(next, this.platform);
    this.bindings = next;
    return () => {
      if (!this.bindings.has(token)) return;
      input_token_interaction(token).cancel('unregistered');
      const remaining = new Map(this.bindings);
      remaining.delete(token);
      this.rebuild(remaining, this.platform);
      this.bindings = remaining;
      this.reserve(token, []);
      token.description.set(empty_static_description);
    };
  }

  /** Registration/configuration work is linear in the total number of bound key presses. */
  private rebuild(bindings: Map<StaticInputToken, Binding>, platform: ShortcutPlatform, commit = true) {
    const root = node(0);
    const prepared = new Map<StaticInputToken, { keys: string[]; description: StaticShortcutDescription }>();
    let color_index = 0;
    for (const [token, { shortcut, fire: requested }] of bindings) {
      const keys = parse_shortcut(shortcut, platform);
      const fire = requested ?? default_static_fire(keys);
      let cursor = root;
      const nodes: object[] = [];
      for (const key of keys) {
        if (cursor.token) throw new RangeError(`Static shortcut has an existing binding as a prefix: ${shortcut}`);
        let child = cursor.children.get(key);
        if (!child) cursor.children.set(key, child = node(cursor.depth + 1));
        cursor = child;
        nodes.push(cursor);
      }
      if (cursor.token || (fire !== 'hold' && cursor.holds.length)) throw new RangeError(`Duplicate static shortcut: ${shortcut}`);
      if (fire === 'hold') cursor.holds.push(token);
      else {
        if (cursor.children.size) throw new RangeError(`Static shortcut is a prefix of an existing binding: ${shortcut}`);
        cursor.token = token;
        cursor.fire = fire;
      }
      const labels = keys.map((key) => shortcut_key_label(key, platform));
      prepared.set(token, { keys, description: { keys, fire, color_index: keys.length > 1 ? color_index++ : undefined, labels, label: labels.join(''), nodes } });
    }
    if (!commit) return;
    this.root = root;
    this.remap();
    for (const [token, { keys, description }] of prepared) {
      token.description.set(description);
      this.reserve(token, keys);
    }
  }

  /** Keep the held path across registration changes, so layers can mount and unmount while held. */
  private remap() {
    const previous = this.path;
    const kept: Step[] = [];
    let cursor = this.root;
    for (const step of previous) {
      const next = cursor.children.get(step.key);
      if (!next || next.token !== step.node.token) break;
      kept.push({ ...step, node: next });
      cursor = next;
    }
    this.path = kept;
    const ended: Node[] = [];
    for (const [identity, step] of [...this.beside]) {
      const bound = modifiers.has(step.key) ? this.root.children.get(step.key) : this.plain_hold(step.key);
      const next = bound?.holds.length ? bound : undefined;
      if (next) {
        // Chords mounted while a modifier is held alone turn it into their layer.
        if (next.children.size && !this.path.length) {
          this.beside.delete(identity);
          this.path = [{ key: step.key, identity, node: next, down: true, latched: false }];
        } else this.beside.set(identity, { key: step.key, node: next });
        for (const hold of next.holds) if (!step.node.holds.includes(hold)) { hold_input_token(hold); input_token_interaction(hold).enter({ source: 'keyboard', key: step.key }); }
      } else { this.beside.delete(identity); ended.push(step.node); }
    }
    this.publish();
    for (const target of ended) this.exit(target, 'reset');
    for (const step of previous.slice(kept.length).reverse()) this.exit(step.node, 'reset');
    // A hold binding mounted while its keys are held starts held.
    for (const [index, step] of kept.entries()) {
      for (const hold of step.node.holds) {
        if (!previous[index].node.holds.includes(hold)) input_token_interaction(hold).enter({ source: 'keyboard', key: step.key });
      }
    }
  }

  /**
   * Clear pending input. `keep_held` keeps the layers whose keys are still held, for focus changes
   * that do not release keys (clicking a control while holding a modifier).
   */
  reset = (reason: InteractionExitReason = 'reset', original_event?: Event, keep_held = false) => {
    if (!keep_held) {
      this.stray.clear();
      const beside = [...this.beside.values()];
      this.beside.clear();
      for (const step of beside) this.exit(step.node, reason, original_event);
    }
    this.truncate(keep_held ? this.layer_length() : 0, reason, original_event);
  };

  private publish() {
    const cursor = this.cursor;
    this.progress.set(this.path.length
      ? { node: cursor, depth: cursor.depth, complete: !!cursor.token || cursor.holds.length > 0, nodes: this.path.map((step) => step.node) }
      : idle);
  }

  private held(step: Step) { return (modifiers.has(step.key) && !step.latched) || step.node.holds.length > 0; }

  /** A root binding that is only a hold on one ordinary key, with nothing bound under it. */
  private plain_hold(key: string) {
    const next = modifiers.has(key) ? undefined : this.root.children.get(key);
    return next && next.holds.length && !next.children.size ? next : undefined;
  }

  /** A root binding that is only a hold on one modifier, with no chords under it. */
  private lone_modifier(key: string) {
    const next = modifiers.has(key) ? this.root.children.get(key) : undefined;
    return next && next.holds.length && !next.children.size ? next : undefined;
  }

  private hold_beside(identity: string, key: string, target: Node, details: InteractionDetails) {
    this.beside.set(identity, { key, node: target });
    for (const token of target.holds) { hold_input_token(token); input_token_interaction(token).enter(details); }
  }

  /** Length of the path up to and including the deepest held layer. */
  private layer_length(before = this.path.length) {
    for (let index = before - 1; index >= 0; index--) {
      if (this.path[index].down && this.held(this.path[index])) return index + 1;
    }
    return 0;
  }

  private exit(target: Node, reason: InteractionExitReason, original_event?: Event) {
    const { token, fire, holds } = target;
    if (token) {
      const ended = input_token_interaction(token).exit('press', reason, original_event);
      if (ended && reason === 'completed' && fire === 'release') {
        flash_input_token(token);
        token.on_close();
      }
    }
    for (const hold of holds) { if (reason !== 'unregistered') flash_input_token(hold); input_token_interaction(hold).exit('press', reason, original_event); }
  }

  /** Remove steps from `length` on, innermost first. The path changes before any callback runs. */
  private truncate(length: number, reason: InteractionExitReason, original_event?: Event) {
    const removed = this.path.slice(length).reverse();
    if (!removed.length) return;
    this.path = this.path.slice(0, length);
    this.publish();
    for (const step of removed) this.exit(step.node, reason, original_event);
  }

  private release(index: number, event: KeyEvent) {
    const step = this.path[index];
    step.down = false;
    // The last key of a binding returns to the innermost layer still held, so ⌘C can repeat.
    if (step.node.token) this.truncate(this.layer_length(index), 'completed', event.original_event);
    else if (this.held(step)) this.truncate(index, 'completed', event.original_event);
  }

  /** macOS never sends the keyup of a key released while Command is held. */
  private release_swallowed(event: KeyEvent) {
    const command = this.path.findIndex((step) => step.down && step.key === 'meta');
    for (let index = this.path.length - 1; index > command; index--) {
      const step = this.path[index];
      if (step?.down && !modifiers.has(step.key)) this.release(index, event);
    }
  }

  private command_held(event: KeyEvent) {
    return this.platform === 'mac' && event.source !== 'virtual' && this.path.some((step) => step.down && step.key === 'meta');
  }

  /** An unmatched modifier blocks chords; Shift alone still allows capitals in plain sequences. */
  private blocked(key: string) {
    const outside = [...this.stray.values(), ...[...this.beside.values()].map((step) => step.key).filter((held) => modifiers.has(held))];
    for (const stray of outside) {
      if (stray !== 'shift' || modifiers.has(key) || this.path.some((step) => modifiers.has(step.key))) return true;
    }
    return false;
  }

  keydown(event: KeyEvent): boolean {
    const key = normalize_event_key(event.key);
    const identity = event.code || key;
    if (this.beside.has(identity)) return true;
    if (event.repeat) return this.path.some((step) => step.down && step.identity === identity);
    if (!modifiers.has(key) && this.command_held(event)) this.release_swallowed(event);
    if (this.path.some((step) => step.down && step.identity === identity)) return true;
    if (this.stray.has(identity)) return false;
    const details = { source: event.source ?? 'keyboard', key: event.key, code: event.code, original_event: event.original_event } as const;
    // After another modifier it is part of a chord (⌘⇧Z). A virtual modifier latches, so it cannot be held.
    const lone = event.source === 'virtual' || this.blocked(key) || this.path.some((step) => modifiers.has(step.key)) ? undefined : this.lone_modifier(key);
    if (lone) { this.hold_beside(identity, key, lone, details); return true; }
    let next = this.blocked(key) ? undefined : this.cursor.children.get(key);
    if (!next && !this.blocked(key)) {
      // A mismatch drops chain progress but keeps held layers; unbound keys pass through to the page.
      this.truncate(this.layer_length(), 'reset', event.original_event);
      next = this.cursor.children.get(key);
    }
    if (!next && !this.blocked(key) && this.path.length && this.path.every((step) => step.down && this.plain_hold(step.key) === step.node)) {
      const hold = this.plain_hold(key);
      if (hold) {
        this.hold_beside(identity, key, hold, details);
        return true;
      }
    }
    if (!next) {
      if (modifiers.has(key)) this.stray.set(identity, key);
      return false;
    }
    this.path = [...this.path, { key, identity, node: next, down: true, latched: event.source === 'virtual' }];
    this.publish();
    for (const hold of next.holds) input_token_interaction(hold).enter(details);
    const token = next.token;
    if (token) {
      input_token_interaction(token).enter(details);
      if (next.fire === 'press' && this.cursor === next) {
        flash_input_token(token);
        token.on_close();
      }
    }
    return true;
  }

  keyup(event: KeyEvent): boolean {
    const key = normalize_event_key(event.key);
    const identity = event.code || key;
    if (this.stray.delete(identity)) return false;
    const beside = this.beside.get(identity);
    if (beside) {
      this.beside.delete(identity);
      this.exit(beside.node, 'completed', event.original_event);
      return true;
    }
    let released = false;
    // Releasing Command releases the keys held with it, whose own keyup never arrives on macOS.
    if (key === 'meta' && this.command_held(event)) {
      const before = this.path.length;
      this.release_swallowed(event);
      released = this.path.length !== before;
    }
    const index = this.path.findIndex((step) => step.down && step.identity === identity);
    if (index < 0) return released;
    this.release(index, event);
    return true;
  }
}

export const static_input = new StaticInputManager(reserve_input_keys);
