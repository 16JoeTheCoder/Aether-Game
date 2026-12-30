# Recorded voices
Record with `voice-booth/index.html`, then from the repo root:

    node assets/tools/asset-pipeline/import-voices.mjs <aether-voices.zip>
    godot --headless --path aether --import

Files land at `<character>/<cue id>.wav`. Any missing line shows its subtitle only (dwarves babble).
After editing the booth's tables, run the importer with `--cues`.
