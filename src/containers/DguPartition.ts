import type { Input, InputGroup } from 'controlwrap';
import { DguContainer } from './DguContainer';
import { currentParticipant, type ParticipantId } from '../core/participants';

export type PartitionOwner = ParticipantId | ParticipantId[] | undefined;

/**
 * Per-seat isolation (§19.5 of the multiplayer UI plan). `owner` says which ambient
 * participant(s) may act inside this subtree; anyone else's input never reaches it — not
 * "shown disabled", genuinely not routed. `owner === undefined` is *open*: any local
 * participant may enter (a CPU slot, or a seat nobody has claimed yet).
 *
 * domgameui does not interpret the id's format — a roster might use raw `ParticipantId`s, or
 * ids that already encode a seat (`L0..L3`, §14.1); that mapping is entirely the game's.
 *
 * Two enforcement points, both needed:
 *  - `captureInput`/`captureAllInput` refuse a non-owner's input outright (below).
 *  - Automatic cursor scanning (`DguParent.getNewCursor` via `nowSelectable`, and the
 *    auto-seat-first-selectable walk in `findAndActiveIfSelectable`) skips a partition that
 *    doesn't match, via the duck-typed `allowsParticipant()` gate in `UIInterface.isPartitioned`
 *    — so a non-owner's cursor can never even land here in the first place.
 */
export abstract class DguPartition extends DguContainer {
	static readonly tag: string = 'dgu-partition';

	owner: PartitionOwner = undefined;

	/** Does the ambient participant belong here? Defaults to whoever is routing input right now. */
	allowsParticipant(pid: ParticipantId = currentParticipant()): boolean {
		if (this.owner === undefined) return true;
		if (Array.isArray(this.owner)) return this.owner.includes(pid);
		return this.owner === pid;
	}

	/**
	 * `false` for a non-owner — the same "did not consume it" signal every other `captureInput`
	 * uses, so the press falls back to whatever handled things before reaching this container. It
	 * never even reaches the normal cursor-navigation logic below: a non-owner cannot move
	 * anything in here, not even by accident.
	 */
	captureInput(ip: Input): boolean {
		if (!this.allowsParticipant()) return false;
		return super.captureInput(ip);
	}

	captureAllInput(ipg: InputGroup): boolean {
		if (!this.allowsParticipant()) return false;
		return super.captureAllInput(ipg);
	}
}
