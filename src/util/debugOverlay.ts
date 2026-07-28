// What the UIMaster is currently pointing at — the active screen, child and component — kept
// as a small key/value record for whoever wants to look.
//
// It used to put itself on screen whenever debug was on (i.e. every dev build), which made it a
// permanent fixture in the corner of a game nobody had asked to debug, sitting over whatever was
// drawn there. It is **hidden by default** now: read {@link entries} and render it inside your
// own dev overlay (the usual shape is one panel behind one key), or call {@link show} and take
// the built-in table as it comes.

const values: Record<string, unknown> = {};
const updater = document.createElement('div');
let mounted = false;

updater.style.position = 'fixed';
updater.style.top = '0';
updater.style.left = '0';
updater.style.zIndex = '9999';
updater.style.color = 'blue';
updater.style.background = 'rgba(255,255,255,0.7)';
updater.style.display = 'none';

export const update = (key: string, value: unknown): void => {
	values[key] = value;
	renewTable();
};

export const remove = (key: string): void => {
	delete values[key];
	renewTable();
};

/** A copy of everything being tracked, for a host that renders it in its own overlay. */
export const entries = (): Record<string, unknown> => ({ ...values });

const renewTable = (): void => {
	if (updater.style.display === 'none') return; // nothing is looking — don't build the string
	updater.innerHTML = `
    <table>
        <tr>
            <th>key</th>
            <th>value</th>
        </tr>
        ${Object.keys(values)
			.map(
				(key) => `
            <tr>
                <td>${key}</td>
                <td>${values[key]}</td>
            </tr>
        `
			)
			.join('')}
    </table>
    `;
};

export const show = (_root?: HTMLElement): void => {
	if (_root && !mounted) {
		_root.appendChild(updater);
		mounted = true;
	}
	updater.style.display = 'block';
	renewTable();
};

export const hide = (): void => {
	updater.style.display = 'none';
};

/** Show/hide the built-in table; pass `force` to set it outright. Returns the new state. */
export const toggle = (force?: boolean, root?: HTMLElement): boolean => {
	const next = force ?? updater.style.display === 'none';
	if (next) show(root);
	else hide();
	return next;
};
