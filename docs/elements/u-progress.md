---
title: u-progress
---
<script setup>
import { data } from '../filesize.data.ts'
</script>

# &lt;u-progress&gt; <mark data-badge="HTML"></mark>
`<u-progress>` lets you indicatate the amount of completed work, typically displayed as a progress bar.

**Quick intro:**
- Use the `max` attribute to change the amount of total work to be done
- Use the `value` attribute to change the amount of completed work
- Remove the `value` attribute to change to indeterminate/unknown amount of work
- **MDN Web Docs:** [&lt;progress&gt;](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/progress) ([HTMLProgressElement](https://developer.mozilla.org/en-US/docs/Web/API/HTMLProgressElement))

## Example
<Sandbox label="u-progress code example" />
<pre hidden>
&lt;u-progress aria-label="Loading" value="7.5" max="10"&gt;&lt;/u-progress&gt;
&lt;br&gt;
&lt;u-progress aria-label="Loading"&gt;&lt;/u-progress&gt;
</pre>

## Install <mark :data-badge="data['u-progress']"></mark>

::: code-group

```bash [NPM]
npm add -S @u-elements/u-progress
```

```bash [PNPM]
pnpm add -S @u-elements/u-progress
```

```bash [Yarn]
yarn add @u-elements/u-progress
```

```bash [Bun]
bun add -S @u-elements/u-progress
```

```html [CDN]
<script type="module" src="https://unpkg.com/@u-elements/u-progress@latest/dist/u-progress.js"></script>
```
:::

## Attributes and props

### `<u-progress>`

- **Attributes:** [all global HTML attributes](https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes) such as `id`, `class`, `data-`
  - `max` can contain amount of total work to be done. Must be a valid number greater than 0. Defaults to 1.
  - `value` can contain amount of completed work. If present, `value` must be a valid number between 0 and `max`. If there is no `value` attribute, the progress bar is indeterminate; indicating work is being done, but withouth knowing of how long it will take.
- **DOM interface:** [`HTMLProgressElement`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLProgressElement)
  - `HTMLProgressElement.max` returns `number` reflecting `max` attribute
  - `HTMLProgressElement.position` returns `number` between 0 and 1 reflecting the calculation `value / max`
  - `HTMLProgressElement.value` returns `number` reflecting `value` value attribute
  - `HTMLProgressElement.labels` returns `NodeListOf<HTMLLabelElement>`

::: warning Using Preact?
Setting the `value` property to `null` does not remove the `value` attribute in Preact. Remove through a `ref` instead: `ref={(el) => value === null && el?.removeAttribute("value")}`
:::

## Styling

### Styling the value bar
Currently, there are no standardized pseudo-element selectors specifically designated for `<progress>` elements (all existing selectors include a `::-vendor-` prefix). Consequently, `<u-progress>` simply renders its value bar using a `::before` pseudo-element:

<Sandbox label="u-progress styled example" />
<pre hidden>
&lt;u-progress aria-label="Loading" class="my-progress" value="6" max="10"&gt;&lt;/u-progress&gt;
&lt;style&gt;
  /* Styling just for example: */
  .my-progress {
    border-radius: 9em;
    border: 1px solid gray;
    background: gainsboro;
  }
  .my-progress::before {
    background: tomato;
  }
&lt;/style&gt;
</pre>

### Styling the indeterminate state
Replicating the native CSS pseudo-class [`:indeterminate`](https://developer.mozilla.org/en-US/docs/Web/CSS/:indeterminate) is not possible. Instead, use the selector `:not([value])`, which is functionally identical, and compatible with both `<u-progress>` and native `<progress>`. Example:
```css
.my-progress:not([value]) {
  /* Your indeterminate styling here */
}
```

## Labeling

In most cases you should provide an accessible label when using `<u-progress>`. While you can use the standard ARIA labelling attributes `aria-labelledby` or `aria-label`, when using `<u-progress>` you can alternatively use the `<label>` element.

<!--## Describing a loading region
If the `<u-progress>` element is describing the loading progress of a region on your page, use `aria-describedby="my-progress-id"` to point to the `<u-progress id="my-progress-id">`, and set `aria-busy="true"` on the region that is loading. Removing the `aria-busy` attribute when it has finished loading.-->

## Server side rendering
You can server side render `<u-progress>` by using [Declarative Shadow DOM](https://web.dev/articles/declarative-shadow-dom).
Styling and markup needed is exported as `UHTMLProgressShadowRoot`. Example:

 ```TS
import { UHTMLProgressShadowRoot } from '@u-elements/u-progress';

const renderToStaticMarkup = (value?: number, max?: number) =>
  `<u-progress
    ${value ? ` value="${value}"` : ''}
    ${max ? ` max="${max}"` : ''}
  >
    ${UHTMLProgressShadowRoot}
  </u-progress>`
```

**Hydration:** Attributes are dynamically added in the browser, so the client DOM will differ from the server markup. Use `suppressHydrationWarning` in React, `data-allow-mismatch="attribute"` in Vue, or similar for your framework on these elements, to avoid hydration warnings.

## Accessibility

| Screen reader | `<progress>` | `<u-progress>` |
| --- | --- | --- |
| VoiceOver (Mac) + Chrome | :white_check_mark: | :white_check_mark: |
| VoiceOver (Mac) + Edge | :white_check_mark: | :white_check_mark: |
| VoiceOver (Mac) + Firefox | :white_check_mark: | :white_check_mark: |
| VoiceOver (Mac) + Safari | :white_check_mark: | :white_check_mark: |
| VoiceOver (iOS) + Chrome | :x: Does not announce value | :white_check_mark: |
| VoiceOver (iOS) + Safari | :x: Announces value, but not related max | :white_check_mark: |
| Jaws (PC) + Chrome | :x: Announces value, but not related max | :white_check_mark: |
| Jaws (PC) + Edge | :x: Announces value, but not related max | :white_check_mark: |
| Jaws (PC) + Firefox | :white_check_mark: | :white_check_mark: |
| NVDA (PC) + Chrome | :x: Announces value, but not related max | :white_check_mark: |
| NVDA (PC) + Edge | :x: Announces value, but not related max | :white_check_mark: |
| NVDA (PC) + Firefox | :white_check_mark: | :white_check_mark: |
| Narrator (PC) + Chrome | :white_check_mark: | :white_check_mark: |
| Narrator (PC) + Edge | :white_check_mark: | :white_check_mark: |
| Narrator (PC) + Firefox | :white_check_mark: | :white_check_mark: |
| TalkBack (Android) + Chrome | :x: Announces value, but not related max | :white_check_mark: |
| TalkBack (Android) + Firefox | :x: Announces value, but not related max | :white_check_mark: |
| TalkBack (Android) + Samsung Internet | :x: Announces value, but not related max | :white_check_mark: |

## Specifications

- DOM interface: [HTMLProgressElement](https://developer.mozilla.org/en-US/docs/Web/API/HTMLProgressElement)
- HTML Standard: [The &lt;progress&gt; element](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-progress-element)

## Changelog

- **1.1.2:** Not announcing "(0%)" on iOS when indeterminate, as the progress is then not known
- **1.1.1:** Not writing redundant `aria-valuenow`, `aria-valuemin` and `aria-valuemax` when iOS does not properly support `role="progress"`
- **1.1.0:** Framework compatibility:
  - Setting `value` or `max` properties to `null` or `undefined` removes the attribute, like frameworks expect for a native element (i.e. `value={undefined}` for indeterminate)
  - Better handling of `aria-labelledby` and `aria-label` written by the consumer
  - `aria-labelledby` takes precedence over `aria-label`, then `<label>`, like the accessible name computation
  - `aria-labelledby` is replaced by a reference to the element itself instead of removed, so removing it later falls back to `aria-label` or `<label>`
  - Label is re-synced after framework-rendering, as `<label for>` or `aria-labelledby` references may be available async (i.e. Angular and Qwik)
  - `id` is observed, so a `<label for>` matching an `id` written after connect is found
  - Framework typings for Qwik 1, Qwik 2 and Preact 11 uses `HTMLElementTagNameMap`
- **1.0.1:** Use `attachInternals` when supported by the current browser and speed up attribute assignment
- **1.0.0:** Plays nice with strict CSP, and renders attributes in consistent order
- **0.0.7:** Uses `role="progress"` also in Firefox who now has sufficient support
- **0.0.6:** Enable declarative shadow root support and export `UHTMLProgressShadowRoot` for easier server side rendering