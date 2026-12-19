## Pinnacle Dynamo

Controls Pinnacle Dynamo through its built-in API: slides and groups, macros, overlays, background and announcements media, audio, clearing layers and the stage screen. Button states and variables update live.

### Setup

1. In Pinnacle Dynamo, open **Settings → API**.
2. If Companion runs on **another computer**, tick **Allow network access**. An API key is generated; copy it. Use one of the addresses shown next to IP.
3. In this connection, set **Host**, **Port** (5010 unless you changed it) and **API key**.
   On the same computer, use `127.0.0.1` and leave the key empty.

The connection turns green once it receives live status. A red "authentication failure" means the key is wrong or missing.

### Actions

- **Presentation**: next/previous slide or group, go to a group by name (pressing "Chorus" again walks through each chorus), go to a slide number, select or show playlist items.
- **Clear**: all layers, or slide, media, audio or overlays.
- **Macro**: run any macro.
- **Overlay**: show, hide or toggle an overlay slide.
- **Audio** and **Media**: transport, seek, volume, mute, playlists.
- **Stage**: show or clear a message, change the layout.
- **Find my mouse**: move the mouse pointer to the centre of the Pinnacle Dynamo window, as Tools > Find My Mouse does.
- **Refresh macros, overlays and playlists**: reload the dropdowns and presets after changing them in the app. This also happens on every reconnect.

Playlist item numbers follow the loaded playlist, so they change when it is reordered. Prefer group names and next/previous where you can.

### Feedbacks

Group is live, audio state, audio muted, media layer state, overlay slide is live, stage message shown.

### Variables

`presentation_name`, `presentation_arrangement`, `presentation_list`, `slide_number`, `slide_count`, `group`,
`audio_state`, `audio_track`, `audio_elapsed`, `audio_remaining`, `audio_duration`, `audio_volume`, `audio_muted`,
`media_bg_state`, `media_bg_name`, `media_bg_elapsed`, `media_bg_remaining`, `media_ann_state`, `media_ann_name`, `media_ann_remaining`,
`overlays_live_count`, `overlays_live`, `stage_message`.

### Presets

Presentation navigation, clear buttons, one button per macro (with its icon and colour) and per overlay slide (lit while live), audio and media transport, stage messages, and Find my mouse.
