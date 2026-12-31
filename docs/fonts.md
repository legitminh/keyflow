# Fonts

Keyflow uses two fonts, each chosen separately:

| Target | Used for | CSS custom property |
| --- | --- | --- |
| `text` | Regular text inside `Keyflow`: content, buttons, inputs, `TextBox` editors, and `body` when `styles.css` is imported | `--keyflow-text-font` |
| `keypath` | Keypaths (the shortcut labels in front of buttons) and virtual keyboard keycaps | `--keyflow-keypath-font` |

Both default to **Noto Sans**, which ships inside the package. Keyflow also ships **Noto Sans Mono**, for code and fixed-width text, and **Playpen Sans**, a playful handwriting face, for apps that want one. Any other font is brought by the client.

## The bundled default

`Keyflow` imports `@legitminh/keyflow/fonts/noto-sans.css`, which declares the `Noto Sans` family (variable weight 100–900). It is split by script (Latin, Latin Extended, Vietnamese, Cyrillic, Cyrillic Extended, Greek, Greek Extended) with `unicode-range`, so a page downloads only the scripts it shows; Latin text costs about 36 kB. Vite and SvelteKit bundle the files automatically. Pages that do not mount `Keyflow` can import the stylesheet themselves:

```ts
import '@legitminh/keyflow/fonts/noto-sans.css';
```

Digits share one width, so numbers do not move as they change, and `1ch` is the width of a digit. The files are the upright subsets of `@fontsource-variable/noto-sans` 5.3.1. The font is © 2022 The Noto Project Authors and licensed under the SIL Open Font License 1.1, included at `@legitminh/keyflow/fonts/noto-sans-OFL.txt`.

## The bundled monospaced font

`Keyflow` also imports `@legitminh/keyflow/fonts/noto-sans-mono.css`, which declares `Noto Sans Mono` (variable weight 100–900), split the same way. Nothing downloads until a page uses it. Use it for code through `var(--font-mono)`, or for a whole app, as every app had before 0.44.0:

```svelte
<script>
  import { Keyflow, mono_font_stack } from '@legitminh/keyflow';
</script>

<Keyflow options={{ fonts: { text: mono_font_stack, keypath: mono_font_stack } }}>
```

`mono_font_family` holds the family name alone. While Keyflow applies this font to a target it turns on the OpenType `zero` feature (slashed zero) through `--keyflow-text-features` / `--keyflow-keypath-features`. Other fonts set these to `normal` and keep their own zero; set them yourself to change the features, e.g. `--keyflow-text-features: "ss01"`.

