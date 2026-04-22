import commonjs from '@rollup/plugin-commonjs';
import esbuild from 'rollup-plugin-esbuild';
import resolve from '@rollup/plugin-node-resolve';
import repo from "./package.json" assert { type: 'json' };

const isProduction = process.env.NODE_ENV === 'production';

const esbuildConfig = {
    target: 'es2020',
    minifySyntax: true,
    define: {
        'process.env.VERSION': `'${repo.version}'`,
        'process.env.DEBUG': 'false',
    },
    treeShaking: true,
    minify: false,
    tsconfigRaw: '{"compilerOptions":{"useDefineForClassFields":false,"experimentalDecorators":true}}',
    //plugins: [esbuildPluginTsc(),]
    //plugins: [esbuildDecorators()]
}

const plugins = [
    
    //esbuildDecorators(),
    esbuild(esbuildConfig),
    resolve({
        browser: true,
        preferBuiltins: false,
    }),
    commonjs(),
    /*
    json(),
    */
];

const sourcemap = true;//!isProduction;
const freeze=false;
const compiled = (new Date()).toUTCString().replace(/GMT/g, "UTC");

const banner = `/*!
 * ${repo.name} - v${repo.version}
 * By ${repo.author}
 * Compiled ${compiled}
 *
 * ${repo.name} is licensed under the MIT license.
 * http://www.opensource.org/licenses/mit-license
 */`;

const globals={
    controlwrap:'controlwrap',
    domgameui:'domgameui',
    //ani-lib:'ani-lib',
}


async function main() {
    const results=[];
    
    results.push(
    {
        input: "src/testGame.ts",
        external: Object.keys(repo.peerDependencies),
        output: [
            {
                //name: repo.namespace,
                banner,
                freeze,
                sourcemap,
                format: "iife",
                //file: repo.bundle,
                //file:{dir: 'dist'},
                dir: 'dist',
                globals
            },/*,
            {
                //name: repo.namespace,
                banner,
                freeze,
                sourcemap,
                format: "esm",
                dir: 'dist',
                globals
            }
            {
                banner,
                freeze,
                sourcemap,
                format: "cjs",
                file: repo.main,
                globals
            }*/
        ],
        plugins
    });     
    return results;
}


export default main();