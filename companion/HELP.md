## Pinnacle Dynamo

Controls Pinnacle Dynamo through its built-in API: slides and groups, macros, overlays, background and announcements media, audio, clearing layers and the stage screen. Button states and variables update live.

### Requirements

Timers need a version of Pinnacle Dynamo with the timer API (`/timers`). With an older app version the timer actions fail and log an error, and no timer variables appear.

### Setup

1. In Pinnacle Dynamo, open **Settings → API**.
2. If Companion runs on **another computer**, tick **Allow network access**. An API key is generated; copy it. Use one of the addresses shown next to IP.
3. In this connection, set **Host**, **Port** (5010 unless you changed it) and **API key**.
   On the same computer, use `127.0.0.1` and leave the key empty.

The connection turns green once it receives live status. A red "authentication failure" means the key is wrong or missing.

### Actions

- **Presentation**: next/previous slide or group, go to a group by name (pressing "Chorus" again walks through each chorus), go to a slide number, select or show playlist items.
- **Clear**: all layers, or slide, media, announcements, audio or overlays. "All layers" clears announcements too, as Clear All in the app does. Clearing announcements needs a Pinnacle Dynamo version with it in its API.
- **Macro**: run any macro.
- **Overlay**: show, hide or toggle an overlay slide.
- **Audio** and **Media**: transport, seek, volume, mute, playlists.
- **Stage**: show or clear a message, change the layout.
- **Timers**: start, stop, toggle or reset one timer or all of them; add or take away time; make a timer a countdown of a given length or a count to a time of day, and optionally start it. Pick a timer from the list or type its name. Changing a timer's length resets it, as it does in the app.
- **Find my mouse**: move the mouse pointer to the centre of the Pinnacle Dynamo window, as Tools > Find My Mouse does.
- **Refresh macros, overlays and playlists**: reload the dropdowns and presets after changing them in the app. This also happens on every reconnect.

Playlist item numbers follow the loaded playlist, so they change when it is reordered. Prefer group names and next/previous where you can.

### Feedbacks

Group is live, audio state, audio muted, media layer state, overlay slide is live, stage message shown, timer state, timer has overrun, timer time at or below a number of seconds, layer has something on it (slide, media, announcements, audio, overlays or any).

### Variables

`presentation_name`, `presentation_arrangement`, `presentation_list`, `slide_number`, `slide_count`, `group`,
`audio_state`, `audio_track`, `audio_elapsed`, `audio_remaining`, `audio_duration`, `audio_volume`, `audio_muted`,
`media_bg_state`, `media_bg_name`, `media_bg_elapsed`, `media_bg_remaining`, `media_ann_state`, `media_ann_name`, `media_ann_remaining`,
`overlays_live_count`, `overlays_live`, `stage_message`, `timers_running`,
`layer_slide`, `layer_media`, `layer_announcements`, `layer_audio`, `layer_overlays`, `layers_any` (true or false; blank with an app version that does not report them), `layers_uncleared` (names of the layers with something on them).

Each timer also has `timer_N_name`, `timer_N_time` and `timer_N_state`, numbered from 1 in the order of the app's Timers panel. Reordering timers in the app renumbers them.

### Presets

Presentation navigation, clear buttons (lit red while their layer has something on it, as in the app), one button per macro (with its icon and colour) and per overlay slide (lit while live), audio and media transport, stage messages, timers (start/stop showing the time, reset, plus and minus one minute, and start, stop or reset all), and Find my mouse.
