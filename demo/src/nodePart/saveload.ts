import {isNW} from '../env'
import ini from 'ini'
import fs from 'node:fs'

if(isNW){
    (async()=>{
        console.log('fs',fs,ini)
        //
    })();
}else{
    (async()=>{
        
    })();
   // console.log('not in node-webkit')
}