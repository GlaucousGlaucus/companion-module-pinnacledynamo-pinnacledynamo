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
npm run check      # type-check, eslint and prettier, as CI runs them
npm run package    # companion-module-build -> pinnacledynamo-pinnacledynamo-<version>.tgz
```

## Releasing

CI (`.github/workflows/ci.yml`) runs the checks and packages the module on every push to `main`
and on pull requests.

To publish a release:

1. Set `version` in `package.json` (for example `0.2.0`) and commit it.
2. Tag that commit `v<version>` and push the tag: `git tag v0.2.0` then `git push origin v0.2.0`.

`.github/workflows/release.yml` then checks the tag matches `package.json`, runs the checks,
packages the module and creates a GitHub release with the `.tgz` attached and generated notes.
A version with a suffix, such as `0.2.0-beta.1`, becomes a prerelease. Users install the `.tgz`
from Companion's Modules page.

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
