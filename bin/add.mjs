#!/usr/bin/env node
// domgameui component installer (shadcn-style copy-to-own). Zero deps.
//   domgameui add <name...>   copy templates → ./src/components/<Name>.ts
//   domgameui add --all       copy every template
//   domgameui list            list available templates
//   flags: --dest <dir>       destination (default ./src/components)
import { readdir, mkdir, copyFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const TEMPLATES = resolve(dirname(fileURLToPath(import.meta.url)), '../templates/components');

const pascal = (name) => name.replace(/(^|-)([a-z])/g, (_, __, c) => c.toUpperCase());
const exists = (p) =>
	access(p).then(
		() => true,
		() => false
	);

async function listTemplates() {
	const files = await readdir(TEMPLATES);
	return files.filter((f) => f.endsWith('.ts')).map((f) => f.replace(/\.ts$/, ''));
}

async function main() {
	const argv = process.argv.slice(2);
	const cmd = argv[0];
	let dest = './src/components';
	const destIdx = argv.indexOf('--dest');
	if (destIdx !== -1) dest = argv[destIdx + 1];

	const available = await listTemplates();

	if (cmd === 'list' || argv.length === 0) {
		console.log('available components:\n  ' + available.join('\n  '));
		return;
	}
	if (cmd !== 'add') {
		console.log(`unknown command "${cmd}". usage: domgameui add <name...> | --all | list`);
		process.exit(1);
	}

	let names = argv.slice(1).filter((a) => !a.startsWith('--') && argv[destIdx + 1] !== a);
	if (argv.includes('--all')) names = available;
	if (names.length === 0) {
		console.log('nothing to add. try: domgameui add button  (or --all, or list)');
		return;
	}

	await mkdir(dest, { recursive: true });
	let copied = 0;
	for (const name of names) {
		if (!available.includes(name)) {
			console.warn(`skip "${name}" — not a template (see: domgameui list)`);
			continue;
		}
		const target = join(dest, `${pascal(name)}.ts`);
		if (await exists(target)) {
			console.warn(`skip "${name}" — ${target} already exists`);
			continue;
		}
		await copyFile(join(TEMPLATES, `${name}.ts`), target);
		console.log(`+ ${target}`);
		copied++;
	}
	console.log(`\ncopied ${copied} component(s) — they're yours now, edit freely.`);
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
