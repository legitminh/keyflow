import { mount } from 'svelte';
import App from './App.svelte';
import ScrollFramesDemo from './ScrollFramesDemo.svelte';
import StaticDemo from './StaticDemo.svelte';
import TextDemo from './TextDemo.svelte';
import StackDemo from './StackDemo.svelte';
import FramesDemo from './FramesDemo.svelte';
import MixedDemo from './MixedDemo.svelte';
import InteractionDemo from './InteractionDemo.svelte';
import MenusDemo from './MenusDemo.svelte';
import ControlsDemo from './ControlsDemo.svelte';
import SlidersDemo from './SlidersDemo.svelte';
import ThemeDemo from './ThemeDemo.svelte';
import MustViewDemo from './MustViewDemo.svelte';
import GlideDemo from './GlideDemo.svelte';
import FontsDemo from './FontsDemo.svelte';
import HorizontalDemo from './HorizontalDemo.svelte';
import ViewportsDemo from './ViewportsDemo.svelte';
import RegressionsDemo from './RegressionsDemo.svelte';
import PanesDemo from './PanesDemo.svelte';
import TreeDemo from './TreeDemo.svelte';
import RepeatDemo from './RepeatDemo.svelte';
const component = window.location.pathname === '/scrollframes' ? ScrollFramesDemo
  : window.location.pathname === '/flow' ? App
  : window.location.pathname === '/stack' ? StackDemo
  : window.location.pathname === '/frames' ? FramesDemo
  : window.location.pathname === '/mixed' ? MixedDemo
  : window.location.pathname === '/menus' ? MenusDemo
  : window.location.pathname === '/interactions' ? InteractionDemo
  : window.location.pathname === '/controls' ? ControlsDemo
  : window.location.pathname === '/sliders' ? SlidersDemo
  : window.location.pathname === '/themes' ? ThemeDemo
  : window.location.pathname === '/mustview' ? MustViewDemo
  : window.location.pathname === '/glide' ? GlideDemo
  : window.location.pathname === '/fonts' ? FontsDemo
  : window.location.pathname === '/horizontal' ? HorizontalDemo
  : window.location.pathname === '/viewports' ? ViewportsDemo
  : window.location.pathname === '/regressions' ? RegressionsDemo
  : window.location.pathname === '/text' ? TextDemo
  : window.location.pathname === '/panes' ? PanesDemo
  : window.location.pathname === '/tree' ? TreeDemo
  : window.location.pathname === '/repeat' ? RepeatDemo
  : window.location.pathname === '/static' ? StaticDemo : StackDemo;
mount(component, { target: document.getElementById('app')! });
