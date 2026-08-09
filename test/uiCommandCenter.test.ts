import { describe, expect, it } from 'vitest';
import { UICommandCenter } from '../src/core/UICommandCenter';

type Command = { type: 'screen'; tag: string } | { type: 'game'; action: 'mount' | 'pause' | 'resume' | 'unmount' };

describe('UICommandCenter', () => {
	it('applies registered handlers once, in revision order', async () => {
		const center = new UICommandCenter<Command>();
		const seen: string[] = [];
		center.register('screen', async (command) => {
			await Promise.resolve();
			seen.push(command.tag);
		});
		expect(await center.apply({ term: 0, revision: 1, command: { type: 'screen', tag: 'lobby' } })).toBe('applied');
		expect(await center.apply({ term: 0, revision: 1, command: { type: 'screen', tag: 'lobby' } })).toBe('duplicate');
		expect(await center.apply({ term: 0, revision: 3, command: { type: 'screen', tag: 'bad-gap' } })).toBe('gap');
		expect(await center.apply({ term: 0, revision: 2, command: { type: 'screen', tag: 'rules' } })).toBe('applied');
		expect(seen).toEqual(['lobby', 'rules']);
	});

	it('serialises local screen and game handlers through one queue', async () => {
		const center = new UICommandCenter<Command>();
		const seen: string[] = [];
		center.register('screen', async (command) => {
			await Promise.resolve();
			seen.push(command.tag);
		});
		center.register('game', (command) => seen.push(command.action));
		const a = center.applyLocal({ type: 'screen', tag: 'game' });
		const b = center.applyLocal({ type: 'game', action: 'mount' });
		await Promise.all([a, b]);
		expect(seen).toEqual(['game', 'mount']);
	});

	it('replaces a snapshot monotonically', async () => {
		const center = new UICommandCenter<Command, { tag: string }>();
		const seen: string[] = [];
		center.registerSnapshot((state) => seen.push(state.tag));
		expect(await center.replace({ term: 2, revision: 4, state: { tag: 'game' } })).toBe(true);
		expect(await center.replace({ term: 2, revision: 3, state: { tag: 'stale' } })).toBe(false);
		expect(seen).toEqual(['game']);
	});

	it('requires one handler per command type', () => {
		const center = new UICommandCenter<Command>();
		center.register('screen', () => undefined);
		expect(() => center.register('screen', () => undefined)).toThrow(/already registered/);
	});
});
