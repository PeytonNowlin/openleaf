# Integrating OpenLeaf

This is the canonical installation guide for developers and coding agents adding
OpenLeaf to an application. Inspect the application first, choose one integration
path below, and preserve its existing package manager, framework conventions,
form handling, and test commands.

> [!WARNING]
> OpenLeaf is currently beta. Use the `@beta` release channel -- a new beta
> publishes most Mondays -- keep every `@openleaf-editor/*` package on the same
> version, and review the
> [known limitations](../README.md#project-status) before production use.

No `@openleaf-editor/*` package runs an install-time script, so npm 12's
`allowScripts`-off default needs no `npm approve-scripts` entry for OpenLeaf.
Releases are published from CI by trusted publishing, so they carry provenance
attestations that `npm audit signatures` verifies.

## Choose the integration

| Application | Package | Binding |
| --- | --- | --- |
| Plain HTML, server-rendered forms, or any other framework | `@openleaf-editor/element` | A bound `<textarea>` or the element's `value` property |
| React 18 or newer, including Next.js | `@openleaf-editor/react` | Controlled `value` and `onOpenLeafChange` props |
| Vue 3.4 or newer, including Nuxt | `@openleaf-editor/vue` | `v-model` |
| Angular | `@openleaf-editor/element` | The custom element directly; there is no supported Angular wrapper package |

Prefer the framework wrapper where one exists. Both wrappers remain thin hosts
around the same custom element; plugin APIs and element attributes still apply.

## Rules every integration must keep

1. **Sanitize on the server.** Editor output is untrusted HTML. Client-side
   filtering is not a security boundary, because the author controls the client.
2. **Keep package versions together.** Install the editor, plugins, and
   `@openleaf-editor/sanitize` in one package-manager operation where practical.
   Do not mix stable, beta, or explicit versions within the OpenLeaf packages.
3. **Give the editor an accessible name.** Use a visible `<label>` for a bound
   textarea and set `aria-label` on `<openleaf-editor>` or the framework wrapper.
4. **Choose one source of truth.** Use textarea binding for an ordinary form, or
   use the framework's controlled value binding. Do not add a second competing
   state synchronization layer.
5. **Treat configuration as trusted application code.** In particular,
   `content-css` URLs and plugins must not come from user input. A plugin has the
   same privileges as the page that loads it.
6. **Keep initial HTML in an HTML-safe context.** When a server template writes
   stored HTML into a textarea, escape it for the textarea context.

## Plain HTML or a custom element

Install and register the element once in the application's browser entry point.
Use the package manager already present in the project; the command below uses
npm only as an example.

```sh
npm install @openleaf-editor/element@beta
```

```ts
import '@openleaf-editor/element'
```

For an existing form, bind the editor to a textarea. OpenLeaf writes the
textarea shortly after document changes and synchronously before submission. This
includes edits made in source mode without returning to rich text.

```html
<form method="post">
  <label for="body">Post body</label>
  <openleaf-editor for="body" aria-label="Post body"></openleaf-editor>
  <textarea id="body" name="body" hidden></textarea>
  <button type="submit">Save</button>
</form>
```

Set the textarea's initial value to load a document. The textarea may also be
nested inside the element; OpenLeaf will discover and bind it automatically.

`placeholder="Write the article…"` shows a prompt on an empty document without
writing into `value`. `lang` on the host — or, if the host has none, on the
bound textarea — is copied onto the canvas for spellcheck; `spellcheck="false"`
turns checking off. Code blocks and inline `<code>` are never spellchecked
whichever way that is set, and the attribute that does it is view-only — it is
not in the HTML you store. WebKit honours `spellcheck` on the editing host
rather than per element, so Safari still underlines code. A `readonly` editor does not follow links: listen for
`openleaf:link` (`{ href }`) if a preview should open in a new tab. Pasting a
bare `https://…/hero.png` inserts an image; a URL that is not an image keeps
today's paste.

For application-managed state, use the element's `value` property and listen to
`openleaf:change`. Compare before assigning an external value so a synchronization
loop does not create unnecessary transactions.

```ts
import '@openleaf-editor/element'
import type { OpenLeafEditor } from '@openleaf-editor/element'

const editor = document.querySelector<OpenLeafEditor>('openleaf-editor')
if (!editor) throw new Error('The OpenLeaf editor is missing.')

editor.value = initialHtml
editor.addEventListener('openleaf:change', (event) => {
  saveDraft(event.detail.value)
})
```

The change event bubbles, crosses shadow-root boundaries, and contains a lazy
`detail.value` getter for the current serialized HTML. The bound textarea may
still be waiting for its short deferred synchronization when the listener runs;
read the event detail when code needs the value immediately.

## Validation and reliable saving

Mirror application errors with `aria-invalid`, `aria-errormessage`,
`aria-describedby`, and `aria-required` on the host or bound textarea. They
follow the author into both rich-text and source mode and update after mount.
Host attributes take precedence. These semantics do not replace server validation.

For the session plugin, a form submission or canceled `openleaf:save` event does
not acknowledge persistence. Use an awaited `registerSaveHandler` or call
`event.detail.waitUntil(promise)` during save-event dispatch. Reject on HTTP and
network failures; newer edits remain dirty during a request. Handle
`openleaf:draft-error` to report recovery storage failures separately from server
save status. See the [event reference](api-reference.md#dispatched-by-openleaf-editorplugins-session)
and [session guide](../packages/plugins-session/README.md).

## React

Install the React wrapper. It brings in the element; do not install both unless
another direct dependency needs the element package explicitly.

```sh
npm install @openleaf-editor/react@beta
```

```tsx
import { useState } from 'react'
import { OpenLeafEditor } from '@openleaf-editor/react'

export function PostEditor() {
  const [html, setHtml] = useState('<p></p>')

  return (
    <OpenLeafEditor
      value={html}
      onOpenLeafChange={setHtml}
      toolbar="bold italic | link | undo redo"
      aria-label="Post body"
    />
  )
}
```

The package declares its browser boundary with `'use client'` and its imports
are safe during server rendering. In a Next.js App Router application, render it
as a client component just as you would any stateful input. Do not dynamically
import OpenLeaf solely to hide an SSR import error; such an error is a bug worth
reporting.

The wrapper guards controlled-value assignments and passes the event's already
serialized HTML to `onOpenLeafChange`. A ref exposes the underlying
`OpenLeafEditor` element when the imperative API is needed.

## Vue

```sh
npm install @openleaf-editor/vue@beta
```

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { OpenLeafEditor } from '@openleaf-editor/vue'

const html = ref('<p></p>')
</script>

<template>
  <OpenLeafEditor
    v-model="html"
    toolbar="bold italic | link | undo redo"
    aria-label="Post body"
  />
</template>
```

The wrapper is safe to import during SSR and upgrades the element in the
browser. Attributes not declared as Vue props are forwarded to the custom
element.

If an application uses `<openleaf-editor>` directly in Vue templates, configure
Vue's compiler to recognize `openleaf-` tags as custom elements. The wrapper
does not need that configuration; see the
[Vue package guide](../packages/vue/README.md#if-you-use-the-custom-element-directly).

## Angular

The previously published `@openleaf-editor/angular` package was withdrawn. Do
not install it. Angular supports custom elements directly:

```sh
npm install @openleaf-editor/element@beta
```

```ts
import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core'
import '@openleaf-editor/element'

@Component({
  selector: 'app-post-editor',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <openleaf-editor
      toolbar="bold italic | link | undo redo"
      aria-label="Post body"
    ></openleaf-editor>
  `,
})
export class PostEditorComponent {}
```

Angular's template parser cannot bind the colon in `openleaf:change`
declaratively. Use the typed directive in the
[Angular integration recipe](../packages/angular/README.md#two-way-binding) for
`[(value)]`, and adapt it to a `ControlValueAccessor` when the application needs
reactive forms.

## Optional plugins

Install only the features the application needs, in the same command as the
chosen editor package when possible:

| Feature | Package | Installer |
| --- | --- | --- |
| Table editing | `@openleaf-editor/plugins-table` | `installTableEditing()` |
| Text and highlight colours | `@openleaf-editor/plugins-colour` | `installColourPicker()` |
| Syntax highlighting | `@openleaf-editor/plugins-highlight` | `installSyntaxHighlighting()` |
| HTML and text file import | `@openleaf-editor/plugins-import` | `installImport()` |
| Word `.docx` import | `@openleaf-editor/plugins-import-docx` | `installDocxImport()` |
| Find, count, save, preview, print, and recovery | `@openleaf-editor/plugins-session` | `installSessionTools()`. Preview and print reuse the editor's `content-css`, canvas `dir` / `lang`, and (for preview) the active skin. |
| Media, details, symbols, snippets, and image resize | `@openleaf-editor/plugins-insert` | `installInsertTools()` |
| Agent tools (WebMCP) | `@openleaf-editor/plugins-webmcp` | `installAgentTools()`. Registers a page-global tool set an agent driving the browser can call: list the editors, ask one what it can do, read its content or an outline of it, search it, rewrite a passage or insert beside it through the same paste policy a person's typing goes through, and format one through the editor's own commands. A run of agent edits is one press of undo, and an edit the author makes themselves ends the run. Silent in a browser without the API. `installAgentTools({ allowTool })` gates every call — see [Refusing agent tool calls](#refusing-agent-tool-calls). |

Example:

```sh
npm install @openleaf-editor/react@beta \
  @openleaf-editor/plugins-table@beta \
  @openleaf-editor/plugins-colour@beta
```

```ts
import { installTableEditing } from '@openleaf-editor/plugins-table'
import { installColourPicker } from '@openleaf-editor/plugins-colour'

installTableEditing()
installColourPicker()
```

Run installers in a browser entry point before rendering the first editor. A
plugin registers capability; it does not rearrange a custom toolbar. Add its
toolbar item IDs explicitly when the editor has a `toolbar` attribute. The full
ID list is in [Optional plugins](../README.md#optional-plugins).

Word import is the ordering exception: install both import packages and call
`installImport()` before `installDocxImport()`. The DOCX package supplies a
converter behind the `importFile` control owned by the base import package.
That converter also refuses a ZIP bomb: 25 MB compressed, 256 MB expanded, and
it fails closed when the archive's directory cannot be read. See
[SECURITY.md](../SECURITY.md#scope-and-threat-model) and
[`@openleaf-editor/plugins-import-docx`](../packages/plugins-import-docx/README.md).

Third-party schema extensions must register before an editor is built because a
ProseMirror schema is immutable. See
[Authoring schemas and plugins](authoring-plugins.md#11-schema-extensions).

### Refusing agent tool calls

Installing `@openleaf-editor/plugins-webmcp` offers an agent the whole tool set.
`allowTool` is how the application narrows it without forking the package: a
synchronous predicate asked before **every** tool call, including
`openleaf_list_editors`.

```ts
import { installAgentTools } from '@openleaf-editor/plugins-webmcp'

installAgentTools({
  // An agent may read anything on this page, and may only write to the draft.
  allowTool: ({ tool, editor, readOnly }) => readOnly || editor === 'draft',
})
```

It receives the tool's `name`, the `editor` identifier the call names (`null` for
`openleaf_list_editors`, which names none), and `readOnly` — the tool's own
`readOnlyHint`. Deciding on `readOnly` and `editor` rather than on a list of tool
names is what keeps a policy meaning what its author meant after a tool is added
to the set.

A call it refuses returns `{"ok":false,"error":"refused","message":"…"}` to the
agent and changes nothing: the question is asked before any argument is validated
and before anything touches an editor, so a refusal is not a partial call. A
predicate that throws is treated as a refusal rather than reaching the agent as a
crashed call. So is one that answers with anything other than `true` — the answer
is compared with `===`, so an `async` predicate's Promise is a refusal rather
than a truthy yes. With no predicate supplied, every tool behaves exactly as it
does without the option.

From a script tag the predicate is `OpenLeaf.registerAgentPermission(fn)` — that
bundle installs on load, so `installAgentTools`'s options argument is already
spent by the time the page's own script runs. Either way the setting is
set-once: the first predicate registered is the one every call is asked, and a
later call — another predicate, or `null` — is ignored, so nothing that runs
after you can replace or clear your policy. Express a policy that changes inside
the predicate, which is asked on every call.

This is not a security boundary against the page itself: anything running on the
page can reach the tool handlers directly, and editor output still has to be
[sanitized on the server](#server-side-sanitization). It is where the integrator
hosting the editor expresses a policy at all. Full detail in
[`@openleaf-editor/plugins-webmcp`](../packages/plugins-webmcp/README.md#permission).

## Server-side sanitization

Sanitize submitted HTML in a trusted server process before storing or rendering
it. If the server is JavaScript, install the policy package on the same OpenLeaf
version and configure DOMPurify atomically:

```sh
npm install @openleaf-editor/sanitize@beta dompurify jsdom
```

```js
import DOMPurify from 'dompurify'
import { JSDOM } from 'jsdom'
import {
  configureDOMPurify,
  DEFAULT_POLICY,
} from '@openleaf-editor/sanitize'

const serverWindow = new JSDOM('').window
const purify = DOMPurify(serverWindow)
const config = configureDOMPurify(purify, DEFAULT_POLICY)
const cleanHtml = purify.sanitize(untrustedHtml, config)
```

Use a [supported, patched Node.js runtime](../SECURITY.md#nodejs-runtime-updates)
for server integrations. Upgrading OpenLeaf does not update the server's Node.js
executable. Keep the server's DOM implementation current; older jsdom releases
have had security defects. Do not move sanitization into the browser to avoid using a
DOM implementation on Node.js. Use
`configureDOMPurify`, not only `toDOMPurifyConfig`: OpenLeaf's safe handling for
style values and allowlisted iframe hosts requires the hooks installed by the
combined function.

The package can also emit policy configuration for Python Bleach and PHP
HTMLPurifier. Read the [sanitizer package guide](../packages/sanitize/README.md)
and [security threat model](../SECURITY.md) before choosing an adapter. If the
application preserves custom elements or attributes, extend the policy
explicitly with `policyForPreserved`; a permissive "trust editor output" mode
would be a security vulnerability.

## Image upload

URL insertion works without configuration. File selection, paste, and drop need
an application-owned upload endpoint:

```ts
import { registerImageUploader } from '@openleaf-editor/element'

registerImageUploader(async (file) => {
  const body = new FormData()
  body.append('file', file)
  const response = await fetch('/media', { method: 'POST', body })
  if (!response.ok) throw new Error('The image could not be uploaded.')
  return response.json()
})
```

Validate file type, size, authorization, and the returned URL on the server. The
result may be a URL string or an object with `src` and optional `alt`, `title`,
`width`, and `height`. OpenLeaf deliberately has no `data:` URL fallback. The
picker and drop path accept JPEG (including `.jfif`), PNG, GIF, WebP and AVIF;
HEIC/HEIF is refused with a live-region message rather than converted.

## No-build applications

OpenLeaf's demo uses a prebuilt `openleaf.min.js` IIFE and matching optional
plugin bundles. A no-build application may self-host those files, loading the
core bundle before plugin bundles. Treat the set as one version: do not combine
files from different builds, and do not use the mutable live-demo URL as a
production CDN. npm packages are the preferred installation path for
applications that already have a bundler.

## Verify the result

An integration is complete only after these checks pass:

- The application builds in both its server and browser targets, when it has
  both.
- Initial HTML appears and editing updates exactly one application state or
  bound textarea.
- Form submission or the save handler receives the current HTML.
- Reloading the saved value preserves supported and application-specific
  markup as intended.
- The editor has an accessible name and can be reached by keyboard.
- A paste from Word or Google Docs retains text and list structure. A paste from Excel retains the copied grid as a table.
- Server-side sanitization removes scripts, event-handler attributes, unsafe
  URLs, unapproved embeds, and disallowed CSS.
- Every configured toolbar item is registered; OpenLeaf emits a console warning
  for an unknown ID.
- The application's existing unit, type, build, and browser checks still pass.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `no toolbar item registered` warning | The plugin was not installed, its installer was not called, or the toolbar ID is misspelled. |
| A plugin appears installed but its nodes or controls do not work | Multiple OpenLeaf or ProseMirror versions were bundled, or a schema extension loaded after the editor was built. |
| Angular production build asks for the JIT compiler | The withdrawn Angular wrapper was installed; use the custom element recipe above. |
| Vue reports `Failed to resolve component: openleaf-editor` | The direct custom element was used without `isCustomElement`; use the Vue wrapper or configure the compiler. |
| The editor works in development but SSR fails | Report the offending OpenLeaf entry point; all published entries are tested without a DOM. Do not paper over it with a client-only dynamic import. |
| Alignment, colour, or embeds disappear after saving | The server sanitizer is missing OpenLeaf's DOMPurify hooks or uses a policy that does not cover preserved markup. |
| Changing a controlled value adds undo steps or loops | Compare values before assignment and use the framework wrapper's binding rather than a second custom listener. |

## Public references

- [`<openleaf-editor>` API](api-reference.md) — attributes, properties, events,
  form behavior, and re-exported extension functions
- [Security](../SECURITY.md) — threat model, preservation policy, plugin trust,
  CSP, and vulnerability reporting
- [Project README](../README.md) — feature overview, toolbar IDs, package index,
  and beta limitations
- [Authoring plugins](authoring-plugins.md) — extension contracts and timing
- [React](../packages/react/README.md), [Vue](../packages/vue/README.md), and
  [Angular](../packages/angular/README.md) framework-specific details

If this guide conflicts with the public TypeScript surface, the implementation
and tests are authoritative; please report the documentation mismatch.

## CMS module styles

For a trusted CMS page-builder module whose design lives in embedded `<style>`
blocks, set `preserve-styles` **before mounting** the custom element:

Set `preserve-radios` before mounting to keep standalone and wrapped radio inputs in trusted CMS carousel markup. The editing canvas omits the controls so they cannot change the host form. Saved HTML retains the radio type, ID, class, name, value, checked and disabled states, title, and accessibility and data attributes. Forms and other input types still follow the default filtering policy.

```html
<openleaf-editor for="module-description" preserve-styles aria-label="Module content"></openleaf-editor>
```

React forwards the boolean `preserve-styles` prop; Vue accepts the boolean
`preserveStyles` prop (or `:preserve-styles` in a template).

This is an application trust decision, not a setting for public comments or
other untrusted authors. The ordinary editor and default sanitizer still drop
style blocks. A CMS enabling the option must make its corresponding server-side
CSS policy explicit; the default sanitizer will remove the preserved blocks.
Scripts, event handlers and unsafe markup continue through the usual filtering.

Leading and nested style blocks are extracted in document order into inert
`embeddedStyles` document attributes. Saved HTML emits them as leading style
blocks, keeping CSS text and media conditions. Style tag placement and unrelated
style-tag attributes are not retained. Value assignment, Source, form reset,
undo and imported HTML body content preserve this metadata. The importer's
existing body extraction still excludes styles found only in an HTML file's head. Rich-text clipboard paste uses the
ordinary filtering; paste a complete module through Source instead.

The canvas adopts a constructed stylesheet under a native CSS `@scope` rooted
at this editor alone; original style elements never enter the live editing DOM.
`html`, `body` and `:root` selectors at the start of a selector map onto the
canvas. Style rules and media/supports/container/layer grouping rules render.
Document-global definitions (`@import`, `@font-face`, keyframes, `@property`)
remain in saved HTML but are not activated in the editing canvas. Supply trusted
fonts and animation definitions through integrator-owned `content-css` files.
Preview/Print use their isolated documents and the saved style blocks.

Rendering requires constructable stylesheets and CSS `@scope` in the browser.
This is styling isolation, not an HTML/CSS security sandbox: only enable it for
trusted module authors. It does not turn preserved opaque HTML structures into
editable prose; those structures remain editable through Source.

### Isolated module viewport

Set `canvas="iframe"` **before mount** on a full editor when module CSS uses
viewport units, media queries, or a different root font size from the admin.
The toolbar and Source textbox stay in the host document; the editable region
has its own browsing context. Inline editors keep the shared-document canvas.

```html
<openleaf-editor for="module-description" canvas="iframe" preserve-styles
  content-css="/css/published-content.css" aria-label="Module content"></openleaf-editor>
```

The frame width follows the editor. Its height defaults to 300px and is set by
`--openleaf-canvas-height` or CSS targeting `.ol-canvas-frame`. It is a fixed
viewport; `autoresize` does not grow it. Host typography does not inherit into
the frame: supply the published content styles through `content-css`, including
the desired `html` root font size. Stylesheet URLs resolve against the host's
base URL and relative assets resolve against their stylesheet URL. Those links
are loaded only in the frame and can be changed after mount.

With `preserve-styles`, embedded CSS is retained exactly as before but rendered
in the frame without rewriting selectors. Root rules, viewport units, media
queries, fonts, keyframes and property registrations stay inside that document.
Constructed stylesheets do not load `@import`; use `content-css` links instead.
CSS loaded while a modal is hidden renders when the frame becomes visible.
Toolbar formatting, Source, undo, form binding, Preview, Find and file import
continue to use the owning editor. Moving an editor rebuilds the frame's view
from its state so document content and undo history survive.

The iframe uses `sandbox="allow-same-origin allow-scripts"` because WebKit
otherwise suppresses the editor's keyboard and selection callbacks. It is
**layout isolation, not a security boundary**. Authored HTML still passes through
the same schema and URL filtering before DOM insertion; it is never assigned
to `srcdoc` or `document.write`. Server-side sanitization remains required.

For the core HTML API, use `parseHtml(html, { preserveStyles: true })` or
`roundTrip(html, { preserveStyles: true })`. If passing an explicit schema, build
it with `coreSchema({ preserveStyles: true })` or
`createSchema(extensions, { preserveStyles: true })`. The ordinary schema remains
unchanged. Plugins replacing a document must carry its `embeddedStyles` attrs
with `tr.setDocAttribute`, just as they carry the replacement content.
