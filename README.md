# Xcellent investor website

A demonstration of the investor website for Xcellent Global Investment Consultant L.L.C., built by [Hasware](https://hasware.agency).

**Open it: https://hoomkh.github.io/xcellent/**

It has seven services shown as the floors of one tower, a guide that only quotes approved text, English with Arabic and Persian, an enquiry form, and a staff panel where every page is written, approved and published. The content is a sample. All people and enquiries in it are invented.

## Two ways to run it

| | Copy on GitHub Pages | Full site on a computer or server |
|---|---|---|
| Public pages, 3D film, Arabic and Persian | Yes | Yes |
| Guide | Built-in rules, in the visitor’s browser | Rules, and a language model if a key is set |
| Voice notes, pictures | No | With a key |
| Enquiry form | Shows how it works. Sends and stores nothing | Stores, delivers to the CRM, retries |
| Staff panel, reports, approval steps | No | Yes |

GitHub Pages only hands out files. Everything that has to remember something, or keep a key secret, needs the full site.

## Run the full site

Needs Node 22.18 or newer. There is nothing to install.

```bash
npm start
```

Site: http://localhost:4400/en/ · Panel: http://localhost:4400/staff/

The first start creates a `.env` file from [.env.example](.env.example). An OpenRouter key in it turns the models on. The file is ignored by git and must never be committed.

### Online, on Railway

Point a Railway service at this repository and generate a domain for it. [railway.json](railway.json) and the `Dockerfile` do the rest. It needs three variables:

```
DEMO=on
PREVIEW_PASSWORD=     at least 10 characters. Visitors need it before they see anything
OPENROUTER_API_KEY=   optional
```

Without a volume the demo starts fresh after every release. To keep its data, add a volume at `/data` and set `RAILWAY_RUN_UID=0`.

### Online, on your own server

A ready setup with Docker and automatic https is in [deploy/](deploy/).

The site refuses to start with unsafe settings and says which one.

## Publish the copy

```bash
npm run publish:pages
```

This runs the tests, writes the copy to `dist/` and puts it on the `gh-pages` branch, which GitHub Pages serves. [pages.json](pages.json) holds its address and whether search engines may list it. They may not while it is a demonstration.

To let GitHub do this after every push, add [deploy/github-workflow.yml](deploy/github-workflow.yml) as `.github/workflows/test.yml`.

## Checks

```bash
npm test           # about 15 seconds
npm run eval       # 115 questions to the guide
```

## Where things are

| Path | What it does |
|---|---|
| `src/gate.ts` | The only place that decides what is public |
| `src/guide/` | The guide. A model may choose a text, it never writes one |
| `src/enquiry.ts`, `src/outbox.ts`, `src/crm.ts` | Enquiries, delivery without loss or doubles, a stand-in CRM |
| `src/staff/` | The panel |
| `src/render/` | Pages, linked data, content policy |
| `src/pages/` | The copy for GitHub Pages |
| `public/a/` | Styles, the 3D city, the guide’s face |

For the people who will run it: [handover](docs/handover.md), [data and privacy](docs/data.md), [security](docs/security.md).

## Rights

All rights reserved. The code is public to be read, not to be reused.
