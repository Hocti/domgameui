# UI command center API

`UICommandCenter<Command, Snapshot>` registers handlers by command `type`, applies commands in
strict queue order, and atomically replaces a snapshot through an injected handler. `dispatch`
returns after the selected sync/async handler completes. Duplicate handler registration and unknown
types are programmer errors. DOM/game-specific meaning remains caller-owned.
