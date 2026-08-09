# UI command center lifecycle

Create one center at application startup, register screen/panel/game handlers before accepting
input, and dispatch both local and validated online commands through it. Replace a full snapshot
for join/reconnect/migration, then continue ordered commands. Handlers may mount/unmount views but
must not bypass the center with a second navigation path.
