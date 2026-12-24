# Windows open to agents

<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->

A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: `http://127.0.0.1:47831/studio-api/v1/openapi/windows.json`.

## windows.list

The windows of the Studio the user opened to agents. Only the user opens one, in the window itself.

- `GET /__studio/windows`, on the Studio's own server
- An agent: look
- Get `{ window: string, project: string, busy: boolean }[]`
- Refused with 403: The call did not come from the Studio's page or a program of this computer.

```http
GET http://localhost:5173/__studio/windows
X-Studio: 1
```

```json
[{"window":"w1","project":"studio-demo","busy":false}]
```

## windows.call

Has an open window tell where it is, open a place, run a command, take a picture or measure a frame, and waits for its answer. What each takes is under the tools window_state, window_open, window_run, take_picture and window_cost. A window does one call at a time. The user ends it with Esc; a call that waits then answers 409, and is not to be tried again.

- `POST /__studio/windows/call`, on the Studio's own server
- An agent: look
- Send `{ does: "state" | "open" | "run" | "picture" | "cost", args?: object, by?: string, window?: string, project?: string }`
  - `by`: The name of your program, for the user to read in the window.
  - `window`: Which one, where several are open.
  - `project`: Only a window with this project.
- Get `{ window: string, answer: any, picture?: string }`
  - `window`: "w" and a number; a window has a new one each time it is opened to agents.
  - `picture`: A JPEG, base64.
- Refused with 400: It names nothing a window does.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 404: No window is open to agents, or none with this project.
- Refused with 409: The window did not do it, and why; the user stopped you; or several windows are open and the call names none.
- Refused with 413: The call is longer than 256 KB.
- Refused with 504: The window has not finished: it loads, or sleeps in the background.

```http
POST http://localhost:5173/__studio/windows/call
X-Studio: 1
Content-Type: application/json

{"does":"open","args":{"item":"hiyuki","clip":"HYK_H1","frame":40},"by":"Codex"}
```

```json
{
  "window": "w1",
  "answer": {
    "project": "studio-demo",
    "workspace": "animation",
    "item": {"id":"hiyuki","name":"HIYUKI"},
    "clip": {"name":"HYK_H1","frame":40,"frames":78,"fps":60,"playing":false}
  }
}
```

## windows.line

The line of a window the user opened to agents: the calls come down it.

- `GET /__studio/windows/line`, on the Studio's own server
- An agent: never
- Get Server-Sent Events: `window` with its id, `call` with what to do, `drop` for a call nobody waits for any more
- Refused with 400: It names no project.
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 409: Three windows are open to agents already.

```http
GET http://localhost:5173/__studio/windows/line?project=studio-demo
X-Studio: 1
```

## windows.answer

A window answers a call.

- `POST /__studio/windows/answer`, on the Studio's own server
- An agent: never
- Send `{ call: string, answer?: any, picture?: string, error?: string }`
  - `picture`: A JPEG, base64.
- Get `{ ok: true }`
- Refused with 403: The call did not come from the Studio's page or a program of this computer.
- Refused with 404: Nobody waits for this call.
- Refused with 413: The answer is longer than 16 MB.

```http
POST http://localhost:5173/__studio/windows/answer
X-Studio: 1
Content-Type: application/json

{"call":"6f1c2b7e-3a7d-4a51-9a55-0f3d6a3f8c11","answer":{"project":"studio-demo"}}
```

```json
{"ok":true}
```


A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).
