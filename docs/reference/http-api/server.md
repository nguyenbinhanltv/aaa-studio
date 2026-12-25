# The server

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/server.json`.

## health

Says that the local API answers.

- `GET /health`, without a key
- An agent: look
- Get `{ ready: true }`

```http
GET http://127.0.0.1:47831/health
```

```json
{"ready":true}
```

## index

What is here: the projects this API has open, and where to go on.

- `GET /studio-api/v1`, without a key
- On a hosted Studio: `GET /api/v1`
- An agent: look
- Get `{ name: "AAA Studio", version: string | null, description: string, part: string, groups: { <string>: string }, keys: string, projects: ({ id: string, name: string, kind: "package" | "local" | "listed", editable: boolean, contents: string, history: string })[], sending: string | null, fetching?: boolean }`
  - `version`: The commit it runs from; null for a copy without Git.
  - `description`: The address of the whole description.
  - `part`: The address of one group's part of it.
  - `groups`: The groups that go into that address, with their names.
  - `keys`: The file that holds the read key of a project; on a hosted Studio, the page where a person makes one.
  - `sending`: The project that is on its way to the Studio online, or waits there for the user's yes; always null on a hosted Studio.
  - `fetching`: Whether one comes from there to this computer.

```http
GET http://127.0.0.1:47831/studio-api/v1
```

```json
{
  "name": "AAA Studio",
  "version": "4c1d5e0f9b1a4c1d5e0f9b1a4c1d5e0f9b1a4c1d",
  "description": "/studio-api/v1/openapi.json",
  "part": "/studio-api/v1/openapi/{group}.json",
  "groups": {"projects":"Projects","notes":"Notes of the user"},
  "keys": "<AAA_HOME>/sessions/<project>/read.key",
  "projects": [
    {
      "id": "studio-demo",
      "name": "Studio Demo",
      "kind": "package",
      "editable": true,
      "contents": "/studio-api/v1/projects/studio-demo/contents",
      "history": "/studio-api/v1/projects/studio-demo/history"
    }
  ],
  "sending": null
}
```

## description

The description of the API in OpenAPI 3.1, all of it: several hundred KB. Ask for one group instead: description.group.

- `GET /studio-api/v1/openapi.json`, without a key
- On a hosted Studio: `GET /api/v1/openapi.json`
- An agent: look
- Get `{ openapi: string, info: object, paths: object, … }`

```http
GET http://127.0.0.1:47831/studio-api/v1/openapi.json
```

```json
{"openapi":"3.1.0","info":{"title":"AAA Studio","version":"1"},"paths":{}}
```

## description.group

The part of that description with the calls of one group, whole in itself.

- `GET /studio-api/v1/openapi/{group}.json`, without a key
- On a hosted Studio: `GET /api/v1/openapi/{group}.json`
- An agent: look
- Path `group`: `"server" | "projects" | "document" | "changes" | "models" | "catalogue" | "notes" | "packages" | "jobs" | "characters" | "making" | "requests" | "workshop" | "effects" | "checks" | "windows"`
- Get `{ openapi: string, info: object, paths: object, … }`

```http
GET http://127.0.0.1:47831/studio-api/v1/openapi/notes.json
```

```json
{"openapi":"3.1.0","info":{"title":"AAA Studio · Notes of the user","version":"1"},"paths":{}}
```

## admin.page

The admin page: the owner pastes a key and looks at the catalogue, decides on packages and starts jobs.

- `GET /`, without a key
- An agent: never
- Get the page

```http
GET http://127.0.0.1:47831/
```

## admin.script

The script of the admin page.

- `GET /app.js`, without a key
- An agent: never
- Get the script

```http
GET http://127.0.0.1:47831/app.js
```

## admin.style

The styles of the admin page.

- `GET /style.css`, without a key
- An agent: never
- Get the styles

```http
GET http://127.0.0.1:47831/style.css
```

## online.open

Leads the user's browser to the page of the Studio online where they read what comes, so that this computer learns whose account it goes to. The user opens the "link" of a sending in the state "account" themselves. A good one answers 303 and leads on; one that no longer works, or a program that is no browser, gets this page.

- `GET /online/{link}`, without a key
- An agent: never
- Path `link`: `string`
- Query `word` (may be left out): What the site gives the browser with the yes to a project that comes here (fetching). It leaves the address at once. `string`
- Query `lang` (may be left out): `string`
- Get how it stands with a project that comes here, for the browser that brought the word; else a page that says that the link does not work any more

```http
GET http://127.0.0.1:47831/online/4fJ2mT9xQ0aLr7VbYk3ZsA
```

## online.answer

The form of that page: what the user chose for a project that comes into one on this computer, or that they stop it. It takes a form of at most 256 KB, from the browser that came with the word of the site and from no other: a cookie of this page tells it. It answers 303 back to the page.

- `POST /online/{link}`, without a key
- An agent: never
- Path `link`: `string`
- Send the fields of the page: "do" (yes or stop), the state it showed, and an answer to each question.
- Get the page again, when a question is open or something changed

```http
POST http://127.0.0.1:47831/online/4fJ2mT9xQ0aLr7VbYk3ZsA
Content-Type: application/x-www-form-urlencoded

do=stop
```


A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
