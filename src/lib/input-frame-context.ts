import { getContext, setContext } from 'svelte';
import { root_input_frame, type InputFrameController } from './input-frames.js';
const context = Symbol('keyflow-input-frame');
export const get_input_frame = (): InputFrameController => getContext(context) ?? root_input_frame;
export const provide_input_frame = (frame: InputFrameController) => setContext(context, frame);

const prefix = Symbol('keyflow-static-prefix');
const none = () => [] as readonly string[];
/** Keys of the enclosing HoldLayers, which static controls inside them are bound under. */
export const get_static_prefix = (): (() => readonly string[]) => getContext(prefix) ?? none;
export const provide_static_prefix = (keys: () => readonly string[]) => setContext(prefix, keys);
