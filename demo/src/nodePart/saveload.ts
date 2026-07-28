// @ts-nocheck — uses node:fs and ini, only runs under nw.js (deps not installed in browser dev)
import {isNW} from '../env'
import ini from 'ini'
import fs from 'node:fs'

if (isNW) {
    (async () => {
        void fs;
        void ini;
        // save/load wiring goes here (nw.js only)
    })();
}