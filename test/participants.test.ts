import { describe, it, expect } from 'vitest';
import { currentParticipant, withParticipant, PRIMARY, ParticipantRegistry } from '../src/core/participants';

describe('ambient participant context', () => {
	it('defaults to PRIMARY outside any withParticipant scope', () => {
		expect(currentParticipant()).toBe(PRIMARY);
	});

	it('withParticipant sets the ambient id for the duration of the call and restores it after', () => {
		expect(currentParticipant()).toBe(PRIMARY);
		const seen: string[] = [];
		withParticipant('P1', () => {
			seen.push(currentParticipant());
		});
		seen.push(currentParticipant());
		expect(seen).toEqual(['P1', PRIMARY]);
	});

	it('nests and restores the outer id, not PRIMARY, when the outer id isn\'t PRIMARY', () => {
		const seen: string[] = [];
		withParticipant('P1', () => {
			seen.push(currentParticipant());
			withParticipant('P2', () => seen.push(currentParticipant()));
			seen.push(currentParticipant());
		});
		seen.push(currentParticipant());
		expect(seen).toEqual(['P1', 'P2', 'P1', PRIMARY]);
	});

	it('restores the ambient id even if fn throws', () => {
		expect(() =>
			withParticipant('P1', () => {
				throw new Error('boom');
			})
		).toThrow('boom');
		expect(currentParticipant()).toBe(PRIMARY);
	});

	it('returns whatever fn returns', () => {
		expect(withParticipant('P1', () => 42)).toBe(42);
	});
});

describe('ParticipantRegistry', () => {
	it('adds, looks up, and lists participants', () => {
		const reg = new ParticipantRegistry();
		reg.add({ id: 'P0', label: 'Hocti', color: '#fff', local: true, controllerIndex: 0 });
		reg.add({ id: 'R1', label: 'Remote', color: '#000', local: false });
		expect(reg.size).toBe(2);
		expect(reg.has('P0')).toBe(true);
		expect(reg.get('R1')?.label).toBe('Remote');
		expect(reg.list().map((p) => p.id).sort()).toEqual(['P0', 'R1']);
	});

	it('local() filters to only local participants', () => {
		const reg = new ParticipantRegistry();
		reg.add({ id: 'P0', label: 'a', color: '#fff', local: true, controllerIndex: 0 });
		reg.add({ id: 'R1', label: 'b', color: '#000', local: false });
		expect(reg.local().map((p) => p.id)).toEqual(['P0']);
	});

	it('remove drops a participant', () => {
		const reg = new ParticipantRegistry();
		reg.add({ id: 'P0', label: 'a', color: '#fff', local: true });
		reg.remove('P0');
		expect(reg.has('P0')).toBe(false);
		expect(reg.size).toBe(0);
	});
});
