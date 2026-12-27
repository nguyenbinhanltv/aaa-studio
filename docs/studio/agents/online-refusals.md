# Agents: when sending online says no

What to do when [sending a project online](online.md) or [bringing one back](back.md) does not work. [Start](../agents.md)

| It says | Do |
|---|---|
| There is no `receive_project` | The user connects the server (`node tools/studio/connect.mjs --online`), or gives your program **May edit** on the page **Programs and keys**. It needs Premium |
| `ALL_PROJECTS` | A new project needs a program with **all projects**. Into one that is there, the program needs only that one |
| `AGENTS_LOOK_ONLY` | The project that would change does not let agents edit. The user opens it and switches it on: **Assets**, **Agents** |
| `DELIVERY_ELSEWHERE` | The ticket is for another project than the one you send. Look at `online` again, and ask for a new ticket |
| `DELIVERY_LIMIT` | The two together are more than a project holds, or differ in more than 2,000 things. Say so and stop: the user takes something out first, or sends it as a new project |
| `SEND_SHIPPED` | It is a package, and the Studio online has it too: ask for a ticket with its own id as `project` |
| `SEND_MANY` | More than one delivery takes. Ask the user what stays: ids go into `without`, and notes stay when `notes` is left out |
| `SEND_CHANGED` | Something was changed at that moment: send the same call again |
| `SITE_OLDER`, `DELIVERY_NEWER` | The server has to be updated first. Say so and stop |
| `TICKET_USED` | Ask the tool that gave it for a new one |
| `SEND_ACCOUNT` | The ticket is of another account than the one this computer is used with. Stop and tell the user: it may be somebody else's. Only if they say that they changed accounts: `node tools/studio/connect.mjs --online --remove`, connect again, and a new ticket |
| `DELIVERY_KIND` | The ticket is for something else. One of `add_model` brings one model, with the command that came with it. For a project the ticket comes from the other side: `receive_project` online for sending, `send_project` online for bringing back |
| `DELIVERY_AGREED` | The user had said yes before you kept something back, or asked for the notes too. They stop the delivery on its page, then you begin a new one |
| `SEND_BUSY`, `DELIVERY_OPEN` | Another project is on its way: wait for it, or the user stops it on **Programs and keys** |

One project goes at a time. It waits an hour for the yes, and then has a day.
