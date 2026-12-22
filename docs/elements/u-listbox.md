---
title: u-listbox
---
<script setup>
import { data } from '../filesize.data.ts'
</script>
<style>
  .demo-view label[for] { display: block; font-weight: bold }
</style>

# &lt;u-listbox&gt; <mark data-badge="ARIA"></mark>
`<u-listbox>` is not a native HTML element, but uses native checkboxes and radios to follow [ARIA authoring practices for listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/) and [combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/). It lets you pick one or more options, optionally filter with `<input>` and optionally render in popover.

**Quick intro:**
- Use `<u-listbox>` around a `<ul>` with `<li>`
- Use `<a>` or `<label><input type="radio | checkbox">` as options inside `<li>`
- Use `[data-activedescendant]` selector to [style active option](#styling-the-options)
- Use `data-nofilter` to do the filtering yourself, i.e. when loading options from an API
- Optionally use nested `<ul>` to group options
- Optionally use `<input aria-controls="LISTBOX-ID">` to let users filter the options
- Optionally place `<u-listbox>` and `<input>` in a `popover`
- Optionally use `<button aria-controls="LISTBOX-ID">` to toggle `popover`
- Optionally use `<u-listboxcontent>` inside button to show selected
- Optionally use `<u-listboxcontent>` before button to show selected as removable chips
- Optionally use `<output for="LISTBOX-ID">` to show a text when no options are shown
- **ARIA Authoring Practices Guide Docs:** [Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/) and [Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)

::: details Why `u-listbox` instead of `u-combobox`?

- **Simpler state:** `u-combobox` relied on `u-datalist`, which is based on the native `<datalist>` element and introduced state management issues.
- **Better performance:** Smaller file size and more efficient operation.
- **Progressive enhancement:** Works even without JavaScript.
- **Better framework compatibility:** Native form inputs makes integration with frameworks easier.
- **Improved accessibility:** Better screen reader experience by separate button and input.
- **Text selection:** Allows users to select and copy text from options.
- **More flexibility:** `u-listboxcontent` can be used independently, without `u-listbox`.
- **Rich visuals:** `u-listboxcontent` can display HTML of the currently selected item (like [selectedcontent](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/selectedcontent)), making it easier for users with reading difficulties.
:::

## Example

<Sandbox label="u-listbox code example" />
<pre hidden>
&lt;label for="my-button"&gt;Choose flavour of ice cream&lt;/label&gt;
&lt;u-listboxcontent id="my-chips"&gt;&lt;/u-listboxcontent&gt;
&lt;button type="button" id="my-button" popovertarget="my-popover" aria-controls="my-listbox"&gt;
  &lt;u-listboxcontent&gt;None selected&lt;/u-listboxcontent&gt;
&lt;/button&gt;
&lt;div popover id="my-popover"&gt;
  &lt;input type="search" aria-label="Filter flavours" aria-controls="my-listbox" /&gt;
  &lt;u-listbox id="my-listbox"&gt;
    &lt;ul&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="vanilla" /&gt; Vanilla&lt;/label&gt;&lt;/li&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="chocolate" /&gt; Chocolate&lt;/label&gt;&lt;/li&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="coconut" /&gt; Coconut&lt;/label&gt;&lt;/li&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="strawberries" /&gt; Strawberries&lt;/label&gt;&lt;/li&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="licorice" /&gt; Licorice&lt;/label&gt;&lt;/li&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="hazelnut" /&gt; Hazelnut&lt;/label&gt;&lt;/li&gt;
    &lt;/ul&gt;
  &lt;/u-listbox&gt;
  &lt;output for="my-listbox"&gt;No results&lt;/output&gt;
&lt;/div&gt;
&lt;style&gt;
  /* Styling just for example: */
  [data-activedescendant] { outline: 2px solid }
  u-listbox ::highlight(mark) { background-color: Mark; color: MarkText }
  [for="my-button"] { display: block; font-weight: bold }
  #my-button { border: 1px solid; border-radius: 5px; padding: 5px 10px }
  #my-chips data { border: 1px solid; border-radius: 5px; padding: 0 5px }
  #my-popover { border: 1px solid; inset: auto; margin: 0; padding: .5em; position-anchor: auto; inset-block-start: anchor(end); inset-inline-start: anchor(start); position-try-fallbacks: flip-block }
  #my-popover ul { list-style: none; margin: 0; padding: 0 }
  #my-popover label { cursor: pointer; display: block }
&lt;/style&gt;
</pre>

## Install <mark :data-badge="data['u-listbox']"></mark>

::: code-group

```bash [NPM]
npm add -S @u-elements/u-listbox
```

```bash [PNPM]
pnpm add -S @u-elements/u-listbox
```

```bash [Yarn]
yarn add @u-elements/u-listbox
```

```bash [Bun]
bun add -S @u-elements/u-listbox
```

```html [CDN]
<script type="module" src="https://unpkg.com/@u-elements/u-listbox@latest/dist/u-listbox.js"></script>
```
:::


## Attributes and props

### `<u-listbox>`

- **Attributes:** [all global HTML attributes](https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes) such as `id`, `class`, `data-`
  - `aria-label` optionally names the list of options. Defaults to [`--sr-options`](#screen-reader-texts)
  - `data-nofilter` turns off filtering, so you can show and hide options yourself, i.e. with results from an API
  - Can be placed inside a [popover](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/popover)
- **DOM interface:** `UHTMLListboxElement` extends [`HTMLElement`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement)

### `<li>` options

- `<li>` is an option when its first child is one of these:
  - `<label>` with `<input type="checkbox">` to select multiple options
  - `<label>` with `<input type="radio">` to select one option
  - `<a>` if you want to navigate instead of select
- The text of the option is what users filter by. Add other words to match, i.e. a synonym, in a `<span hidden>` inside the `<label>`.

### `<input>` for filtering

- **Attributes:** [all `<input>` attributes](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input#attributes)
- `aria-controls` must be identical to `id` of associated `<u-listbox>`
- **Inside [popover](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/popover)** it is shown when the popover opens, and emptied when it closes
- **Outside [popover](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/popover)** it is always shown, and opens the popover when clicked or typed in

### `<button>` to toggle popover

- **Attributes:** [all `<button>` attributes](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button#attributes)
- `aria-controls` must be identical to `id` of associated `<u-listbox>`
- `popovertarget` must be identical to `id` of the [popover](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/popover)

### `<output>` to show text status

- **Attributes:** [all `<output>` attributes](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/output#attributes)
- `for` must be identical to `id` of associated `<u-listbox>`
- The text is shown and announced when no options are shown, i.e. "No results" or "Loading"

### `<u-listboxcontent>` to display selected

- **Attributes:** [all global HTML attributes](https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes) such as `id`, `class`, `data-`
- `aria-label` optionally names the list of items. Defaults to [`--sr-label`](#screen-reader-texts)
- **DOM interface:** `UHTMLListboxContentElement` extends [`HTMLElement`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement)
- **Placed inside `<button>`**: Shows copy of selected option or number of selected if several
- **Placed before `<button>` or  `<input>`**: Shows removable chips for each selected option
- **Placed elsewhere**: Can be used standalone to announce remmovals

## Events

No custom events beyond the [usual events supported by HTML elements](https://developer.mozilla.org/en-US/docs/Web/API/Element#events). Options are native checkboxes and radios, so listen for `change` to know when an option is selected:

```js
myListbox.addEventListener('change', (event) => {
  event.target // HTMLInputElement of the option
  event.target.checked // true if selected
  event.target.value // Value of the option
  myListbox.querySelectorAll('input:checked') // All selected options
})
```

Listen for `input` on the `<input>` to know what is typed, i.e. to load options from an API:

```js
myInput.addEventListener('input', () => {
  myInput.value // What is typed
})
```

## Styling

`<u-listbox>` renders as `display: block`, and is otherwise unstyled, and so are its children.

| Selector | Styles |
| --- | --- |
| `u-listbox [role="option"]` | Each option |
| `u-listbox [aria-selected="true"]` | Selected options |
| `u-listbox [data-activedescendant]` | The option active by keyboard |
| `u-listbox ::highlight(mark)` | Highlight typed |
| `u-listboxcontent [role="option"]` | Each removable item |
| `u-listboxcontent [role="option"]::after` | The remove `×`. Set `--x` to change the symbol |
| `u-listboxcontent [data-activedescendant]` | The item active by keyboard |
| `u-listboxcontent[data-count]` | When it shows the number of selected |

### Styling the options

Focus stays on the `<input>`, the `<button>` or the `<u-listbox>` during keyboard navigation. The active option gets a `data-activedescendant` attribute instead of focus, so style it to let keyboard users see where they are:

```css
u-listbox ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
u-listbox ul label,
u-listbox ul a {
  cursor: pointer;
  display: block; /* So the whole option is clickable */
}
u-listbox [data-activedescendant] {
  outline: 2px solid;
}
```

### Styling the popover

Browsers show a popover in the middle of the page, so you position it yourself with `position: absolute` or [CSS anchor positioning](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Anchor_positioning):

```css
[popover] {
  position: absolute; /* Below the button in browsers without anchor positioning, when placed right after it */
  inset: auto;
  margin: 0;
}
@supports (anchor-name: --a) {
  [popover] {
    position-anchor: auto;
    inset-block-start: anchor(end);
    inset-inline-start: anchor(start);
    position-try-fallbacks: flip-block;
  }
}
```

### Highlighting what is typed

What is typed in the `<input>` is highlighted in the options with the [CSS Custom Highlight API](https://developer.mozilla.org/en-US/docs/Web/API/CSS_Custom_Highlight_API). The highlight is named `mark`, and is visible when you style it. Use a space before `::highlight`, so it applies to the elements inside `<u-listbox>`:

```css
u-listbox ::highlight(mark) {
  background-color: Mark;
  color: MarkText;
}
```

### Screen reader texts

Screen reader texts are set through CSS custom properties. They inherit, so a translation can be set once for a page or a language, i.e. `:lang(nb) { --sr-hits: "treff" }`. Note that the texts must be quoted.

- `--sr-label` names the `<u-listbox>` and the `<u-listboxcontent>` with removable items. Defaults to `"options"` and `"selected"`
- `--sr-hit` and `--sr-hits` follow the number of options shown while typing. Defaults to `"hit"` and `"hits"`
- `--sr-selected` follows the number of selected options inside a `<button>`. Defaults to `"selected"`
- `--sr-found` announces where to find the removable items. Defaults to `"Navigate left to find"`
- `--sr-remove` announces ability to remove. Defaults to `"Press to remove"`
- `--sr-removed` prefixes announcements about removals. Defaults to `"Removed"`

## Example: Single select

Use radios to let users select one option. Use `checked` to preselect.

<Sandbox label="u-listbox single select example" />
<pre hidden>
&lt;label for="my-single-button"&gt;Choose flavour&lt;/label&gt;
&lt;button type="button" id="my-single-button" popovertarget="my-single-listbox" aria-controls="my-single-listbox"&gt;
  &lt;u-listboxcontent&gt;None selected&lt;/u-listboxcontent&gt;
&lt;/button&gt;
&lt;u-listbox popover id="my-single-listbox"&gt;
  &lt;ul&gt;
    &lt;li&gt;&lt;label&gt;&lt;input type="radio" name="my-single" value="vanilla" /&gt; Vanilla&lt;/label&gt;&lt;/li&gt;
    &lt;li&gt;&lt;label&gt;&lt;input type="radio" name="my-single" value="chocolate" checked /&gt; Chocolate&lt;/label&gt;&lt;/li&gt;
    &lt;li&gt;&lt;label&gt;&lt;input type="radio" name="my-single" value="coconut" /&gt; Coconut&lt;/label&gt;&lt;/li&gt;
    &lt;li&gt;&lt;label&gt;&lt;input type="radio" name="my-single" value="strawberry" /&gt; Strawberry&lt;/label&gt;&lt;/li&gt;
  &lt;/ul&gt;
&lt;/u-listbox&gt;
&lt;style&gt;
  /* Styling just for example: */
  [data-activedescendant] { outline: 2px solid }
  u-listbox ::highlight(mark) { background-color: Mark; color: MarkText }
  #my-single-button { border: 1px solid; border-radius: 5px; padding: 5px 10px }
  #my-single-listbox { border: 1px solid; inset: auto; margin: 0; padding: .5em; position-anchor: auto; inset-block-start: anchor(end); inset-inline-start: anchor(start); position-try-fallbacks: flip-block }
  #my-single-listbox ul { list-style: none; margin: 0; padding: 0 }
  #my-single-listbox label { cursor: pointer; display: block }
&lt;/style&gt;
</pre>

## Example: Without popover

Leave out `popover` and the `<button>` to always show the options.

<Sandbox label="u-listbox without popover example" />
<pre hidden>
&lt;label for="my-inline-input"&gt;Choose flavours&lt;/label&gt;
&lt;input type="search" id="my-inline-input" aria-controls="my-inline-listbox" /&gt;
&lt;u-listbox id="my-inline-listbox"&gt;
  &lt;ul&gt;
    &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="vanilla" /&gt; Vanilla&lt;/label&gt;&lt;/li&gt;
    &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="chocolate" /&gt; Chocolate&lt;/label&gt;&lt;/li&gt;
    &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="coconut" /&gt; Coconut&lt;/label&gt;&lt;/li&gt;
    &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="strawberry" /&gt; Strawberry&lt;/label&gt;&lt;/li&gt;
  &lt;/ul&gt;
&lt;/u-listbox&gt;
&lt;output for="my-inline-listbox"&gt;No results&lt;/output&gt;
&lt;style&gt;
  /* Styling just for example: */
  [data-activedescendant] { outline: 2px solid }
  u-listbox ::highlight(mark) { background-color: Mark; color: MarkText }
  #my-inline-listbox ul { list-style: none; margin: 0; padding: 0 }
  #my-inline-listbox label { cursor: pointer; display: block }
&lt;/style&gt;
</pre>

## Example: Input outside popover

Place the `<input>` outside the popover to always show it. Use an empty `<u-listboxcontent>` before the `<input>` to show selected options as removable items.

<Sandbox label="u-listbox input outside popover example" />
<pre hidden>
&lt;label for="my-outside-input"&gt;Choose flavours&lt;/label&gt;
&lt;u-listboxcontent id="my-outside-content"&gt;&lt;/u-listboxcontent&gt;
&lt;input type="search" id="my-outside-input" aria-controls="my-outside-listbox" /&gt;
&lt;u-listbox popover id="my-outside-listbox"&gt;
  &lt;ul&gt;
    &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="vanilla" checked /&gt; Vanilla&lt;/label&gt;&lt;/li&gt;
    &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="chocolate" /&gt; Chocolate&lt;/label&gt;&lt;/li&gt;
    &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="coconut" /&gt; Coconut&lt;/label&gt;&lt;/li&gt;
    &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="strawberry" /&gt; Strawberry&lt;/label&gt;&lt;/li&gt;
  &lt;/ul&gt;
&lt;/u-listbox&gt;
&lt;style&gt;
  /* Styling just for example: */
  [data-activedescendant] { outline: 2px solid }
  u-listbox ::highlight(mark) { background-color: Mark; color: MarkText }
  #my-outside-content data { border: 1px solid; border-radius: 5px; padding: 0 5px }
  #my-outside-listbox { border: 1px solid; inset: auto; margin: 0; padding: .5em; position-anchor: auto; inset-block-start: anchor(end); inset-inline-start: anchor(start); position-try-fallbacks: flip-block }
  #my-outside-listbox ul { list-style: none; margin: 0; padding: 0 }
  #my-outside-listbox label { cursor: pointer; display: block }
&lt;/style&gt;
</pre>

## Example: Groups

Use a nested `<ul>` to group options. The element before it is the heading of the group.

<Sandbox label="u-listbox groups example" />
<pre hidden>
&lt;label for="my-groups-button"&gt;Choose flavour&lt;/label&gt;
&lt;button type="button" id="my-groups-button" popovertarget="my-groups-popover" aria-controls="my-groups-listbox"&gt;
  &lt;u-listboxcontent&gt;None selected&lt;/u-listboxcontent&gt;
&lt;/button&gt;
&lt;div popover id="my-groups-popover"&gt;
  &lt;input type="search" aria-label="Filter flavours" aria-controls="my-groups-listbox" /&gt;
  &lt;u-listbox id="my-groups-listbox"&gt;
    &lt;ul&gt;
      &lt;li&gt;
        &lt;strong&gt;Fruity&lt;/strong&gt;
        &lt;ul&gt;
          &lt;li&gt;&lt;label&gt;&lt;input type="radio" name="my-groups" value="strawberry" /&gt; Strawberry&lt;/label&gt;&lt;/li&gt;
          &lt;li&gt;&lt;label&gt;&lt;input type="radio" name="my-groups" value="mango" /&gt; Mango&lt;/label&gt;&lt;/li&gt;
        &lt;/ul&gt;
      &lt;/li&gt;
      &lt;li&gt;
        &lt;strong&gt;Nutty&lt;/strong&gt;
        &lt;ul&gt;
          &lt;li&gt;&lt;label&gt;&lt;input type="radio" name="my-groups" value="hazelnut" /&gt; Hazelnut&lt;/label&gt;&lt;/li&gt;
          &lt;li&gt;&lt;label&gt;&lt;input type="radio" name="my-groups" value="pistachio" /&gt; Pistachio&lt;/label&gt;&lt;/li&gt;
        &lt;/ul&gt;
      &lt;/li&gt;
    &lt;/ul&gt;
  &lt;/u-listbox&gt;
  &lt;output for="my-groups-listbox"&gt;No results&lt;/output&gt;
&lt;/div&gt;
&lt;style&gt;
  /* Styling just for example: */
  [data-activedescendant] { outline: 2px solid }
  u-listbox ::highlight(mark) { background-color: Mark; color: MarkText }
  #my-groups-button { border: 1px solid; border-radius: 5px; padding: 5px 10px }
  #my-groups-popover { border: 1px solid; inset: auto; margin: 0; padding: .5em; position-anchor: auto; inset-block-start: anchor(end); inset-inline-start: anchor(start); position-try-fallbacks: flip-block }
  #my-groups-popover ul { list-style: none; margin: 0; padding: 0 }
  #my-groups-popover label { cursor: pointer; display: block }
&lt;/style&gt;
</pre>

## Example: Links

Use `<a>` instead of `<label>` to let users navigate, i.e. to search results. Place the `<input>` in a `<form>` if Enter should search for what is typed.

<Sandbox label="u-listbox links example" />
<pre hidden>
&lt;label for="my-links-input"&gt;Search elements&lt;/label&gt;
&lt;input type="search" id="my-links-input" aria-controls="my-links-listbox" /&gt;
&lt;u-listbox popover id="my-links-listbox"&gt;
  &lt;ul&gt;
    &lt;li&gt;&lt;a href="https://u-elements.github.io/u-elements/elements/u-datalist"&gt;u-datalist&lt;/a&gt;&lt;/li&gt;
    &lt;li&gt;&lt;a href="https://u-elements.github.io/u-elements/elements/u-listbox"&gt;u-listbox&lt;/a&gt;&lt;/li&gt;
    &lt;li&gt;&lt;a href="https://u-elements.github.io/u-elements/elements/u-progress"&gt;u-progress&lt;/a&gt;&lt;/li&gt;
    &lt;li&gt;&lt;a href="https://u-elements.github.io/u-elements/elements/u-tabs"&gt;u-tabs&lt;/a&gt;&lt;/li&gt;
  &lt;/ul&gt;
&lt;/u-listbox&gt;
&lt;style&gt;
  /* Styling just for example: */
  [data-activedescendant] { outline: 2px solid }
  u-listbox ::highlight(mark) { background-color: Mark; color: MarkText }
  #my-links-listbox { border: 1px solid; inset: auto; margin: 0; padding: .5em; position-anchor: auto; inset-block-start: anchor(end); inset-inline-start: anchor(start); position-try-fallbacks: flip-block }
  #my-links-listbox ul { list-style: none; margin: 0; padding: 0 }
  #my-links-listbox a { display: block }
&lt;/style&gt;
</pre>

## Example: API results

Use `data-nofilter` and render the options yourself. Keep the selected options in the list, and set `hidden` on their `<li>` when they are not among the results.

<Sandbox label="u-listbox api example" />
<pre hidden>
&lt;label for="my-api-input"&gt;Search for recipes&lt;/label&gt;
&lt;u-listboxcontent id="my-api-content"&gt;&lt;/u-listboxcontent&gt;
&lt;input type="search" id="my-api-input" aria-controls="my-api-listbox" /&gt;
&lt;div popover id="my-api-popover"&gt;
  &lt;u-listbox id="my-api-listbox" data-nofilter&gt;
    &lt;ul&gt;&lt;/ul&gt;
  &lt;/u-listbox&gt;
  &lt;output for="my-api-listbox"&gt;Type to search&lt;/output&gt;
&lt;/div&gt;
&lt;script type="module"&gt;
  const input = document.getElementById('my-api-input');
  const list = document.querySelector('#my-api-listbox ul');
  const output = document.querySelector('output[for="my-api-listbox"]');
  let debounceTimer; // Debounce so we do not spam API

  const createOption = ({ id, name }) =&gt; {
    const li = document.createElement('li');
    const label = li.appendChild(document.createElement('label'));
    const checkbox = Object.assign(document.createElement('input'), { type: 'checkbox', name: 'recipe', value: id });
    label.append(checkbox, ` ${name}`);
    return li;
  };

  input.addEventListener('input', () =&gt; {
    const query = input.value.trim();

    // Keep selected options, but hide them until they are among the results
    for (const li of [...list.children]) {
      if (li.querySelector(':checked')) li.hidden = true;
      else li.remove();
    }
    output.textContent = query ? 'Loading' : 'Type to search';
    clearTimeout(debounceTimer);

    if (query) debounceTimer = setTimeout(async () =&gt; {
      const response = await fetch(`https://dummyjson.com/recipes/search?limit=10&amp;q=${encodeURIComponent(query)}`);
      const { recipes } = await response.json();
      if (query !== input.value.trim()) return; // User has typed more while loading

      for (const recipe of recipes) {
        const selected = list.querySelector(`li:has([value="${recipe.id}"])`);
        if (selected) selected.hidden = false;
        else list.append(createOption(recipe));
      }
      output.textContent = 'No results';
    }, 600);
  });
&lt;/script&gt;
&lt;style&gt;
  /* Styling just for example: */
  [data-activedescendant] { outline: 2px solid }
  u-listbox ::highlight(mark) { background-color: Mark; color: MarkText }
  #my-api-content data { border: 1px solid; border-radius: 5px; padding: 0 5px }
  #my-api-popover { border: 1px solid; inset: auto; margin: 0; padding: .5em; position-anchor: auto; inset-block-start: anchor(end); inset-inline-start: anchor(start); position-try-fallbacks: flip-block }
  #my-api-popover ul { list-style: none; margin: 0; padding: 0 }
  #my-api-popover label { cursor: pointer; display: block }
&lt;/style&gt;
</pre>

## Example: Form

The options are native checkboxes and radios, so a `<form>` submits and resets them like normal.

<Sandbox label="u-listbox form example" />
<pre hidden>
&lt;form id="my-form"&gt;
  &lt;u-listbox aria-label="Choose flavours"&gt;
    &lt;ul&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="vanilla" checked /&gt; Vanilla&lt;/label&gt;&lt;/li&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="chocolate" /&gt; Chocolate&lt;/label&gt;&lt;/li&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="flavour" value="coconut" /&gt; Coconut&lt;/label&gt;&lt;/li&gt;
    &lt;/ul&gt;
  &lt;/u-listbox&gt;
  &lt;button type="submit"&gt;Submit&lt;/button&gt;
  &lt;button type="reset"&gt;Reset&lt;/button&gt;
  &lt;samp&gt;&lt;/samp&gt;
&lt;/form&gt;
&lt;script type="module"&gt;
  const form = document.getElementById('my-form');

  form.addEventListener('submit', (event) =&gt; {
    event.preventDefault();
    form.querySelector('samp').textContent = new URLSearchParams(new FormData(form)).toString();
  });
&lt;/script&gt;
&lt;style&gt;
  /* Styling just for example: */
  [data-activedescendant] { outline: 2px solid }
  u-listbox ::highlight(mark) { background-color: Mark; color: MarkText }
  #my-form ul { list-style: none; margin: 0; padding: 0 }
  #my-form label { cursor: pointer; display: block }
  #my-form button { border: 1px solid; border-radius: 5px; padding: 5px 10px }
&lt;/style&gt;
</pre>

## Example: u-listboxcontent alone

Without a `<u-listbox>`, the children of `<u-listboxcontent>` are the removable items, i.e. to show active filters. Remove the item yourself on `click`.

<Sandbox label="u-listboxcontent alone example" />
<pre hidden>
&lt;u-listboxcontent id="my-alone-content" aria-label="Active filters"&gt;
  &lt;data value="vanilla"&gt;Vanilla&lt;/data&gt;
  &lt;data value="chocolate"&gt;Chocolate&lt;/data&gt;
  &lt;data value="coconut"&gt;Coconut&lt;/data&gt;
&lt;/u-listboxcontent&gt;
&lt;script type="module"&gt;
  const content = document.getElementById('my-alone-content');

  content.addEventListener('click', (event) =&gt; {
    event.target.closest('data')?.remove();
  });
&lt;/script&gt;
&lt;style&gt;
  /* Styling just for example: */
  [data-activedescendant] { outline: 2px solid }
  #my-alone-content data { border: 1px solid; border-radius: 5px; padding: 0 5px }
&lt;/style&gt;
</pre>

## Example: Norwegian

<Sandbox label="u-listbox language example" lang="no" />
<pre hidden>
&lt;label for="my-norwegian-button"&gt;Velg smaker&lt;/label&gt;
&lt;u-listboxcontent id="my-norwegian-content"&gt;&lt;/u-listboxcontent&gt;
&lt;button type="button" id="my-norwegian-button" popovertarget="my-norwegian-popover" aria-controls="my-norwegian-listbox"&gt;
  &lt;u-listboxcontent&gt;Ingen valgt&lt;/u-listboxcontent&gt;
&lt;/button&gt;
&lt;div popover id="my-norwegian-popover"&gt;
  &lt;input type="search" aria-label="Filtrer smaker" aria-controls="my-norwegian-listbox" /&gt;
  &lt;u-listbox id="my-norwegian-listbox"&gt;
    &lt;ul&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="smak" value="vanilla" /&gt; Vanilje&lt;/label&gt;&lt;/li&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="smak" value="chocolate" /&gt; Sjokolade&lt;/label&gt;&lt;/li&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="smak" value="coconut" /&gt; Kokos&lt;/label&gt;&lt;/li&gt;
      &lt;li&gt;&lt;label&gt;&lt;input type="checkbox" name="smak" value="strawberry" /&gt; Jordbær&lt;/label&gt;&lt;/li&gt;
    &lt;/ul&gt;
  &lt;/u-listbox&gt;
  &lt;output for="my-norwegian-listbox"&gt;Ingen treff&lt;/output&gt;
&lt;/div&gt;
&lt;style&gt;
  /* Screen reader texts inherit, so set them on :root or :lang() to translate a whole page */
  :lang(no) {
    --sr-found: "Naviger til venstre for å finne";
    --sr-hit: "treff";
    --sr-hits: "treff";
    --sr-remove: "Trykk for å fjerne";
    --sr-removed: "Fjernet";
    --sr-selected: "valgt";
  }
  u-listbox:lang(no) { --sr-label: "Valg" }
  u-listboxcontent:lang(no) { --sr-label: "Valgte" }
  /* Styling just for example: */
  [data-activedescendant] { outline: 2px solid }
  u-listbox ::highlight(mark) { background-color: Mark; color: MarkText }
  #my-norwegian-button { border: 1px solid; border-radius: 5px; padding: 5px 10px }
  #my-norwegian-content data { border: 1px solid; border-radius: 5px; padding: 0 5px }
  #my-norwegian-popover { border: 1px solid; inset: auto; margin: 0; padding: .5em; position-anchor: auto; inset-block-start: anchor(end); inset-inline-start: anchor(start); position-try-fallbacks: flip-block }
  #my-norwegian-popover ul { list-style: none; margin: 0; padding: 0 }
  #my-norwegian-popover label { cursor: pointer; display: block }
&lt;/style&gt;
</pre>

## Example: React controlled render

Render `checked` from your own state, and update it on `change`, like for any controlled checkbox. Use `defaultChecked` instead if you only want to preselect. Import `@u-elements/u-listbox` before your framework renders the options.

```jsx
const [values, setValues] = useState(['chocolate']);
const onChange = ({ target }) =>
  setValues(target.checked ? [...values, target.value] : values.filter((v) => v !== target.value));

<u-listbox>
  <ul>
    <li><label><input type="checkbox" value="vanilla" checked={values.includes('vanilla')} onChange={onChange} /> Vanilla</label></li>
    <li><label><input type="checkbox" value="chocolate" checked={values.includes('chocolate')} onChange={onChange} /> Chocolate</label></li>
  </ul>
</u-listbox>
```

## Server side rendering
You can server side render `<u-listbox>` by using [Declarative Shadow DOM](https://web.dev/articles/declarative-shadow-dom).

::: details Declarative Shadow DOM

Styling and markup needed is exported as `UHTMLListboxShadowRoot` and `UHTMLListboxContentShadowRoot`. Example:

```TS
import { UHTMLListboxShadowRoot, UHTMLListboxContentShadowRoot } from '@u-elements/u-listbox';

const renderToStaticMarkup = (options: string) =>
  `<button type="button" popovertarget="my-ssr-listbox" aria-controls="my-ssr-listbox" aria-label="Choose flavour">
    <u-listboxcontent>
      ${UHTMLListboxContentShadowRoot}
      None selected
    </u-listboxcontent>
  </button>
  <u-listbox popover id="my-ssr-listbox">
    ${UHTMLListboxShadowRoot}
    <ul>${options}</ul>
  </u-listbox>`
```
:::

::: details Hydrating attributes

Attributes are dynamically added in the browser, so the client DOM will differ from the server markup. Use `suppressHydrationWarning` in React, `data-allow-mismatch="attribute"` in Vue, or similar for your framework on these elements, to avoid hydration warnings.
:::

::: details Hydrating `<u-listboxcontent>` with placeholder

`<u-listboxcontent>` also adds a `<data>` element for each selected option, which needs its own handling in some frameworks:

- **Solid and Angular:** Nothing needed
- **Vue:** Use `data-allow-mismatch` without a value on `<u-listboxcontent>`
- **React and Preact:** Leave the content to the element with `dangerouslySetInnerHTML`, with your placeholder as the HTML, or an empty string:

```jsx
<u-listboxcontent suppressHydrationWarning dangerouslySetInnerHTML={{ __html: 'Choose flavours' }} />
```

- **Svelte:** Render the element with `{@html}` when its content is from an expression, with content you trust:

```svelte
<button popovertarget="my-listbox" aria-controls="my-listbox">
  {@html `<u-listboxcontent>${placeholder}</u-listboxcontent>`}
</button>
```

- **Qwik:** Render what is in the `<button>` with `dangerouslySetInnerHTML`, with content you trust:

```jsx
<button popovertarget="my-listbox" aria-controls="my-listbox" dangerouslySetInnerHTML={`<u-listboxcontent>${placeholder}</u-listboxcontent>`} />
```
:::

## Accessibility

| Screen reader | `<u-listbox>` |
| --- | --- |
| VoiceOver (Mac) + Chrome | :white_check_mark: |
| VoiceOver (Mac) + Edge | :white_check_mark: |
| VoiceOver (Mac) + Firefox | :white_check_mark: |
| VoiceOver (Mac) + Safari | :white_check_mark: |
| VoiceOver (iOS) + Safari | :white_check_mark: |
| Jaws (PC) + Chrome | :white_check_mark: |
| Jaws (PC) + Edge | :white_check_mark: |
| Jaws (PC) + Firefox | :white_check_mark: |
| NVDA (PC) + Chrome | :white_check_mark: |
| NVDA (PC) + Edge | :white_check_mark: |
| NVDA (PC) + Firefox | :white_check_mark: |
| Narrator (PC) + Chrome | :white_check_mark: |
| Narrator (PC) + Edge | :white_check_mark: |
| Narrator (PC) + Firefox | :white_check_mark: |
| TalkBack (Android) + Chrome | :white_check_mark: |
| TalkBack (Android) + Firefox | :white_check_mark: |
| TalkBack (Android) + Samsung Internet | :white_check_mark: |

### Keyboard

| Key | What it does |
| --- | --- |
| Arrow down and arrow up | Opens the popover, or moves to the next or previous option |
| Page up and page down | Moves to the first or last option |
| Home and End | Moves to the first or last option, when there is no `<input>` |
| Enter | Opens the popover, or picks the active option. In an `<input>` outside the popover, Enter submits the form when no option is active |
| Space | Like Enter, but is text in the `<input>` when no option is active |
| Escape | Closes the popover |
| Tab | Moves focus on, and closes the popover |
| Typing | Filters the options in the `<input>`. Without an `<input>`, it moves to the next option starting with what is typed |
| Arrow left and arrow right | Moves between the removable items in `<u-listboxcontent>` |
| Backspace and Delete | Removes the active item in `<u-listboxcontent>`, and so does Enter and Space |

## Specifications

- DOM interface: [HTMLElement](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement)
- ARIA Authoring Practices: [Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)
- ARIA Authoring Practices: [Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)
- HTML Standard: [The popover attribute](https://html.spec.whatwg.org/multipage/popover.html#the-popover-attribute)

### Changelog

- **0.0.1:** Beta release