export type UICommand = { type: string };

export type OrderedUICommand<Command extends UICommand> = {
	term: number;
	revision: number;
	command: Command;
};

export type UISnapshot<State> = {
	term: number;
	revision: number;
	state: State;
};

export type UICommandHandler<Command extends UICommand> = (command: Command) => void | Promise<void>;
export type UISnapshotHandler<State> = (state: State) => void | Promise<void>;
export type UIApplyResult = 'applied' | 'duplicate' | 'stale' | 'gap' | 'unhandled';

/**
 * Ordered, transport-free dispatch for screens, panels and game views.
 *
 * It deliberately knows neither a DOM tag nor a room schema. The app registers command handlers
 * at its composition root; local and online authorities feed the same ordered envelopes here.
 */
export class UICommandCenter<Command extends UICommand, State = never> {
	private readonly handlers = new Map<string, UICommandHandler<Command>>();
	private snapshotHandler?: UISnapshotHandler<State>;
	private currentTerm = 0;
	private currentRevision = 0;
	private queue: Promise<void> = Promise.resolve();

	get term(): number {
		return this.currentTerm;
	}

	get revision(): number {
		return this.currentRevision;
	}

	register<Type extends Command['type']>(
		type: Type,
		handler: UICommandHandler<Extract<Command, { type: Type }>>
	): () => void {
		if (this.handlers.has(type)) throw new Error(`UICommandCenter: handler already registered for "${type}".`);
		this.handlers.set(type, handler as UICommandHandler<Command>);
		return () => {
			if (this.handlers.get(type) === handler) this.handlers.delete(type);
		};
	}

	registerSnapshot(handler: UISnapshotHandler<State>): () => void {
		if (this.snapshotHandler) throw new Error('UICommandCenter: snapshot handler already registered.');
		this.snapshotHandler = handler;
		return () => {
			if (this.snapshotHandler === handler) this.snapshotHandler = undefined;
		};
	}

	/** Apply one authoritative command. The returned promise resolves after its handler finishes. */
	apply(envelope: OrderedUICommand<Command>): Promise<UIApplyResult> {
		if (!validIndex(envelope.term) || !validIndex(envelope.revision)) return Promise.resolve('gap');
		if (envelope.term < this.currentTerm) return Promise.resolve('stale');
		if (envelope.term === this.currentTerm) {
			if (envelope.revision <= this.currentRevision) return Promise.resolve('duplicate');
			if (envelope.revision !== this.currentRevision + 1) return Promise.resolve('gap');
		} else if (envelope.term !== this.currentTerm + 1 || envelope.revision !== 0) {
			return Promise.resolve('gap');
		}
		const handler = this.handlers.get(envelope.command.type);
		if (!handler) return Promise.resolve('unhandled');
		this.currentTerm = envelope.term;
		this.currentRevision = envelope.revision;
		return this.enqueue(handler, envelope.command).then(() => 'applied');
	}

	/** Local authority convenience; still walks the same handler/queue as an online command. */
	applyLocal(command: Command): Promise<UIApplyResult> {
		return this.apply({ term: this.currentTerm, revision: this.currentRevision + 1, command });
	}

	/** Atomic late-join/reconnect/migration replacement. */
	replace(snapshot: UISnapshot<State>): Promise<boolean> {
		if (!validIndex(snapshot.term) || !validIndex(snapshot.revision) || !this.snapshotHandler) {
			return Promise.resolve(false);
		}
		if (
			snapshot.term < this.currentTerm ||
			(snapshot.term === this.currentTerm && snapshot.revision < this.currentRevision)
		)
			return Promise.resolve(false);
		this.currentTerm = snapshot.term;
		this.currentRevision = snapshot.revision;
		const handler = this.snapshotHandler;
		this.queue = this.queue.then(() => handler(snapshot.state));
		return this.queue.then(() => true);
	}

	whenIdle(): Promise<void> {
		return this.queue;
	}

	private enqueue(handler: UICommandHandler<Command>, command: Command): Promise<void> {
		this.queue = this.queue.then(() => handler(command));
		return this.queue;
	}
}

function validIndex(value: number): boolean {
	return Number.isSafeInteger(value) && value >= 0;
}
