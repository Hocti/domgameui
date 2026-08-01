/**
 * Multi-cursor identity (§14 of docs/multiplayer-ui-plan.html). Everything single-participant
 * keeps working unmodified because the ambient id defaults to, and nothing here ever changes it
 * away from, {@link PRIMARY} unless a caller explicitly opts in via {@link withParticipant}.
 */

export type ParticipantId = string;

/** The one participant that exists on every single-player path. */
export const PRIMARY: ParticipantId = 'P0';

export type Participant = {
	id: ParticipantId;
	/** Display name for a cursor label — the game's business, not domgameui's. */
	label: string;
	/** CSS color for this participant's cursor ring / `data-active-by` highlight. */
	color: string;
	local: boolean;
	/** Only set for a local participant — the controlwrap device index driving them. */
	controllerIndex?: number;
};

let current: ParticipantId = PRIMARY;

/** Who is "doing this" right now — read by every cursor-slot getter/setter in the framework. */
export function currentParticipant(): ParticipantId {
	return current;
}

/**
 * Run `fn` with `id` as the ambient participant, then restore whatever it was before.
 *
 * **Must be synchronous.** The ambient id is a single module-level variable, not a per-call
 * context — an `await` or a `setTimeout` inside `fn` would let some other caller's `withParticipant`
 * (or the idle default) overwrite `current` before `fn` resumes, and the write would land in the
 * wrong participant's slot. Any cursor operation that genuinely needs to cross an async boundary
 * (a `requestAnimationFrame` retry, a re-render's `setTimeout`) must capture `currentParticipant()`
 * up front and re-open a fresh, synchronous `withParticipant(captured, …)` inside the callback —
 * see `DguParent.updated()` for the pattern.
 */
export function withParticipant<T>(id: ParticipantId, fn: () => T): T {
	const prev = current;
	current = id;
	try {
		return fn();
	} finally {
		current = prev;
	}
}

/**
 * Who exists right now. domgameui never populates this itself — the game adds/removes
 * participants as seats fill and empty (local controllers, remote peers) and owns the id format
 * entirely (§14.1: a stable per-seat name, a `{peerId}#{seat}` string, whatever it needs).
 */
export class ParticipantRegistry {
	private byId = new Map<ParticipantId, Participant>();

	add(p: Participant): void {
		this.byId.set(p.id, p);
	}

	remove(id: ParticipantId): void {
		this.byId.delete(id);
	}

	get(id: ParticipantId): Participant | undefined {
		return this.byId.get(id);
	}

	has(id: ParticipantId): boolean {
		return this.byId.has(id);
	}

	get size(): number {
		return this.byId.size;
	}

	list(): Participant[] {
		return [...this.byId.values()];
	}

	local(): Participant[] {
		return this.list().filter((p) => p.local);
	}
}
