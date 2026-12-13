import { THEME_COLOR_DARK, THEME_COLOR_LIGHT, THEME_KEY } from './theme';

/**
 * Inlined in <head> before any stylesheet, so data-theme and the browser chrome color are right
 * before first paint. Self-contained on purpose: it can't import anything at runtime. It mirrors
 * readThemePref, resolveTheme and applyTheme in theme.ts; the constants are interpolated, not retyped.
 * Storage and matchMedia failures fall back to the light theme (or the OS scheme when only storage fails).
 */
export const THEME_BOOT_SCRIPT = `(function(){
var mq=null;
try{mq=window.matchMedia('(prefers-color-scheme: dark)');}catch(e){}
function pref(){
try{var v=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(v==='light'||v==='dark')return v;}catch(e){}
return 'system';
}
function apply(){
var p=pref();
var t=p==='system'?(mq&&mq.matches?'dark':'light'):p;
var d=document.documentElement;
if(d.dataset.theme!==t)d.dataset.theme=t;
var m=document.head.querySelector('meta[name="theme-color"]');
if(!m){m=document.createElement('meta');m.name='theme-color';document.head.appendChild(m);}
m.content=t==='dark'?${JSON.stringify(THEME_COLOR_DARK)}:${JSON.stringify(THEME_COLOR_LIGHT)};
}
apply();
try{if(mq)mq.addEventListener('change',function(){if(pref()==='system')apply();});}catch(e){}
})();`;
