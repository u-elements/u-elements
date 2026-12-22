---
title: u-listbox
---

# &lt;u-listbox&gt; <mark data-badge="ARIA"></mark>
`<u-listbox>` is not a native HTML element, but follows [ARIA authoring practices for listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/) and [combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/). It lets you pick one or more options from a list, optionally filtered by an `<input>`, and shown in a popover or directly on the page. The options are native checkboxes and radios, so the form state is native, and everything works as plain HTML until JavaScript has loaded.

**Quick intro:**
- Use `<u-listbox>` around a `<ul>` with your options. The `<u-listbox>` itself is the listbox
- Use `<li><label><input type="checkbox"> Text</label></li>` as an option that can be picked along with others, and `type="radio"` for one that replaces the others
- Use `checked` on the `<input>` to select it, and `name` and `value` to submit it with a form, like any checkbox or radio
- Use an `<input aria-controls="">` pointing to the `id` of the `<u-listbox>` to let users filter the options - optional
- Use a `<button aria-controls="">` pointing to the `id` of the `<u-listbox>` to open the `popover` it is in, or that it is - optional
- Use a nested `<ul>` to group options, with its heading in an element right before it
- Use `<u-listboxcontent>` to show what is selected - inside the `<button>` as text, or right before the `<button>` or `<input>` as removable items
- Use `<output for="">` pointing to the `id` of the `<u-listbox>` to show a text when no options are showing - optional
- Use `data-nofilter` to do the filtering yourself, i.e. when loading options from an API
- Style the options yourself. You must style `[data-activedescendant]` to show which option is active, see [styling](#styling-the-options), and can style `::highlight(mark)` for what is typed
- **ARIA Authoring Practices Guide Docs:** [Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/) and [Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)

## Example

```html
<label for="my-country">Choose country</label>
<button type="button" id="my-country" popovertarget="my-popover" aria-controls="my-listbox">
  <u-listboxcontent></u-listboxcontent>
</button>
<div popover id="my-popover">
  <input type="search" aria-label="Filter countries" aria-controls="my-listbox" />
  <u-listbox id="my-listbox">
    <ul>
      <li><label><input type="radio" name="country" value="no" /> Norway</label></li>
      <li><label><input type="radio" name="country" value="se" /> Sweden</label></li>
      <li><label><input type="radio" name="country" value="dk" /> Denmark</label></li>
    </ul>
  </u-listbox>
  <output for="my-listbox">No results</output>
</div>
```

You write plain HTML, and `<u-listbox>` adds the rest: `role="listbox"` on itself, `role="option"` on each `<li>`, `role="combobox"` on the `<input>` and the `<button>`, and keyboard navigation between them.

**Without JavaScript:** Until `<u-listbox>` is defined, your markup is a list of native checkboxes or radios, in a native popover opened by a native button. Users can pick and submit, and what they pick is kept when `<u-listbox>` takes over. Only filtering, keyboard navigation between options and `<u-listboxcontent>` need JavaScript.

## The parts

Only `<u-listbox>`, the `<ul>` and its options are required. Add the other parts as you need them:

| Part | Found as | What it does |
| --- | --- | --- |
| `<u-listbox>` | | The listbox, and gets `role="listbox"` |
| `<ul>` | The `<ul>` inside `<u-listbox>`, also with elements between, i.e. to scroll | Contains the options, and gets `role="none"` |
| `<input>` | An [`<input>`](#input) with `aria-controls` pointing to the `id` of the `<u-listbox>` | Filters the options, and has focus while picking |
| `<button>` | A `<button>` with `aria-controls` pointing to the `id` of the `<u-listbox>` | Opens the popover |
| Popover | The closest element with `popover` around the `<u-listbox>`, or the `<u-listbox>` itself, when a `<button>` or `<input>` outside it points to the `<u-listbox>` | Hides the options until opened |
| `<output>` | The first [`<output>`](#output) with `for` pointing to the `id` of the `<u-listbox>` | Shows a text when no options are showing |
| `<u-listboxcontent>` | Inside the `<button>`, or right before the `<button>` or the `<input>` | Shows what is selected |

`aria-controls` must be exactly the `id` of the `<u-listbox>`, and is never written or removed by `<u-listbox>`. More than one `<input>`, or more than one `<button>`, pointing to the same `<u-listbox>` is not supported: each is set up as a combobox, but only the last control in the page filters and has focus while picking. Never set `aria-controls` on a checkbox or radio, i.e. a "Select all", or on a `<button>` inside the popover, as it is then set up as the `<input>` filtering or the `<button>` opening.

**Order:** Place the `<button>` before the `<input>`, and both before the `<u-listbox>`. A click on an option moves focus back to the control closest to the `<u-listbox>`, so a `<button>` after the `<input>`, or a control after the `<u-listbox>`, is not supported.

**Note:** Never place the `<u-listbox>` inside a `<label>`, and put nothing but the list in it, as everything inside a listbox must be an option or a group.

**Without an input:** the `<u-listbox>` has focus itself, or the `<button>`, and works as a listbox on its own, where [typing moves to an option](#keyboard). With `popover` and a `<button>`, it works like a `<select>`, and the `<u-listbox>` can be the popover itself:

```html
<label for="my-country">Choose country</label>
<button type="button" id="my-country" popovertarget="my-listbox" aria-controls="my-listbox">
  <u-listboxcontent>None selected</u-listboxcontent>
</button>
<u-listbox popover id="my-listbox">
  <ul>
    <li><label><input type="radio" name="country" value="no" /> Norway</label></li>
    <li><label><input type="radio" name="country" value="se" /> Sweden</label></li>
  </ul>
</u-listbox>
```

**Without a popover:** Leave out `popover` and the `<button>`, and the options are always shown:

```html
<u-listboxcontent></u-listboxcontent>
<input type="search" aria-label="Filter countries" aria-controls="my-listbox" />
<u-listbox id="my-listbox">
  <ul>
    <li><label><input type="checkbox" name="country" value="no" /> Norway</label></li>
    <li><label><input type="checkbox" name="country" value="se" /> Sweden</label></li>
  </ul>
</u-listbox>
```

Without an `<input>` and a `<button>`, the `<u-listbox>` needs no `id`.

## Options

An option is a `<li>` directly around a `<label>` with a checkbox or radio inside it. The text in the `<label>` is the text of the option:

```html
<li><label><input type="checkbox" name="country" value="no" /> Norway</label></li>
```

**Only checkboxes and radios.** The control of the `<label>` is not checked, so never put any other control in it, or point it to one with `for`. That control would be treated as the option's checkbox or radio, and made `inert`.

- **Checkbox or radio:** A checkbox is toggled when picked, and the popover stays open. A radio replaces the other radios with the same `name`, and closes the popover, like a native `<select>`. The browser does this, so the input type is all that tells single from multiple
- **`name`:** Radios only replace each other when they have the same `name`, so radios always need one. Checkboxes need one to be submitted with a form
- **`value`:** What is submitted with a form, like for any checkbox or radio
- **No `hidden`:** never set `hidden` on the `<label>`, as it hides the whole option, unless `data-nofilter`. Hide its `<li>` as described below instead
- **`disabled`:** an option with `disabled` on its `<input>` is hidden, as it can not be picked, and shown again when enabled. A checked `<input>` that is disabled is not shown as selected in `<u-listboxcontent>` either, as it is not submitted with the form. With `data-nofilter`, hiding it is left to you

**Hiding options:** `<u-listbox>` writes `hidden` on every `<li>`, so never set it yourself:
- The `<li>` of an option is hidden while it is without what is typed, or its `<input>` is `disabled`. To hide an option, remove it, or use `data-nofilter` and set `hidden` on its `<li>` yourself
- The `<li>` around a [group](#groups) is shown while any of its options is showing. To hide a group, hide every option in it
- Every other `<li>` is hidden, so a text like "Showing 10 of 200" goes outside the list, i.e. next to the `<u-listbox>` in the popover
- Everything around a showing option is shown, so `hidden` is also removed from the `<ul>`, and from an element between it and the `<u-listbox>`, i.e. to scroll

The `<u-listbox>` itself, and the `<output>` for when there are no options, are hidden by `<u-listbox>` too, see below. Hide an element around the `<u-listbox>` instead. Leave the `<output>` without text to show nothing.

**No options:** The `<u-listbox>` is hidden while no options are showing, as a listbox must have options. Add an `<output>` with `for` pointing to the `id` of the `<u-listbox>`, with a text for when there are none, i.e. "No results". `<u-listbox>` shows it only while no options are showing, and announces it to screen reader users instead of the number of hits:

```html
<input type="search" aria-label="Filter countries" aria-controls="my-listbox" />
<u-listbox id="my-listbox">
  <ul>
    <li><label><input type="checkbox" value="no" /> Norway</label></li>
    <li><label><input type="checkbox" value="se" /> Sweden</label></li>
  </ul>
</u-listbox>
<output for="my-listbox">No results</output>
```

In a popover, put the `<output>` in an element with `popover` around both, as a `<u-listbox popover>` without options is open, but shows nothing.

When you render the options yourself, i.e. from an API, change the text as you go, i.e. "Type to search", "Loading" and "No results". It is announced again when it changes while focus is on the `<input>` or the `<button>`. Typing alone announces nothing with `data-nofilter`, so the first announcement is your next text or your results. Remove the options while loading if "Loading" is to be shown, as the `<output>` is hidden while options are showing.

`<u-listbox>` sets `inert` on the checkbox or radio of every option, as the option itself is what is announced and picked. A click on the `<label>` still toggles it, and it is still submitted with the form.

**Filtering:** Typing is matched against the text content of the option, in any case, with spaces around what is typed ignored, and with a line break and the spaces around it counted as one space, so a `<label>` can run over several lines in your markup. Spaces on the same line are matched as written. Elements without whitespace between them are matched as one word, also when they are shown on separate lines. To also match other words, i.e. a synonym, add them in an element with `hidden`. Note that they then follow into the item of the option, and are part of what screen readers announce:

```html
<li><label><input type="checkbox" value="no" /> Norway <span hidden>Norge</span></label></li>
```

`<label>` only allows [phrasing content](https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Content_categories#phrasing_content), so use i.e. `<span>` and not `<div>` inside an option.

**Your own filtering:** With `data-nofilter` on the `<u-listbox>`, typing hides nothing, and `hidden` on the `<li>` of an option is yours, i.e. when you render results from an API. Set it from the start, as `hidden` that `<u-listbox>` has written before stays until you remove it.

**Hits:** The number of options showing is announced to screen reader users when the options showing change, by typing or when you render results from an API, once the changes pause for 500 ms. Only while focus is on the `<input>` or the `<button>`, so nothing is announced on page load, and typing that changes nothing showing is not announced. [Translate the texts](#translating-texts) with `--sr-hit` and `--sr-hits`.

## Groups

A `<ul>` inside a `<li>` of the list is a group, and the element right before it is its heading. Wrap both in a `<li>`:

```html
<u-listbox>
  <ul>
    <li><label><input type="checkbox" value="no" /> Norway</label></li>
    <li>
      <strong>Central Europe</strong>
      <ul>
        <li><label><input type="checkbox" value="de" /> Germany</label></li>
        <li><label><input type="checkbox" value="pl" /> Poland</label></li>
      </ul>
    </li>
  </ul>
</u-listbox>
```

- The nested `<ul>` gets `role="group"`, named by the element before it
- The heading can be any element, and contain markup. It gets `aria-hidden="true"`, as it otherwise is announced twice: as text in the list, and as the name of the group
- Without an element before the nested `<ul>`, name the group yourself, i.e. with `aria-label`
- A group where no option is showing, i.e. when filtering or when you have removed its options, is hidden along with its heading

## Popover

The popover is native: set [`popover`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/popover) on the `<u-listbox>`, or on an element around it, i.e. to also hold the `<input>` and the `<output>`. Give your `<button>` both `popovertarget`, pointing to the popover, and `aria-controls`, pointing to the `<u-listbox>`. The browser then opens and closes the popover, also before JavaScript has loaded, and `<u-listbox>` adds to the button:
- `role="combobox"`, so the content of the button is announced as its value
- [Keys](#keyboard) to open it, and typing to open and start filtering right away

A `<button>` with only `aria-controls` is opened and closed by `<u-listbox>` instead, so it does nothing before JavaScript has loaded. Without a popover around, the `<button>` is always expanded, and has nothing to open.

**The `<button>` needs a label:** a `<label for>`, `aria-label` or `aria-labelledby`. A combobox is not named by its content, as its content is its value, so a button without a label has no name for screen readers. The label does not name the listbox, which is named by `--sr-options`, see [`<u-listbox>`](#u-listbox-1).

It also closes the popover when a radio or a link is picked, and on Tab and Escape. With an `<input>` and an active option, Escape first moves back to the `<input>`, and closes on the next press. A `<button>` inside the popover can only close it, i.e. a close button with `popovertarget`. It is left to the browser, so never give it `aria-controls`.

A `popover` around the `<u-listbox>` with no `<button>` or `<input>` outside it pointing to the `<u-listbox>` is yours, i.e. a panel of filters, and `<u-listbox>` never opens or closes it, also when a radio is picked or focus leaves.

**Browsers without the Popover API need a polyfill,** such as [`@oddbird/popover-polyfill`](https://github.com/oddbird/popover-polyfill), loaded before `<u-listbox>`, as `<u-listbox>` opens, closes and reads the state of the popover through it. Without a popover, `<u-listbox>` needs no polyfill.

**`popover="manual"` is not supported.** `<u-listbox>` leaves closing on a press outside to the browser, which only does so for `popover` and `popover="auto"`.

**Positioning:** Browsers show a popover in the middle of the page, so you position it yourself. The button or input opening it is the anchor of the popover, also when opened by keyboard, so [CSS anchor positioning](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Anchor_positioning) needs no names:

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

### Input outside the popover

Place the `<input>` outside the popover instead, and it is always shown, and opens the popover itself. This suits checkboxes with the selected options as items next to the `<input>`, and [links](#links) as search results:

```html
<label for="my-input">Choose countries</label>
<u-listboxcontent></u-listboxcontent>
<input type="search" id="my-input" aria-controls="my-listbox" />
<u-listbox popover id="my-listbox">
  <ul>
    <li><label><input type="checkbox" name="country" value="no" /> Norway</label></li>
    <li><label><input type="checkbox" name="country" value="se" /> Sweden</label></li>
  </ul>
</u-listbox>
```

- The popover opens when the `<input>` is clicked or typed in, and by the [keys](#keyboard) that open it. Focus alone does not open it
- The popover closes when anything outside it is pressed, including the `<input>`
- The `<input>` is the anchor of the popover, so the same CSS positions it
- The text in the `<input>` only filters the options. It is not filled when an option is picked, and not emptied when the popover closes
- Enter while no option is active submits the form around the `<input>`, like in any text field, and closes the popover. Call `event.preventDefault()` on `submit`, or on `keydown` of the `<input>`, to keep it from submitting. An `<input>` inside the popover never submits, as it is part of the picker
- A `<button>` outside the popover can point to the same `<u-listbox>` too, i.e. to show all options. It opens the popover, and moves focus to the `<input>`

## Links

An `<a>` directly in a `<li>` is an option too, reached and filtered like the others, but followed instead of selected, i.e. for search results:

```html
<form action="/search">
  <input type="search" name="q" aria-label="Search" aria-controls="my-results" enterkeyhint="search" />
  <u-listbox popover id="my-results">
    <ul>
      <li><a href="/norway">Norway</a></li>
      <li><a href="/sweden">Sweden</a></li>
    </ul>
  </u-listbox>
</form>
```

The `<a>` itself gets `role="option"` and `aria-selected="false"`, as it is never selected, and its `<li>` gets `role="none"`. Enter on the active link is a real click, so it is followed by the browser, or by your router, and the popover closes. Links and options to select can be mixed in the same list.

Enter while no link is active submits the form, so users can search for what they typed. This is because the `<input>` is outside the popover, see [input outside the popover](#input-outside-the-popover). The browser only submits on Enter when the form has a submit button or a single text field.

## Selected options

An option is selected when its checkbox or radio is checked. This is the only state `<u-listbox>` has, so you preselect, read and control what is selected like for any checkbox or radio:

```html
<li><label><input type="checkbox" name="country" value="se" checked /> Sweden</label></li>
```

```js
const selected = listbox.querySelectorAll('li input:checked');
```

**Uncontrolled:** Render `checked` on the preselected options, or none, and leave it. In React, use `defaultChecked`.

**Controlled:** Render `checked` from your own state, and update it on `change`, like for any controlled checkbox:

```jsx
const [values, setValues] = useState(['se']);
const onChange = ({ target }) =>
  setValues(target.checked ? [...values, target.value] : values.filter((v) => v !== target.value));

<u-listbox>
  <ul>
    <li><label><input type="checkbox" value="no" checked={values.includes('no')} onChange={onChange} /> Norway</label></li>
    <li><label><input type="checkbox" value="se" checked={values.includes('se')} onChange={onChange} /> Sweden</label></li>
  </ul>
</u-listbox>
```

Outside a framework, call `event.preventDefault()` on `click` to keep the checkbox or radio as it was.

**Load `<u-listbox>` before your framework renders the options.** It follows `checked` and `value` written by script by patching their setters on `HTMLInputElement.prototype`, and i.e. React keeps the setter it finds when it renders an `<input>`. Loaded later, i.e. by a dynamic `import()`, `<u-listbox>` only follows what is checked after a pick, and not what you write from state at other times.

**Keep selected options in the list:** As the option itself is what is selected, an option you remove is no longer selected. When you replace the options, i.e. with results from an API, keep the selected ones, and set `hidden` on the `<li>` of those that are not among the results, with `data-nofilter` on the `<u-listbox>`. They are still shown as selected in `<u-listboxcontent>`:

```js
const list = listbox.querySelector('ul');
const selected = Array.from(list.querySelectorAll('input:checked'));
for (const input of selected) input.closest('li').hidden = true;
list.replaceChildren(...results, ...selected.map((input) => input.closest('li')));
```

## Showing what is selected

`<u-listboxcontent>` shows what is selected in a `<u-listbox>`, like [`<output>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/output). It finds the `<u-listbox>` from where you place it, through the `aria-controls` of the control it belongs to, so it needs no attribute itself: inside the `<button>` of the `<u-listbox>`, or right before that `<button>` or the `<input>`. Anywhere else it is not connected to the `<u-listbox>`, also inside it. What it shows depends on where you place it:

| Placement | One selected option | More selected options |
| --- | --- | --- |
| Inside a `<button>` | A copy of the content of the selected option | The number of selected options, i.e. "2 selected" |
| Anywhere else | The selected option as a removable item | Each selected option as a removable item |

Only checkboxes get removable items. A selected radio is shown as an item that can not be removed, also outside a `<button>`, as a radio can not be unchecked, like an option in a native `<select>`.

**Placeholder:** What you render inside a `<u-listboxcontent>` in a `<button>` is shown while nothing is selected, and hidden while something is. It can be text or any markup, and is never changed or removed, so a framework can render and update it like any other content. Elsewhere, put no content in it, as its children are made items.

```html
<u-listboxcontent></u-listboxcontent>
<button type="button" popovertarget="my-listbox" aria-controls="my-listbox">
  <u-listboxcontent>Choose countries</u-listboxcontent>
</button>
```

What is selected is rendered as `<data slot="dynamic">` elements directly in the `<u-listboxcontent>`, after your own content, so you can [style them](#styling) like your own elements:

```html
<!-- Inside a button -->
<u-listboxcontent>
  Choose country
  <data slot="dynamic" value="no">Norway</data>
</u-listboxcontent>

<!-- Anywhere else -->
<u-listboxcontent role="listbox">
  <data slot="dynamic" role="option" value="no">Norway</data>
  <data slot="dynamic" role="option" value="se">Sweden</data>
</u-listboxcontent>
```

Never set `slot="dynamic"` on your own elements, as it is how `<u-listboxcontent>` tells what it has rendered from your content, so such an element is removed.

**Items:** Each item ends with a remove symbol, and is removed by clicking anywhere on it, or by pressing Enter, Space, Backspace or Delete while the item is active. Arrow left and right move between the items.

Items never get focus. Like the options of `<u-listbox>`, the active item gets a `data-activedescendant` attribute, and the element with focus points to it with `aria-activedescendant`, so [style the active item](#styling) yourself:
- Right before the `<button>` or the `<input>`, focus stays on that `<button>` or `<input>`. Arrow left on the `<button>`, or in the `<input>` with the caret at the start of the text, makes the last item active. Backspace never does, so it only deletes text in the `<input>`
- Space removes the active item also in the `<input>`, where it is otherwise text
- Arrow right on the last item, or Escape, makes no item active again. Escape is then done, so the popover stays open, and closes on the next press
- Any other key, i.e. arrow up, arrow down, Home, End or typing, makes no item active again, and is then handled by `<u-listbox>`, so typing lands in the `<input>`
- When the items are right before the button, the button tells screen reader users how many there are to find by arrow left
- In right-to-left text, i.e. with `dir="rtl"`, arrow left and arrow right are swapped, as the items are then to the right of the `<button>` or the `<input>`. Translate `--sr-found` to tell the direction, see [translating texts](#translating-texts)
- Removing the item of a checkbox is a click on the checkbox, so it dispatches `change`, and can be prevented, like a pick
- A selected radio is an item that can not be removed: it has no remove symbol, and the `<u-listboxcontent>` gets `aria-readonly="true"`. Use checkboxes when what is selected should be removable
- When the active item is removed, the item before it becomes active, otherwise the item after it. With no items left, no item is active

**Content:** What is in the `<label>` of an option, except its checkbox or radio, is copied to its item, and to the button, like [`<selectedcontent>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/selectedcontent) in a customizable `<select>`, so an icon or other markup in the option follows:

```html
<li><label><input type="checkbox" value="no" /> <img src="no.svg" alt="" /> Norway</label></li>
```

The copy follows the option: the `<data>` has the `value` of its option, and is kept for as long as an option with that value is selected, with its content updated when the content of the option changes. Without a `value` attribute, the text of the option is used. When you replace an option by a new element with the same value, i.e. with results from an API, its `<data>` is kept.

**Without a `<u-listbox>`:** A `<u-listboxcontent>` that is not inside the `<button>`, or right before the `<button>` or the `<input>`, of a `<u-listbox>` renders nothing, and its children are instead the items, i.e. to show filters from your own state. It is its own tab stop, with its first item active when it gets focus, and the items get the same roles, keys and remove symbol, and a `click` when removed, so remove the element yourself on `click`. When the last item is removed, it stays shown until focus leaves it, so focus is not lost:

```html
<u-listboxcontent>
  <data value="no">Norway</data>
  <data value="se">Sweden</data>
</u-listboxcontent>
```

Any element can be an item, i.e. a `<data>`, an `<a>` or a `<button>`. A click anywhere on an item is left to you, and Enter, Space, Backspace and Delete click the active item. What the click does is left alone, so a link is followed, and a button submits its form.

## Forms

The options are native checkboxes and radios, so a `<form>` around them submits and resets them by itself:

```html
<form>
  <u-listbox>
    <ul>
      <li><label><input type="checkbox" name="country" value="no" /> Norway</label></li>
      <li><label><input type="checkbox" name="country" value="se" /> Sweden</label></li>
    </ul>
  </u-listbox>
</form>
```

Each checked option is submitted as its own entry. The `<input>` filtering the options is submitted too if you give it a `name`, so leave that out, unless its text is what you search for, like in [links](#links).

**`required` is not supported** on the checkbox or radio of an option. `<u-listbox>` sets `inert` on it, so the browser can not move focus to it or show its message, and the form is then not submitted, without telling the user why. Validate what is selected yourself instead, i.e. on `submit`.

## Attributes and props

### `<u-listbox>`

- **Attributes:** [all global HTML attributes](https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes) such as `id`, `class`, `data-`
  - `id` is what `aria-controls` on the `<input>` and the `<button>` points to, and `for` on the `<output>`
  - `popover` shows the `<u-listbox>` in a [popover](#popover), unless it is in an element with `popover` already
  - `data-nofilter` turns off filtering, so you can filter the options yourself, by removing them or setting `hidden` on their `<li>`. Set it from the start, as `hidden` written by `<u-listbox>` before it is set stays until you remove it
- **Added by `<u-listbox>`:**
  - `role="listbox"`, and `aria-multiselectable` from whether the options are checkboxes
  - `tabindex="0"` when it is the element with focus while picking, so without an `<input>` and a `<button>`. With one of them, it has no `tabindex`, and is not focusable
  - `hidden` while no options are showing, as a listbox must have options
  - `aria-label`, written once from `--sr-options`, as a listbox always needs a name, see [translating texts](#translating-texts). It is not named by a `<button>` or `<input>`, as they name themselves, and the text of a `<button>` is what is selected. It is not written again when `--sr-options` changes. Set `aria-label` or `aria-labelledby` yourself to name it differently, i.e. without a `<button>` or `<input>`, where it is the tab stop, and `<u-listbox>` leaves it alone
- **DOM interface:** `UHTMLListboxElement` extends [`HTMLElement`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement), and adds nothing to it

**Rendered later:** An `<input>` or `<button>` you render, remove, or point elsewhere after the `<u-listbox>` is set up when it or the `<u-listbox>` gets focus, or when the options change. So is `popover` added to or removed from an element around the `<u-listbox>`.

### `<ul>`

- `role="none"` is added by `<u-listbox>`, as the `<u-listbox>` is the listbox, and the list only holds the options

### `<output>`

Optional, anywhere in the page, with `for` pointing to the `id` of the `<u-listbox>`. Only the first one is used:
- `hidden` while options are showing, so its text is only shown when there are none
- `aria-live="off"`, as `<u-listbox>` announces its text itself, together with the number of hits. The browser would otherwise announce it too

### `<li>`

Every `<li>` in the list gets a role from `<u-listbox>`, so you do not add them yourself:
- `role="option"`, `tabindex="-1"` and `aria-selected` when it is directly around a `<label>` with a checkbox or radio
- `role="none"` otherwise, i.e. around a link, a group or a text
- `hidden` when it is an option without what is typed, unless `data-nofilter`, and when it is not an option and not around a showing option, i.e. a group where no option is showing, or a text

**Position and size:** `<u-listbox>` does not set `aria-posinset` or `aria-setsize`, as only you know the real total when you render a window of results from an API, or hide options yourself. Set them on each `<li>` yourself if you want screen readers to announce i.e. "101 of 500", also when you group options, as screen readers do not count options nested in groups. VoiceOver on iOS needs [help to announce them](#announcing-position-on-ios).

### `<u-listboxcontent>`

- **Attributes:** [all global HTML attributes](https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes) such as `id`, `class`, `data-`
- **Content:** shown while nothing is selected, inside a `<button>`
- **Added outside a `<button>`:** `role="listbox"`, `aria-orientation="horizontal"`, and `aria-label` from `--sr-label`, defaulting to "selected", see [translating texts](#translating-texts). Set `aria-label` or `aria-labelledby` yourself to name it differently, i.e. when a page has more than one, and it is left alone
- **DOM interface:** `UHTMLListboxContentElement` extends [`HTMLElement`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement)

### `<input>`

The `<input>` filtering the options is found as described in [the parts](#the-parts). Its text only filters the options, and is never the value.

Inputs inside a `<li>` belong to the options, so a `type="hidden"` next to a checkbox is fine there.

- `role="combobox"`, `aria-expanded` and `aria-autocomplete="list"` are added by `<u-listbox>`, along with `autocomplete="off"`, also over what you have set. Your `aria-controls` is left alone
- `enterkeyhint="done"` is added on an `<input>` inside the popover, as Enter picks there. An `<input>` outside the popover keeps your `enterkeyhint`, i.e. `"search"`, as Enter submits from it
- `aria-expanded` is `false` while no options are showing, or while the popover is closed, as the `<u-listbox>` it controls is then hidden. An `<input>` in the same popover as the `<u-listbox>` is always expanded, as the listbox is next to it. The `<button>` follows the popover only, as it still shows the [`<output>`](#output)
- An `<input>` inside the popover is emptied when the popover closes, and dispatches `input`, so it opens unfiltered. An `<input>` outside the popover, or without one, is never emptied
- Focus is moved to the `<input>` by `<u-listbox>` when its popover opens, so you do not need `autofocus`. An `autofocus` inside the popover is overridden, as the popover is a combobox to the user, and not a dialog
- With `type="search"`, some browsers, i.e. Chrome and Firefox, empty the `<input>` on Escape while it has text, and do nothing more with that key. The popover then stays open, and closes on the next Escape, also when the `<input>` is outside the popover, where its text otherwise is kept. Use `type="text"` if Escape always should close the popover right away

## Keyboard

The keys work on the `<input>`, otherwise on the `<button>`, otherwise on the `<u-listbox>`. Keys with Ctrl, Alt or Cmd are left alone.

| Key | What it does |
| --- | --- |
| Arrow down and arrow up | Opens the popover, otherwise moves to the next or previous option, and around from the last to the first |
| Page up and page down | Moves to the first or last option. On a closed popover, they are left to the browser, i.e. to scroll |
| Home and End | Moves to the first or last option, except in the `<input>`, where they move the caret. On a closed popover, they are left to the browser |
| Enter | Opens the popover, otherwise picks the active option, once per press. In an `<input>` outside the popover, or without one, Enter while no option is active [submits the form](#input-outside-the-popover) instead. Otherwise it never submits |
| Space | Like Enter, except in the `<input>` while no option is active, where it is text. Only an empty `<input>` opens the popover with it |
| Escape | Closes the popover. With an `<input>` and an active option, it first moves back to the `<input>` |
| Tab | Moves focus on, which closes the popover |
| Typing | Filters in the `<input>`, and opens the popover. Without an `<input>`, it moves to the next option starting with what is typed, like in a native `<select>`, where Space also is text |

## Events

Listen for the native events, which bubble, so one listener on the `<u-listbox>` is enough:

- `change` and `input` from the checkbox or radio of an option when it is picked, and from the checkbox when it is removed through its item. `event.target` is the `<input>`
- `click` from the same `<input>`, before it. Call `event.preventDefault()` to keep it as it was
- `input` from the `<input>` filtering the options, i.e. to load options from an API. It is outside the `<u-listbox>`, so the event does not bubble through it. Listen on that `<input>` itself

## Styling

`<u-listbox>` renders as `display: block`, unless `hidden` or `popover`, and is otherwise unstyled, and so are its children.

| Selector | Styles |
| --- | --- |
| `u-listbox ul` | The list of options, and each group |
| `u-listbox [role="option"]` | Each option |
| `u-listbox [aria-selected="true"]` | Selected options |
| `u-listbox [data-activedescendant]` | The option active by keyboard |
| `u-listboxcontent` | What is selected, i.e. with `display: flex` and `gap` to lay out the items |
| `u-listboxcontent [slot="dynamic"]` | Each item, the selected option inside a `<button>`, and a selected radio |
| `u-listboxcontent [role="option"]` | Each item |
| `u-listboxcontent [data-activedescendant]` | The item active by keyboard |
| `u-listboxcontent [role="option"]::after` | The remove symbol at the end of each item. Set `--x` to change the symbol |
| `u-listboxcontent[data-count]` | While it shows the number of selected options |

The roles are added by `<u-listbox>`, so use `li:has(> label)` and `li:has(:checked)` instead if the styles should also apply before JavaScript has loaded.

The number of selected options is the `::before` of `<u-listboxcontent>`, and the remove symbol is the `::after` of each item. They also carry texts for screen readers, so change the symbol with `--x`, and the texts by [translating them](#translating-texts), instead of setting `content`. A click anywhere on an item removes it, and not only on the remove symbol.

### Styling the options

Focus stays on the `<input>`, the `<button>` or the `<u-listbox>` during keyboard navigation. The active option therefore gets a `data-activedescendant` attribute instead of focus. `<u-listbox>` can not style your options, so you must style this state yourself, or keyboard users can not see which option is active:

```css
u-listbox ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
u-listbox ul label,
u-listbox ul a {
  cursor: pointer;
  display: block; /* So the whole option is clickable, also before JavaScript has loaded */
}
u-listbox [data-activedescendant] {
  outline: 2px solid;
}
```

The checkbox or radio shows what is selected, and whether more than one can be. Hide it with CSS if you want to show this in another way, but do not remove it, as it is the state of the option.

### Highlighting what is typed

What is typed in the `<input>` is highlighted in the options, in browsers supporting the [CSS Custom Highlight API](https://developer.mozilla.org/en-US/docs/Web/API/CSS_Custom_Highlight_API). The highlight is named `mark`, and is not visible until you style it:

```css
u-listbox ::highlight(mark) {
  background-color: Mark;
  color: MarkText;
}
```

- Use the selector with a space before `::highlight`, so it applies to every element inside `<u-listbox>`. Firefox does not let options inherit it from `u-listbox::highlight(mark)`
- Only [some properties](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/::highlight#allowable_properties) can be used, such as `color`, `background-color` and `text-decoration`
- Safari does not show the highlight in options with `user-select: none`
- The highlight is painted by the browser without changing your elements, and is also shown with `data-nofilter`
- Only options are highlighted, not other text inside `<u-listbox>`, such as the name of a group
- Hidden options are not highlighted
- Nothing is highlighted when what is typed is found more than 100 times
- The highlight is visual only, and is not announced by screen readers

### Announcing position on iOS

VoiceOver on iOS does not announce `aria-posinset` and `aria-setsize`. If you set them, add this to make it do so:

```css
@supports (-webkit-touch-callout: none) { /* Only supported on iOS and iPadOS */
  u-listbox [role="option"][aria-posinset]::after {
    content: "" / ", " attr(aria-posinset) " of " attr(aria-setsize);
  }
}
```

### Translating texts

Texts are translated through CSS custom properties. The values must be quoted, and numbers are added by `<u-listbox>`, i.e. "3 selected" and "2 hits". Set them on `:root`, or on both `u-listbox` and `u-listboxcontent`, as a `<u-listboxcontent>` outside `<u-listbox>` does not inherit from it:

```css
:root {
  --sr-options: "options"; /* The name of <u-listbox>, unless you set aria-label or aria-labelledby */
  --sr-selected: "selected"; /* After the number of selected options, shown in <u-listboxcontent> inside a button */
  --sr-label: "selected"; /* The name of <u-listboxcontent> outside a button, unless you set aria-label or aria-labelledby */
  --sr-found: "Navigate left to find"; /* Before the number of selected options */
  --sr-remove: "Press to remove";
  --sr-removed: "Removed"; /* Before the text of an item removed while it is active */
  --sr-hit: "hit"; /* After the number of hits, when there is one */
  --sr-hits: "hits"; /* After the number of hits */
}
```

## Server side rendering
You can server side render `<u-listbox>` by using [Declarative Shadow DOM](https://web.dev/articles/declarative-shadow-dom), through the exported `UHTMLListboxShadowRoot` and `UHTMLListboxContentShadowRoot`.

**Hydration:** When `<u-listbox>` is defined before your framework hydrates, the client DOM differs from the server markup in two ways:

- **Attributes** are added on `<u-listbox>`, on the elements inside it, and on its `<button>`, `<input>`, `<output>` and `<u-listboxcontent>`. Use `suppressHydrationWarning` in React, `data-allow-mismatch="attribute"` in Vue, or similar for your framework on these elements, to avoid hydration warnings
- **Elements** are added in `<u-listboxcontent>` when options are preselected: a `<data slot="dynamic">` for each. Allowing attributes to differ does not cover these

In Vue, use `data-allow-mismatch` without a value on `<u-listboxcontent>`. Vue then removes the elements added next to your placeholder without a warning, and `<u-listboxcontent>` renders them again. In React, hydration fails on the added elements, also with `suppressHydrationWarning`, and everything is rendered again in the browser. Leave the content of `<u-listboxcontent>` to the element with `dangerouslySetInnerHTML` to avoid this, with your placeholder as the HTML, or an empty string:

```jsx
<u-listboxcontent suppressHydrationWarning dangerouslySetInnerHTML={{ __html: 'Choose countries' }} />
```

The same `dangerouslySetInnerHTML` works in Preact, which otherwise removes the added elements without a warning, and `<u-listboxcontent>` renders them again.

Solid and Angular hydrate the server markup as it is. Svelte and Qwik need other markup for a `<u-listboxcontent>` inside a `<button>`:

- **Svelte** hydrates static content as it is, i.e. `<u-listboxcontent>Choose countries</u-listboxcontent>`. With content from an expression, i.e. `{placeholder}`, hydration fails on the added element, and everything is rendered again in the browser. Render the element with `{@html}` to avoid this, with content you trust:

```svelte
<button popovertarget="my-listbox" aria-controls="my-listbox">
  {@html `<u-listboxcontent>${placeholder}</u-listboxcontent>`}
</button>
```

- **Qwik** refuses, in development, to render a custom element inside a `<button>` on the server. Render what is in the `<button>` with `dangerouslySetInnerHTML`, with content you trust. Qwik sets it again the first time the component renders in the browser, so the `<u-listboxcontent>` is replaced once:

```jsx
<button popovertarget="my-listbox" aria-controls="my-listbox" dangerouslySetInnerHTML={`<u-listboxcontent>${placeholder}</u-listboxcontent>`} />
```