The files are subset from Noto Sans Mono 2.014 in [google/fonts](https://github.com/google/fonts/tree/main/ofl/notosansmono) with every OpenType feature kept (`scripts/build-fonts.py noto-sans-mono …` rebuilds them; the `@fontsource` subsets drop features such as `zero`). The font is © 2022 The Noto Project Authors and licensed under the SIL Open Font License 1.1, included at `@legitminh/keyflow/fonts/OFL.txt` (`src/lib/fonts/OFL.txt`).

## The bundled playful font

`Keyflow` also imports `@legitminh/keyflow/fonts/playpen-sans.css`, which declares the `Playpen Sans` family (variable weight 100–800) split into Latin, Latin Extended and Vietnamese with `unicode-range`. It covers every Latin-script interface language, including Vietnamese in quốc ngữ and in siêw việt. Nothing downloads until a page uses the family; Latin text then costs about 210 kB, since the variable handwriting face carries contextual alternates.

Use it through `playful_font_stack`, `'Playpen Sans', system-ui, sans-serif`. Playpen Sans has no Chinese, so Chinese text falls through to the system's font, as do symbols it lacks:

```svelte
<script>
  import { Keyflow, playful_font_stack } from '@legitminh/keyflow';
</script>

<Keyflow options={{ fonts: { text: playful_font_stack } }}>
```

`playful_font_family` holds the family name alone. The files are subset from Playpen Sans 2.000 in [google/fonts](https://github.com/google/fonts/tree/main/ofl/playpensans) with every OpenType feature kept (`scripts/build-fonts.py playpen-sans …` rebuilds them). The font is © 2023 The Playpen Sans Project Authors and licensed under the SIL Open Font License 1.1, included at `@legitminh/keyflow/fonts/playpen-sans-OFL.txt`.

## Choosing fonts

A font choice (`KeyflowFont`) is one of:

- `null` / omitted: the bundled Noto Sans.
- A family name, such as `'Fira Code'` or a system font like `'Menlo'`: used when the page has it, falling back to Noto Sans, then `system-ui, sans-serif`. `'Noto Sans Mono'` is always available, and falls back to other monospaced fonts.
- A full CSS font-family list (anything with a comma or quote), used verbatim: `"'Iosevka', monospace"`.
- A `FontFile` `{ family, src, descriptors? }`, or an array of faces of one family: Keyflow registers the file with the browser's FontFace API, then uses it. `src` is a URL, a `url(...)`/`local(...)` source list, an `ArrayBuffer`/typed array, or a `Blob`/`File` (for example from `<input type="file">`).

Initial fonts go in the `Keyflow` options:

```svelte
<Keyflow options={{
  fonts: {
    text: 'Inter',
    keypath: { family: 'Berkeley Mono', src: '/fonts/berkeley-mono.woff2' }
  }
}}>
```

Change them at any time; the page updates immediately:

```ts
import { set_text_font, set_keypath_font, fonts } from '@legitminh/keyflow';

await set_text_font('Georgia');
await set_keypath_font(null);        // back to Noto Sans
fonts.text;                          // '"Georgia", \'Noto Sans\', system-ui, sans-serif'
```

`set_font(target, font)` is the general form. Each call resolves with the CSS font-family list now in effect. Names and stacks apply synchronously; font files apply once loaded, and if calls overlap the latest one wins. A file that cannot be decoded rejects and leaves the current font in place.

Font choices are saved as Keyflow preferences (`text_font` and `keypath_font` under the storage prefix), like the theme or grid size, and restored on start-up. The `fonts` option is only the default until the user chooses; `set_font(target, null)` saves the choice of Noto Sans. A name or stack is saved as written. A font file is saved by its family name: if the `fonts` option brings a file of that family it is loaded again, and otherwise the saved stack applies as soon as the page has the family again, so an app that keeps uploaded bytes (e.g. in IndexedDB) only has to `load_font` them on start-up.

`fonts` is reactive state (`$state`): `fonts.text` / `fonts.keypath` hold the CSS lists in effect, `fonts.text_family` / `fonts.keypath_family` hold the chosen family name (or `null` for the default or a verbatim stack).

Plain CSS also works, without the JavaScript API:

```css
:root { --keyflow-text-font: 'Inter', sans-serif; --keyflow-keypath-font: 'Iosevka', monospace; }
```

`set_font` writes these properties as inline styles on `<html>`, so they take precedence over stylesheet values once called. `--keyboard-font` still overrides the keycap font for a single `KeyboardDisplay`.

## User-uploaded fonts

```ts
import { load_font, unload_font, loaded_font_families, set_text_font } from '@legitminh/keyflow';

async function upload(file: File) {
  const family = await load_font({ family: file.name.replace(/\.[^.]+$/, ''), src: file });
  await set_text_font(family);
}

unload_font('My Font');      // removes its faces; a target using it returns to Noto Sans
loaded_font_families();      // families registered with load_font
```

Loading a family again replaces its earlier faces. Register several weights or styles at once with an array: `load_font([{ family: 'X', src: regular }, { family: 'X', src: bold, descriptors: { weight: '700' } }])`.

## System fonts

Fonts installed on the user's system need no file: pass the family name. To offer a list, `list_system_font_families()` uses the Local Font Access API (`window.queryLocalFonts`) where the browser supports it (Chromium, after a permission prompt; it must be called from a user gesture). It resolves `null` where it is unavailable or refused; apps in a native shell (Tauri, Electron, Capacitor) should list system fonts through the shell instead.

## Demo

`/fonts` in the demo switches each target, uploads a font file, applies it to text or keypaths, and deletes it.
