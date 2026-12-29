# awwwesome

Turns the README of an awesome list into a website.

Try it with your list at [awwwesome.pages.dev](https://awwwesome.pages.dev).

> Work in progress: the package is not on npm yet, and the GitHub Action that publishes the site comes next.

```sh
awwwesome build path/to/the/list --out dist
```

It writes an `index.html` and its fonts, ready for GitHub Pages or any other host. Every link is in the page itself, so it can be read without JavaScript.

Visitors can search, filter and export the links, all or only the filtered ones, to a file that Chrome and other browsers import as bookmarks.

## Settings

Everything is optional. They go in `awwwesome.yml`, beside the README:

```yaml
title: Awesome SEO
read:
  hide: [Contributing, License]
  markers:
    "🔓": Open source
    "💰": Paid
theme:
  name: classic
  color: "#3B82F6"
```

`read` says how to understand the list, and `theme` how to show it. They are independent: any theme shows any list.

### Themes

| Name | Look |
| --- | --- |
| `classic` | A grid of cards under a header with search and filters |
| `guide` | A side menu of sections and one line for each link |
| `terminal` | A keyboard-driven list with a panel for the details |
| `poster` | A huge title and a band of solid color for each section |

These settings mean the same in every theme, and each theme has its own defaults:

| Setting | Values |
| --- | --- |
| `color` | A hexadecimal color, between quotes |
| `font` | `system`, `inter`, `plus-jakarta-sans`, `jetbrains-mono`, `archivo` |
| `mode` | `light`, `dark`, `auto` |
| `groupBy` | `section`, `marker`, `none` |
| `sortBy` | `original`, `name` |

Some themes have settings of their own: `icon` in `classic` (an emoji) and `bands` in `poster` (a list of colors).

## Configurator

The page in `app` writes `awwwesome.yml` for you. It starts from a public repository or from the bookmarks file that browsers export, which it turns into a `README.md` without sending it anywhere. The preview is made from the same file that is downloaded.

```sh
pnpm app         # http://127.0.0.1:5301
pnpm app:build   # static files in dist-app
```

## Development

The list is read by [@awesome-pages/parser](https://github.com/awesome-pages/parser), which for now is linked from `../parser` and has to be built there first.

```sh
pnpm install
pnpm test
pnpm preview   # the example in every theme, at http://127.0.0.1:5300
```

A theme is a file in `src/themes` with its defaults, its own settings, its CSS and a function that draws the page. Search, filters and shortcuts come from `src/client` through `data-*` attributes.
