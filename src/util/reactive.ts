// A tiny write-notifier for plain data. It exists for one reason: a data-driven component
// (DguMenuList) is handed an array the app keeps and edits in place —
// `list.items[2].disabled = true`, `list.items.push(row)` — and the component has no way to
// hear about that. Wrapping the array in a proxy turns every write, however deep, into one
// `requestUpdate()`.
//
// Deliberately not a general reactivity system: no computed values, no dependency tracking,
// no batching of its own (requestUpdate is already microtask-batched).

/**
 * Wrap `root` so that any property write inside it — including inside nested objects and
 * arrays — calls `notify()`. Reads return the same proxy instance for the same object, so
 * identity comparisons (`items[0] === items[0]`, `indexOf`) still behave.
 *
 * Functions are returned unwrapped: an item's `callback` must stay callable and comparable
 * as-is. Array methods still notify, because they mutate through the proxy's own traps.
 */
export function reactive<T extends object>(root: T, notify: () => void): T {
	const cache = new WeakMap<object, unknown>();
	const wrap = <V extends object>(o: V): V => {
		const hit = cache.get(o);
		if (hit) return hit as V;
		const p = new Proxy(o, {
			get(t, k, r) {
				const v = Reflect.get(t, k, r);
				return v !== null && typeof v === 'object' ? wrap(v as object) : v;
			},
			set(t, k, v, r) {
				const before = Reflect.get(t, k, r);
				const ok = Reflect.set(t, k, v, r);
				if (ok && before !== v) notify();
				return ok;
			},
			deleteProperty(t, k) {
				const had = Reflect.has(t, k);
				const ok = Reflect.deleteProperty(t, k);
				if (ok && had) notify();
				return ok;
			},
		});
		cache.set(o, p);
		return p as V;
	};
	return wrap(root);
}
