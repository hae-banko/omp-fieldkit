---
name: using-tern
description: Drive the Tern terminal through its `tern` CLI from bash. Use when the session runs in Tern and a long-running process (dev server, watcher, long build) should live in its own pane, when you want to read another pane's output, or when the user asks to inspect or arrange Tern sessions, tabs and panes.
---

# Using Tern

[Tern](https://stencil.so/tern) is a terminal whose session daemon keeps panes ("blocks") alive between windows. This skill covers the `tern` CLI, which works with a running Tern session or from a Tern pane. Use `--json` for structured output where supported; `tern COMMAND --help` shows the installed syntax.

## Find your bearings

- `tern ls` lists sessions, tabs and blocks with their ids. A block running omp is titled with the omp session title, so find your own pane by that title.
- `tern inspect --json` adds per-pane `program`, `cwd`, `working` and `quiet_ms`.
- Address a block as `SESSION/BLOCK` (an id, title or program name). Avoid `@focused`: it is wherever the user's cursor is, not you.

## Run a long process in its own session

Keep your work out of the user's tabs: launch the program in a named session, capture its output, and close the session when done.

```sh
S=$(tern new session dev-server --cwd /abs/path/to/repo --keep-open --json -- npm run dev)
B=dev-server/$(printf '%s\n' "$S" | sed -n 's/.*"block": *\([0-9]*\).*/\1/p')
tern capture "$B" | tail -20
# After using the server:
tern kill session dev-server
```

- `tern wait BLOCK --until exit --timeout SECONDS` waits for program exit and returns the program status (`124` for timeout). `--until idle=MS` only detects settled output, not completion.
- To drive an existing shell you own, `tern run BLOCK COMMAND...` types a command and Enter; `tern send BLOCK text '…'` types without Enter and `tern send BLOCK keys ctrl+c` interrupts.

## Show the user a file

`tern open --tab PATH[:LINE[:COL]]` opens a file block in the user's window (`--split right|down` puts it beside the current block). Use it when the user asks to see a file or a location, not as a way for you to read files.

## Known limits from WSL

If a WSL bridge opens a shell instead of honoring `-- COMMAND`, use `tern run` with an explicit `cd` to the absolute repository path. If exit waits time out on that bridge, append `; printf '__DONE_%s\n' "$?"` to the shell command and look for `__DONE_[0-9]+` in captured output; the regex excludes the echoed command.

## Policy

- Never type into, send keys to, close or kill a block you did not create unless the user asked.
- Close what you started (`tern kill session NAME`, `tern close BLOCK`) before you finish.
