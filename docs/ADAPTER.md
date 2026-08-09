# UI command adapter checklist

Define a discriminated command union and deterministic host reducer outside `domgameui`. Register
one handler per mutation type. Mouse, keyboard, and gamepad submit the same intent and repeat the
same write guards. Apply only host-validated term/revision commands online; local mode uses the same
authority with zero latency. Test command ordering, async serialization, unknown types, snapshot
replacement, and direct mouse access guards.
