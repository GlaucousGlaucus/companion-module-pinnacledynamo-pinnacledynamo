# companion-module-pinnacledynamo-pinnacledynamo

Bitfocus Companion (5.1+) module for Pinnacle Dynamo, built on `@companion-module/base` 2.2.

It talks to the app's REST API and reads live status from its `GET /events` Server-Sent Events stream.
The API key, when set, is sent as `X-API-Key`. See `companion/HELP.md` for the user guide.

## Develop

```
npm install
npm run dev        # tsc --watch into dist/
```

In Companion, set **Settings → Developer modules path** to the folder containing this one, then add the
"Pinnacle Dynamo" connection. Companion reloads the module when `dist/` changes.

## Check and package

```
npm run lint
npm run build
npm run package    # companion-module-build -> pinnacledynamo-pinnacledynamo-<version>.tgz
```

## License

MIT, see `LICENSE`. Companion requires MIT (or GPL) for modules.

## Layout

- `src/main.ts`: the instance (config, connection status, event handling, list refresh)
- `src/api.ts`: REST client and response types (mirrors the app's `src/api/*_service.py` models)
- `src/events.ts`: SSE client with reconnect and stall detection
- `src/actions.ts`, `src/feedbacks.ts`, `src/variables.ts`, `src/presets.ts`
- `src/upgrades.ts`: upgrade scripts (append only)

When the app's `/events` payloads change shape, the app bumps `EVENTS_VERSION`; update
`SUPPORTED_EVENTS_VERSION` in `src/main.ts` to match.
