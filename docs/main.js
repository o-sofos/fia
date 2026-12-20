function Y(e,t){return`[Fia ${e}] ${t} See https://o-sofos.github.io/fia/#/errors#${e.toLowerCase()}`}var ze=0,Fe=[],Ye=[],I=void 0,qe=0,ie=0,Ve=[],He=!1,Ge=void 0;function Je(){return{owned:void 0,parent:G,context:void 0}}var G=void 0;function P(e){if(G)(G.owned??=[]).push(e)}function Lt(){return G}function Xe(e){let t=Je();return xe(t,()=>ee(()=>e(()=>le(t))))}function xe(e,t){let n=G;G=e;try{return t()}finally{G=n}}function le(e){let t=e.owned;if(!t)return;e.owned=void 0;for(let n=t.length-1;n>=0;n--)t[n]()}var It=Symbol("fia.catch");function ga(e,t){for(;e!==void 0;e=e.parent){let n=e.context?.[It];if(n!==void 0)return n(t),!0}return!1}function ee(e){let t=I;I=void 0;try{return e()}finally{I=t}}function se(e){let t=I;if(t!==void 0)ba(t,e)}function ba(e,t){if(t.trackedAt>e.runStart){if(t.tracker===e||e.deps.includes(t)){t.tracker=e;return}}if(t.subs===Fe)t.subs=[],t.subSlots=[];let n=e.deps.length;e.deps.push(t),e.depVersions.push(t.version),e.depSlots.push(t.subs.length),t.subs.push(e),t.subSlots.push(n),t.tracker=e,t.trackedAt=++ze}function ve(e){e.version=++qe;let t=e.subs;for(let n=0;n<t.length;n++)t[n].notify();if(ie===0)$e()}function $e(){if(He)return;He=!0;let e,t=!1;for(let n=0;n<Ve.length;n++)try{Ve[n]()}catch(a){if(!t)t=!0,e=a}if(Ve.length=0,He=!1,t)throw e}function Rt(e){let{deps:t,depVersions:n}=e;for(let a=0;a<t.length;a++){let r=t[a];if(r.refresh)r.refresh();if(r.version!==n[a])return!0}return!1}function Pe(e){let{deps:t,depSlots:n}=e;for(let a=0;a<t.length;a++){let r=t[a],o=n[a],{subs:s,subSlots:i}=r,h=s.pop(),c=i.pop();if(o<s.length)s[o]=h,i[o]=c,h.depSlots[c]=o}t.length=0,e.depVersions.length=0,n.length=0}function X(e){ie++;try{e()}finally{if(--ie===0)$e()}}function T(e){let t=!0,n=!1,a={notify(){if(t&&!n)n=!0,Ve.push(o)},deps:[],depVersions:[],depSlots:[],runStart:0,owned:void 0,parent:G,context:void 0};function r(){le(a),Pe(a);let i=I,h=G;a.runStart=++ze,I=a,G=a;try{e()}catch(c){if(!ga(a.parent,c))throw c}finally{I=i,G=h}}function o(){if(n=!1,t&&Rt(a))r()}let s=()=>{if(!t)return;t=!1,le(a),Pe(a)};if(P(s),Ge!==void 0)Ge("effect",a);return r(),s}function Gt(e,t=!1){let n={version:0,subs:Fe,subSlots:Ye,tracker:void 0,trackedAt:0},a=e,r=function(o){if(arguments.length>0){if(t)throw TypeError(Pt());if(!Object.is(a,o))a=o,ve(n);return}return se(n),a};return Object.defineProperty(r,"value",{get(){return se(n),a},set(o){if(t)throw TypeError(Pt());if(!Object.is(a,o))a=o,ve(n)}}),r[Ze]=!0,r.peek=()=>a,r}function ya(e){let t,n=!1,a=!0,r={version:0,subs:Fe,subSlots:Ye,tracker:void 0,trackedAt:0,refresh:c},o={notify(){if(a)return;a=!0;let p=r.subs;for(let f=0;f<p.length;f++)p[f].notify()},deps:[],depVersions:[],depSlots:[],runStart:0},s=!1,i=!1,h=void 0;function c(){if(!a)return;if(a=!1,n&&!s&&!Rt(o))return;s=!1,Pe(o);let p=I,f=G;o.runStart=++ze,I=o,G=void 0;let u;try{u=e()}catch(d){h=d,i=!0,n=!0,r.version=++qe;return}finally{I=p,G=f}if(!n||i||!Object.is(t,u))t=u,n=!0,i=!1,h=void 0,r.version=++qe}if(P(()=>{Pe(o),a=!0,s=!0}),Ge!==void 0)Ge("computed",o);c();let l=function(){if(c(),se(r),i)throw h;return t};return Object.defineProperty(l,"value",{get(){return l()}}),l[Ze]=!0,l.peek=()=>{if(c(),i)throw h;return t},l}var Kt=Symbol("mutable"),Pt=()=>Y("E001","Cannot write a read-only signal. Create it with $(Mut(value)), or derive it with $(() => ...)."),Ft=(e,t,n)=>Y(e,`Cannot ${t} the read-only store key "${String(n)}". Make it writable where the store is created: $(obj, "${String(n)}"), $(Mut(obj)) or Mut(value).`);function x(e){return{value:e,[Kt]:!0}}function J(e){return e!==null&&typeof e==="object"&&e[Kt]===!0}var _e=Symbol("reactive-proxy"),Ae=Symbol("raw"),We=Symbol("iterate"),Sa={push:!0,pop:!0,shift:!0,unshift:!0,splice:!0,sort:!0,reverse:!0,fill:!0,copyWithin:!0};function va(e){return function(...t){let n=I;I=void 0,ie++;try{return e.apply(this,t)}finally{if(I=n,--ie===0)$e()}}}function $t(e){if(e.length===1){ve(e[0]);return}ie++;try{for(let t=0;t<e.length;t++)ve(e[t])}finally{if(--ie===0)$e()}}function Ue(e){return e!==null&&typeof e==="object"&&_e in e}function he(e,t=!1){let n=new Map,a=new WeakMap,r,o=Array.isArray(e);function s(c){let l=n.get(c);if(!l)l={version:0,subs:Fe,subSlots:Ye,tracker:void 0,trackedAt:0},n.set(c,l);return l}if(t===!1||t instanceof Set&&t.size===0){let c=!1;for(let l in e)if(J(e[l])){c=!0;break}if(Array.isArray(e)&&!c){for(let l=0;l<e.length;l++)if(J(e[l])){c=!0;break}}if(!c){if(Array.isArray(e))for(let l=0;l<e.length;l++){let p=e[l];if(p&&typeof p==="object"&&!J(p)&&!Ue(p))e[l]=he(p,!1)}else for(let l in e){let p=e[l];if(p&&typeof p==="object"&&!J(p)&&!Ue(p))e[l]=he(p,!1)}Object.freeze(e)}}return new Proxy(e,{get(c,l,p){if(l===Ae||l==="$raw")return c;if(l===_e)return!0;let f=Reflect.get(c,l,p);if(o&&typeof f==="function"&&Sa[l]===!0)return(r??={})[l]??=va(f);if(se(s(l)),J(f)){let u=a.get(f);if(u?.mutable)return u.mutable;let d=f.value;if(d!==null&&typeof d==="object"){let b=he(d,!0);if(!u)u={},a.set(f,u);return u.mutable=b,b}return d}if(f!==null&&typeof f==="object"&&!Ue(f)){let u=typeof t==="boolean"&&t||t instanceof Set&&t.has(l),d=a.get(f);if(d){let S=u?d.mutable:d.readonly;if(S)return S}let b=he(f,u);if(!d)d={},a.set(f,d);if(u)d.mutable=b;else d.readonly=b;return b}return f},set(c,l,p,f){let u=typeof t==="boolean"&&t||t instanceof Set&&t.has(l),d=Reflect.get(c,l,f);if(!u&&J(d)){if(d.value===null||typeof d.value!=="object"){if(t===!1)t=new Set;if(t instanceof Set)t.add(l);u=!0}}if(!u)throw TypeError(Ft("E002","write",l));let b=p!==null&&typeof p==="object"&&Ae in p?p[Ae]:p,S=d!==void 0||Object.prototype.hasOwnProperty.call(c,l);if(S&&Object.is(d,b))return!0;let E=o?c.length:0;Reflect.set(c,l,b,f);let j=n.get(l);if(S&&!o){if(j)ve(j);return!0}let W=[];if(j)W.push(j);if(!S){let z=n.get(We);if(z)W.push(z)}if(o){let z=c.length;if(l!=="length"&&z!==E){let Q=n.get("length");if(Q)W.push(Q)}else if(l==="length"&&z<E)for(let Q=z;Q<E;Q++){let Vt=n.get(String(Q));if(Vt)W.push(Vt)}}if(W.length>0)$t(W);return!0},has(c,l){if(l===_e||l===Ae||l==="$raw")return!0;return se(s(l)),Reflect.has(c,l)},ownKeys(c){if(se(s(We)),Array.isArray(c))se(s("length"));return Reflect.ownKeys(c)},getOwnPropertyDescriptor(c,l){return Reflect.getOwnPropertyDescriptor(c,l)},deleteProperty(c,l){let p=typeof t==="boolean"&&t||t instanceof Set&&t.has(l);if(!p){let d=Reflect.get(c,l);if(J(d)){if(d.value===null||typeof d.value!=="object"){if(t===!1)t=new Set;if(t instanceof Set)t.add(l);p=!0}}}if(!p)throw TypeError(Ft("E003","delete",l));let f=Reflect.has(c,l),u=Reflect.deleteProperty(c,l);if(f&&u){let d=[],b=n.get(l);if(b)d.push(b);let S=n.get(We);if(S)d.push(S);if(d.length>0)$t(d)}return u}})}function m(e,...t){if(typeof e==="function")return ya(e);if(e!==null&&typeof e==="object"&&!J(e))return he(e,new Set(t));if(J(e)){if(typeof e.value==="object"&&e.value!==null)return he(e.value,!0);return Gt(e.value,!1)}return Gt(e,!0)}var Ze=Symbol("signal");function F(e){return typeof e==="function"&&e[Ze]===!0}var Le=[];function R(e){Le.push(e)}function K(){Le.pop()}function C(){return Le[Le.length-1]??document.body}function nt(e){let t=C(),n=document.createComment(e),a=document.createComment(`/${e}`);return t.appendChild(n),t.appendChild(a),{start:n,end:a}}function at(e){let t=e.end.parentNode;if(!t)return;if(t.firstChild===e.start&&t.lastChild===e.end&&t.nodeType===1){if(e.start.nextSibling===e.end)return;t.textContent="",t.appendChild(e.start),t.appendChild(e.end);return}let n=e.start.nextSibling;while(n&&n!==e.end){let a=n.nextSibling;t.removeChild(n),n=a}}function tt(e){let t=document.createDocumentFragment();R(t);try{return{frag:t,result:ee(e)}}finally{K()}}function xa(e){let t=[],n=Array(e.length);for(let o=0;o<e.length;o++){let s=e[o];if(s<0)continue;let i=0,h=t.length;while(i<h){let c=i+h>>1;if(e[t[c]]<s)i=c+1;else h=c}n[o]=i>0?t[i-1]:-1,t[i]=o}let a=new Set,r=t.length>0?t[t.length-1]:-1;while(r>=0)a.add(r),r=n[r];return a}function B(e,t,n){let a=nt("Show"),r=n===void 0?void 0:t,o=n??t,s=typeof o==="function"?o:o.then,i=typeof o==="function"?void 0:o.else,h=(p)=>r?!!r(p):!!p,c,l=m(()=>{let p=e();return c=p,h(p)});T(()=>{let p=l.value;if(at(a),!p){if(i)a.end.parentNode?.insertBefore(tt(i).frag,a.end);return}let f={last:c,retired:!1};P(()=>{f.retired=!0});let u=m(()=>{if(f.retired)return f.last;let d=e();if(h(d))f.last=d;return f.last});a.end.parentNode?.insertBefore(tt(()=>s(u)).frag,a.end)})}var Qe=new WeakMap,wa=0;function ka(e,t,n){if(n)return n(e,t);if(typeof e==="object"&&e!==null){if(!Qe.has(e))Qe.set(e,wa++);return`_o:${Qe.get(e)}`}return`${typeof e}:${e}`}function U(e,t,n){let a=nt("Each"),r=[],o=new Map;P(()=>{for(let i of r)le(i.owner)});let s=(i,h,c)=>{let l=Je(),p=document.createDocumentFragment();R(p);try{xe(l,()=>ee(()=>t(i,h)))}finally{K()}let f=p.firstChild,u=f!==null&&f===p.lastChild?f:p;return{key:c,item:i,first:f,pending:u,owner:l}};T(()=>{let i=typeof e==="function"&&!Array.isArray(e)?e():e,h=Array(i.length),c=new Set,l=new Set;for(let u=0;u<i.length;u++){let d=i[u],b=ka(d,u,n);if(l.has(b)){console.warn(Y("W001",`Each got the key "${String(b)}" twice, so the duplicate is rendered unkeyed. Return a unique id from the key function, or remove duplicates.`)),h[u]=s(d,u,Symbol());continue}l.add(b);let S=o.get(b);if(S&&!c.has(S)&&(!n||S.item===d))c.add(S),h[u]=S;else h[u]=s(d,u,b)}let p=a.end.parentNode,f=new Map;if(r.length>0){let u=new Set;for(let d of r)if(d.first)u.add(d.first);for(let d of r){let b=[],S=d.first;while(S&&S!==a.end)if(b.push(S),S=S.nextSibling,S&&u.has(S))break;f.set(d,b)}}if(c.size===0&&r.length>0){for(let u of r)le(u.owner);at(a)}else for(let u of r){if(c.has(u))continue;le(u.owner);for(let d of f.get(u)??[])d.parentNode?.removeChild(d)}if(p)if(c.size===0){let u=a.end;for(let d=0;d<h.length;d++){let b=h[d].pending;if(b)p.insertBefore(b,u)}}else{let u=new Map;for(let E=0;E<r.length;E++)u.set(r[E],E);let d=h.map((E)=>E.pending?-1:u.get(E)??-1),b=xa(d),S=a.end;for(let E=h.length-1;E>=0;E--){let j=h[E];if(j.pending)p.insertBefore(j.pending,S);else if(!b.has(E)){let W=f.get(j)??[];if(W.length===1)p.insertBefore(W[0],S);else if(W.length>1){let z=document.createDocumentFragment();for(let Q of W)z.appendChild(Q);p.insertBefore(z,S)}}if(j.first)S=j.first}}for(let u of h)u.pending=null;r=h,o.clear();for(let u of h)o.set(u.key,u)})}var et=Object.prototype.hasOwnProperty;function Ie(e){let t=e===""?NaN:Number(e);return Number.isNaN(t)?void 0:t}function Ma(e){let t=Ie(e);if(t!==void 0)return[t,t,!1,!1];let n=e.match(/^(?:([[(])?(.+?)\.\.(.+?)([\])])?|([<>])(=?)(.+))$/);if(!n)return;if(n[5]){let o=Ie(n[7]);if(o===void 0)return;let s=!n[6];return n[5]==="<"?[-1/0,o,!1,s]:[o,1/0,s,!1]}let a=Ie(n[2]),r=Ie(n[3]);return a===void 0||r===void 0?void 0:[a,r,n[1]==="(",n[4]===")"]}function Ta(e){let t,n=et.call(e,"_")?e._:void 0;return(a)=>{let r=String(a);if(et.call(e,r))return e[r];if(typeof a==="number"){if(!t){t=[];for(let o in e){let s=o!=="_"&&et.call(e,o)?Ma(o):void 0;if(s)t.push([s,e[o]])}}for(let o=0;o<t.length;o++){let[s,i,h,c]=t[o][0];if((h?a>s:a>=s)&&(c?a<i:a<=i))return t[o][1]}}if(n)return n;throw TypeError(Y("E004",`Match has no case for "${r}" and no "_" default. List every value of the matched type, or add _: () => ... for the rest.`))}}function ce(e,t,n){let a=nt("Match"),r=n!==void 0,o=r?n:t,s=t,i=Ta(o),h,c=m(x(0)),l=typeof e==="function"?e:()=>e.value,p,f,u=m(()=>{let d=l();p=d;let b=r&&d!=null?d[s]:d,S=i(b);if(f?.handler===S)f.last=d;return S});return T(()=>{at(a);let d=u.value,b={handler:d,last:p,retired:!1};f=b,P(()=>{b.retired=!0});let S=m(()=>{if(b.retired)return b.last;let j=l();return u.value===d?j:b.last}),E=tt(()=>d(S));h=E.result,c.value=c.peek()+1,a.end.parentNode?.insertBefore(E.frag,a.end)}),m(()=>(c.value,h))}var Ea=new Set(["click","dblclick","input","change","keydown","keyup","keypress","mousedown","mouseup","mouseover","mouseout","mousemove","touchstart","touchend","touchmove","focusin","focusout","submit"]),rt=new WeakMap,Ot=new Set;function Ca(e){let t=e.type,n=e.composedPath(),a=!1;try{for(let r=0;r<n.length;r++){let o=n[r];if(!(o instanceof Element))continue;let i=rt.get(o)?.[t];if(!i)continue;if(Object.defineProperty(e,"currentTarget",{configurable:!0,value:o}),a=!0,i(e),e.cancelBubble)break}}finally{if(a)delete e.currentTarget}}function Re(e,t,n){if(Ea.has(t)){if(!Ot.has(t))document.addEventListener(t,Ca,{capture:!1,passive:!1}),Ot.add(t);let a=rt.get(e);if(!a)a={},rt.set(e,a);a[t]=n}else e.addEventListener(t,n)}function te(e,t){let n=Lt(),a=!1;if(n)P(()=>a=!0);let r=()=>{if(a)return;a=!0;let o=()=>{for(let s of t){let i=s();if(typeof i==="function")P(i)}};if(n)xe(n,()=>ee(o));else ee(o)};queueMicrotask(()=>{if(a)return;if(e.isConnected)r();else requestAnimationFrame(r)})}function _(e){return(t,n)=>{let a=document.createElement(e),r,o;if(t===void 0);else if(O(t))o=t;else if(L(t)){if(r=t,n!==void 0)o=n}if(r)H(a,r);let s=[],i=(h)=>s.push(h);if(o){let h=document.createDocumentFragment();R(h);try{o(a,i)}finally{K()}a.appendChild(h)}if(C().appendChild(a),s.length>0)te(a,s);return a}}function k(e){return(t,n,a)=>{let r=document.createElement(e),o,s,i;if(t===void 0);else if(me(t)){if(o=t,n===void 0);else if(O(n))i=n;else if(L(n)){if(s=n,a!==void 0)i=a}}else if(O(t))i=t;else if(L(t)){if(s=t,n!==void 0&&O(n))i=n}if(o!==void 0)fe(r,o);if(s)H(r,s);let h=[],c=(l)=>h.push(l);if(i){let l=document.createDocumentFragment();R(l);try{i(r,c)}finally{K()}r.appendChild(l)}if(C().appendChild(r),h.length>0)te(r,h);return r}}function Nt(e){return(t,n,a)=>{let r=document.createElement(e),o,s,i,h;if(t===void 0);else if(me(t)){if(o=t,n===void 0);else if(ot(n))s=n;else if(O(n))h=n;else if(L(n)){if(i=n,ot(a))s=a;else if(a!==void 0)h=a}}else if(O(t))h=t;else if(L(t)){if(i=t,n!==void 0&&O(n))h=n}if(o!==void 0)fe(r,o);if(i)H(r,i);if(s)Re(r,"click",s);let c=[],l=(p)=>c.push(p);if(h){let p=document.createDocumentFragment();R(p);try{h(r,l)}finally{K()}r.appendChild(p)}if(C().appendChild(r),c.length>0)te(r,c);return r}}function st(e){return(t)=>{let n=document.createElement(e);if(t)H(n,t);return C().appendChild(n),n}}function Dt(){return(e,t,n)=>{let a=document.createElement("img"),r,o,s;if(e===void 0);else if(typeof e==="string"){if(r=e,t===void 0);else if(typeof t==="string"){if(o=t,n!==void 0)s=n}else if(L(t))s=t}else if(L(e))s=e;if(r!==void 0)a.src=r;if(o!==void 0)a.alt=o;if(s)H(a,s);return C().appendChild(a),a}}function jt(){return(e,t,n)=>{let a=document.createElement("a"),r,o,s,i;if(e===void 0);else if(typeof e==="string"){if(r=e,t===void 0);else if(me(t)){if(o=t,n!==void 0)s=n}else if(L(t))s=t}else if(O(e))i=e;else if(L(e)){if(s=e,t!==void 0&&O(t))i=t}if(r!==void 0)a.href=r;if(o!==void 0)fe(a,o);if(s)H(a,s);let h=[],c=(l)=>h.push(l);if(i){let l=document.createDocumentFragment();R(l);try{i(a,c)}finally{K()}a.appendChild(l)}if(C().appendChild(a),h.length>0)te(a,h);return a}}function me(e){return typeof e==="string"||typeof e==="number"||F(e)&&(typeof e.peek()==="string"||typeof e.peek()==="number")}function ot(e){if(typeof e!=="function")return!1;if(F(e))return!1;return e.length<=1}var Aa={className:"class",htmlFor:"for",httpEquiv:"http-equiv",acceptCharset:"accept-charset",accessKey:"accesskey",autoCapitalize:"autocapitalize",autoComplete:"autocomplete",autoFocus:"autofocus",autoPlay:"autoplay",colSpan:"colspan",contentEditable:"contenteditable",crossOrigin:"crossorigin",dateTime:"datetime",defaultChecked:"checked",defaultValue:"value",encType:"enctype",enterKeyHint:"enterkeyhint",fetchPriority:"fetchpriority",formAction:"formaction",formEnctype:"formenctype",formMethod:"formmethod",formNoValidate:"formnovalidate",formTarget:"formtarget",hrefLang:"hreflang",inputMode:"inputmode",isMap:"ismap",maxLength:"maxlength",minLength:"minlength",noModule:"nomodule",noValidate:"novalidate",playsInline:"playsinline",readOnly:"readonly",referrerPolicy:"referrerpolicy",rowSpan:"rowspan",srcDoc:"srcdoc",srcLang:"srclang",srcSet:"srcset",tabIndex:"tabindex",useMap:"usemap",itemScope:"itemscope",itemType:"itemtype",itemId:"itemid",itemProp:"itemprop",itemRef:"itemref",popoverTarget:"popovertarget",popoverTargetAction:"popovertargetaction",shadowRootMode:"shadowrootmode",shadowRootDelegatesFocus:"shadowrootdelegatesfocus",shadowRootClonable:"shadowrootclonable",shadowRootSerializable:"shadowrootserializable",controlsList:"controlslist",disablePictureInPicture:"disablepictureinpicture",disableRemotePlayback:"disableremoteplayback",allowFullscreen:"allowfullscreen",attributionSrc:"attributionsrc",elementTiming:"elementtiming"},Va={value:!0,checked:!0,selected:!0,muted:!0,currentTime:!0,volume:!0,indeterminate:!0,defaultValue:!0,defaultChecked:!0,textContent:!0,innerText:!0};function Ga(e){return Va[e]===!0}function Pa(e,t,n){switch(t){case"value":if("value"in e)e.value=String(n??"");break;case"checked":if("checked"in e)e.checked=Boolean(n);break;case"selected":if("selected"in e)e.selected=Boolean(n);break;case"muted":if("muted"in e)e.muted=Boolean(n);break;case"currentTime":if("currentTime"in e)e.currentTime=Number(n??0);break;case"volume":if("volume"in e)e.volume=Number(n??1);break;case"indeterminate":if("indeterminate"in e)e.indeterminate=Boolean(n);break;case"defaultValue":if("defaultValue"in e)e.defaultValue=String(n??"");break;case"defaultChecked":if("defaultChecked"in e)e.defaultChecked=Boolean(n);break;case"textContent":e.textContent=String(n??"");break;case"innerText":e.innerText=String(n??"");break}}var Fa=new Set(["draggable","spellcheck"]);function $a(e){let t=Aa[e];if(t!==void 0)return t;if(e.length>4&&e.startsWith("aria")){let n=e.charCodeAt(4);if(n>=65&&n<=90)return"aria-"+e.slice(4).toLowerCase()}return e}function Bt(e,t,n){if(t==="class"||t==="className"||t==="classList")La(e,n);else if(t==="style")Ka(e,n);else if(Ga(t))Pa(e,t,n);else{let a=$a(t);if(n===null||n===void 0)e.removeAttribute(a);else if(typeof n==="boolean")if(Fa.has(a)||a.startsWith("aria-"))e.setAttribute(a,String(n));else if(n)e.setAttribute(a,"");else e.removeAttribute(a);else e.setAttribute(a,String(n))}}function H(e,t){for(let n in t){let a=t[n];if(a===null||a===void 0)continue;if(n.startsWith("on")&&typeof a==="function"){let r=n.slice(2).toLowerCase();Re(e,r,a)}else if(F(a))T(()=>Bt(e,n,a.value));else Bt(e,n,a)}}function La(e,t){if(t===null||t===void 0||t===!1)e.removeAttribute("class");else if(typeof t==="string")e.className=t;else if(Array.isArray(t))e.className=t.filter(Boolean).join(" ");else if(typeof t==="object"&&t!==null){let n=!1;for(let r in t)if(F(t[r])){n=!0;break}let a=()=>{let r=[];for(let o in t){let s=t[o];if(F(s)?s.value:s)r.push(o)}e.className=r.join(" ")};if(n)T(a);else a()}}function Ia(e){return typeof e==="object"&&e!==null&&"type"in e&&typeof e.type==="string"}function it(e){switch(e.type){case"rgb":return e.a!==void 0?`rgba(${e.r}, ${e.g}, ${e.b}, ${e.a})`:`rgb(${e.r}, ${e.g}, ${e.b})`;case"hsl":return e.a!==void 0?`hsla(${e.h}, ${e.s}%, ${e.l}%, ${e.a})`:`hsl(${e.h}, ${e.s}%, ${e.l}%)`;case"hwb":return e.a!==void 0?`hwb(${e.h} ${e.w}% ${e.b}% / ${e.a})`:`hwb(${e.h} ${e.w}% ${e.b}%)`;case"oklch":return e.a!==void 0?`oklch(${e.l}% ${e.c} ${e.h} / ${e.a})`:`oklch(${e.l}% ${e.c} ${e.h})`;case"lab":return e.alpha!==void 0?`lab(${e.l}% ${e.a} ${e.b} / ${e.alpha})`:`lab(${e.l}% ${e.a} ${e.b})`;case"lch":return e.alpha!==void 0?`lch(${e.l}% ${e.c} ${e.h} / ${e.alpha})`:`lch(${e.l}% ${e.c} ${e.h})`;case"oklab":return e.alpha!==void 0?`oklab(${e.l}% ${e.a} ${e.b} / ${e.alpha})`:`oklab(${e.l}% ${e.a} ${e.b})`;case"hex":return e.value;case"color":{let t=e.components.join(" ");return e.alpha!==void 0?`color(${e.space} ${t} / ${e.alpha})`:`color(${e.space} ${t})`}case"color-mix":{let t=typeof e.color1==="object"?it(e.color1):e.color1,n=typeof e.color2==="object"?it(e.color2):e.color2,a=e.percentage1!==void 0?`${e.percentage1}%`:"",r=e.percentage2!==void 0?`${e.percentage2}%`:"";return`color-mix(${e.method}, ${t} ${a}, ${n} ${r})`}}}var Ra=new Set(["animationIterationCount","aspectRatio","borderImageOutset","borderImageSlice","borderImageWidth","columnCount","flex","flexGrow","flexShrink","fontSizeAdjust","fontWeight","gridArea","gridColumn","gridColumnEnd","gridColumnStart","gridRow","gridRowEnd","gridRowStart","lineClamp","lineHeight","opacity","order","orphans","scale","tabSize","webkitLineClamp","widows","zIndex","zoom","fillOpacity","floodOpacity","stopOpacity","strokeDasharray","strokeDashoffset","strokeMiterlimit","strokeOpacity"]);function Ht(e,t){if(t===null||t===void 0)return"";if(typeof t==="number")return Ra.has(e)||e.startsWith("--")?String(t):`${t}px`;if(Ia(t))return it(t);return String(t)}function Wt(e,t,n){if(t.startsWith("--")){e.setProperty(t,n);return}if(/^(webkit|moz|ms|o)[A-Z]/.test(t)){let a="-"+t.replace(/([A-Z])/g,"-$1").toLowerCase();e.setProperty(a,n);return}try{e[t]=n}catch{e.setProperty(t,n)}}function Ka(e,t){if(typeof t==="string")e.setAttribute("style",t);else if(typeof t==="object"&&t!==null){let n=!1;for(let a in t)if(F(t[a])){n=!0;break}if(n)T(()=>{for(let a in t){let r=t[a],o=F(r)?r.value:r;Wt(e.style,a,Ht(a,o))}});else for(let a in t){let r=t[a];Wt(e.style,a,Ht(a,r))}}}function fe(e,t){if(F(t))T(()=>{e.textContent=String(t.value)});else e.textContent=String(t)}function L(e){return typeof e==="object"&&e!==null&&!F(e)&&!Array.isArray(e)}function O(e){return typeof e==="function"&&!F(e)}var M=jt(),Ut=Dt(),w=Nt("button");var A=k("h1"),we=k("h2"),ke=k("h3"),qt=k("h4");var v=k("p"),g=k("div"),lt=k("article"),Z=k("section"),_t=k("aside"),zt=k("header"),ct=k("footer"),Yt=k("main"),Jt=k("blockquote");var Xt=k("pre");var y=k("span");var Zt=k("code");var de=k("kbd");var Qt=k("td"),en=k("th"),N=k("li");var V=st("input");var tn=st("hr");var D=_("ul"),nn=_("ol");var an=_("table"),rn=_("tbody"),on=_("thead");var dt=_("tr");var ne=_("form");var sn=_("dialog"),Ke=_("nav");function ln(e,t=document.body){let n=typeof t==="string"?document.querySelector(t):t;if(!n)throw Error(Y("E101",`mount() found no element for "${t}". Check the selector, and mount after the element exists.`));if(!(n instanceof HTMLElement))throw Error(Y("E102","mount() needs an HTMLElement, not an SVG or text node."));return n.innerHTML="",Xe((a)=>{let r=e();n.appendChild(r);let o=!0;return()=>{if(!o)return;o=!1,a(),r.remove()}})}var un="http://www.w3.org/2000/svg",cn="http://www.w3.org/1999/xlink";class pn{nodes=[];appendChild(e){return this.nodes.push(e),e}}var dn={fillOpacity:"fill-opacity",fillRule:"fill-rule",strokeOpacity:"stroke-opacity",strokeWidth:"stroke-width",strokeLinecap:"stroke-linecap",strokeLinejoin:"stroke-linejoin",strokeDasharray:"stroke-dasharray",strokeDashoffset:"stroke-dashoffset",strokeMiterlimit:"stroke-miterlimit",clipPath:"clip-path",clipRule:"clip-rule",colorInterpolation:"color-interpolation",colorInterpolationFilters:"color-interpolation-filters",fontFamily:"font-family",fontSize:"font-size",fontStyle:"font-style",fontWeight:"font-weight",fontVariant:"font-variant",fontStretch:"font-stretch",textAnchor:"text-anchor",dominantBaseline:"dominant-baseline",letterSpacing:"letter-spacing",wordSpacing:"word-spacing",textDecoration:"text-decoration",shapeRendering:"shape-rendering",textRendering:"text-rendering",imageRendering:"image-rendering",pointerEvents:"pointer-events",transformOrigin:"transform-origin",vectorEffect:"vector-effect",markerStart:"marker-start",markerMid:"marker-mid",markerEnd:"marker-end",stopColor:"stop-color",stopOpacity:"stop-opacity",floodColor:"flood-color",floodOpacity:"flood-opacity",lightingColor:"lighting-color"},Oa={begin:"beginEvent",end:"endEvent",repeat:"repeatEvent"};function hn(e,t){for(let[n,a]of Object.entries(t)){if(a===null||a===void 0)continue;if(n.startsWith("on")&&typeof a==="function"){let r=n.slice(2).toLowerCase();e.addEventListener(Oa[r]??r,a)}else if(F(a))T(()=>{let r=dn[n]??n;if(n.startsWith("xlink:"))e.setAttributeNS(cn,n,String(a.value));else e.setAttribute(r,String(a.value))});else{let r=dn[n]??n;if(n.startsWith("xlink:"))e.setAttributeNS(cn,n,String(a));else e.setAttribute(r,String(a))}}}function Na(e){return typeof e==="object"&&e!==null&&!Array.isArray(e)&&!F(e)}function Da(e){return(t,n)=>{let a=document.createElementNS(un,e),r=null,o=null;if(typeof t==="function")o=t;else if(Na(t)){if(r=t,typeof n==="function")o=n}if(r)hn(a,r);if(o){let s=new pn;R(s);try{o()}finally{K()}for(let i of s.nodes)a.appendChild(i)}return C().appendChild(a),a}}function ja(e){return(t)=>{let n=document.createElementNS(un,e);if(t)hn(n,t);return C().appendChild(n),n}}var ut=Da("svg");var pt=ja("path");function Me(){let e=m(x(0)),t=m(()=>e.value*2);return g({class:"row"},()=>{w("−",()=>e.value--),v(m(()=>`${e.value} × 2 = ${t.value}`)),w("+",()=>e.value++)})}var Ba=new Set(["const","let","var","import","from","export","default","function","return","if","else","for","while","do","switch","case","break","continue","new","delete","typeof","instanceof","class","extends","implements","interface","type","enum","async","await","yield","throw","try","catch","finally","true","false","null","undefined","void","this","super","of","in","as","keyof","readonly","declare","satisfies","infer","is"]),Ha=new Set(["string","number","boolean","object","any","never","unknown","bigint","symbol"]),Wa=/\/\/[^\n]*|\/\*[\s\S]*?\*\/|`(?:[^`\\]|\\[\s\S])*`|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\b\d[\d_]*(?:\.\d+)?\b|[A-Za-z_$][\w$]*|=>|[{}()[\];,.<>:?|&=+\-*/%!~^@]|\s+|./g;function Ua(e){let t=e.match(Wa)??[],n=[];for(let a=0;a<t.length;a++){let r=t[a],o="";if(r.startsWith("//")||r.startsWith("/*"))o="c";else if(r[0]==='"'||r[0]==="'"||r[0]==="`")o="s";else if(/^\d/.test(r))o="n";else if(/^[A-Za-z_$]/.test(r)){let s=a+1;while(s<t.length&&/^\s+$/.test(t[s]))s++;let i=t[s],h=t[a-1];if(Ba.has(r)&&h!==".")o="k";else if(Ha.has(r))o="t";else if(i==="("||i==="<"&&/^[a-z$]/.test(r)&&t[s+2]!=="=")o="f";else if(/^[A-Z]/.test(r))o="t"}else if(!/^\s/.test(r))o="o";n.push({text:r,cls:o})}return n}function qa(e){let t=[];for(let n of e.split(/(\n)/)){if(n===`
`){t.push({text:n,cls:""});continue}let a=/^(\s*)(#.*)$/.exec(n);if(a){t.push({text:a[1],cls:""},{text:a[2],cls:"c"});continue}let r=n.match(/"[^"]*"|'[^']*'|\s+|[^\s"']+/g)??[],o=!0;for(let s of r)if(/^\s+$/.test(s))t.push({text:s,cls:""});else t.push({text:s,cls:o?"f":s[0]==='"'||s[0]==="'"?"s":s.startsWith("-")?"k":""}),o=!1}return t}function mn(e,t){if(["ts","typescript","js","javascript","tsx","jsx","json"].includes(t))return Ua(e);if(["bash","sh","shell","console"].includes(t))return qa(e);return[{text:e,cls:""}]}var gn=/^(\s*)(`{3,}|~{3,})\s*([\w+-]*)\s*(.*)$/,bn=/^(#{1,4})\s+(.*?)\s*(?:\{#([\w$-]+)\})?\s*$/,Oe=/^(\s*)([-*]|\d+\.)\s+(.*)$/,fn=/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/,yn=/^:::demo\s+([\w-]+)\s*$/,Sn=/^\s*(-{3,}|\*{3,}|_{3,})\s*$/;function _a(e){return ae(e).toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu,"").trim().replace(/\s+/g,"-").replace(/-+/g,"-")}function ae(e){return e.replace(/`([^`]*)`/g,"$1").replace(/\[([^\]]*)\]\([^)]*\)/g,"$1").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/(^|[^\w*])\*([^*\s][^*]*)\*/g,"$1$2")}var mt=(e)=>e.length-e.trimStart().length;function vn(e){return gn.test(e)||bn.test(e)||Oe.test(e)||Sn.test(e)||yn.test(e)||/^\s*>/.test(e)}function ht(e){let t=e.trim();if(t.startsWith("|"))t=t.slice(1);if(t.endsWith("|")&&!t.endsWith("\\|"))t=t.slice(0,-1);let n=[],a="",r=!1;for(let o=0;o<t.length;o++){let s=t[o];if(s==="`")r=!r;if(s==="\\"&&t[o+1]==="|"){a+="|",o++;continue}if(s==="|"&&!r){n.push(a.trim()),a="";continue}a+=s}return n.push(a.trim()),n}function xn(e){let t=new Map,n=(a)=>{let r=t.get(a)??0;return t.set(a,r+1),r===0?a:`${a}-${r}`};return ft(e.replace(/\r\n?/g,`
`).split(`
`),0,n)}function ft(e,t,n){let a=[],r=0;while(r<e.length){let o=e[r];if(!o.trim()){r++;continue}let s=gn.exec(o);if(s){let p=s[1].length,f=s[2],u=r,d=[];r++;while(r<e.length&&!e[r].trimStart().startsWith(f)){let b=e[r];d.push(b.slice(Math.min(p,mt(b)))),r++}r++,a.push({type:"code",lang:s[3].toLowerCase(),meta:s[4].trim(),code:d.join(`
`),line:t+u+1});continue}let i=bn.exec(o);if(i){let p=i[2];a.push({type:"heading",level:i[1].length,text:p,id:n(i[3]??_a(p))}),r++;continue}if(Sn.test(o)){a.push({type:"hr"}),r++;continue}let h=yn.exec(o);if(h){a.push({type:"demo",name:h[1]}),r++;continue}if(/^\s*>/.test(o)){let p=r,f=[];while(r<e.length&&/^\s*>/.test(e[r]))f.push(e[r].replace(/^\s*> ?/,"")),r++;let u=null,d=/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/i.exec(f[0]??"");if(d)u=d[1].toLowerCase(),f.shift();a.push({type:"quote",callout:u,blocks:ft(f,t+p+(d?1:0),n)});continue}if(o.includes("|")&&r+1<e.length&&fn.test(e[r+1])){let p=ht(o),f=ht(e[r+1]).map((d)=>d.startsWith(":")&&d.endsWith(":")?"center":d.endsWith(":")?"right":d.startsWith(":")?"left":"");r+=2;let u=[];while(r<e.length&&e[r].includes("|")&&e[r].trim())u.push(ht(e[r])),r++;a.push({type:"table",head:p,align:f,rows:u});continue}if(Oe.exec(o)){r=za(e,r,t,n,a);continue}let l=[o.trim()];r++;while(r<e.length&&e[r].trim()&&!vn(e[r])&&!(e[r].includes("|")&&r+1<e.length&&fn.test(e[r+1])))l.push(e[r].trim()),r++;a.push({type:"paragraph",text:l.join(" ")})}return a}function za(e,t,n,a,r){let o=Oe.exec(e[t]),s=o[1].length,i=/\d/.test(o[2]),h=[];while(t<e.length){let c=Oe.exec(e[t]);if(!c||c[1].length!==s||/\d/.test(c[2])!==i)break;let l=s+c[2].length+1,p=t,f=[c[3]];t++;while(t<e.length){let u=e[t];if(!u.trim()){let b=t;while(b<e.length&&!e[b].trim())b++;if(b<e.length&&mt(e[b])>=l){for(;t<b;t++)f.push("");continue}break}let d=mt(u);if(d>=l)f.push(u.slice(l));else if(d>s)f.push(u.slice(d));else if(!vn(u))f.push(u.trim());else break;t++}h.push(ft(f,n+p,a))}return r.push({type:"list",ordered:i,start:i?parseInt(o[2],10):1,items:h}),t}var Ya=/(`+)([\s\S]*?[^`]|[^`])\1(?!`)|\*\*([\s\S]+?)\*\*|(?<![\w*])\*(?!\s)([^*]+?)\*(?![\w*])|\[([^\]]+)\]\(([^)\s]+)\)/g;function Te(e){let t=[],n=0,a=new RegExp(Ya.source,"g");for(let r=a.exec(e);r;r=a.exec(e)){if(r.index>n)t.push({type:"text",text:e.slice(n,r.index)});if(r[1])t.push({type:"code",text:r[2].replace(/^ (.*) $/,"$1")});else if(r[3]!==void 0)t.push({type:"strong",children:Te(r[3])});else if(r[4]!==void 0)t.push({type:"em",children:Te(r[4])});else t.push({type:"link",href:r[6],children:Te(r[5])});n=a.lastIndex}if(n<e.length)t.push({type:"text",text:e.slice(n)});return t}var Ja=new Set(["ts","typescript"]);function Xa(e){let t=e.trim();return t.startsWith("// @ts-expect-error")||/\/\/\s*@hide\s*$/.test(t)}function wn(e,t="ts"){if(!Ja.has(t))return e;return e.split(`
`).filter((n)=>!Xa(n)).join(`
`)}var Za={ts:"TypeScript",typescript:"TypeScript",js:"JavaScript",bash:"Terminal",sh:"Terminal",html:"HTML",json:"JSON",text:"Text"};function gt(e,t="Copy"){let n=m(x(!1));return w({type:"button",class:"copy",textContent:m(()=>n.value?"Copied":t),onclick:()=>{navigator.clipboard?.writeText(typeof e==="function"?e():e).then(()=>{n.value=!0,setTimeout(()=>n.value=!1,1500)})}})}function ge(e,t,n){let a=wn(e,t).replace(/\n+$/,"");return g({class:"code"},()=>{g({class:"code-head"},()=>{y({class:"code-lang",textContent:n??Za[t]??t??""}),gt(a)}),Xt((r)=>{let o=document.createElement("code");for(let s of mn(a,t))if(!s.cls)o.append(s.text);else{let i=document.createElement("span");i.className=`tok-${s.cls}`,i.textContent=s.text,o.append(i)}r.append(o)})})}var Qa={search:"M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35",sun:"M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42",moon:"M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z",menu:"M3 6h18M3 12h18M3 18h18",close:"M18 6 6 18M6 6l12 12",arrowRight:"M5 12h14m-6-6 6 6-6 6",arrowLeft:"M19 12H5m6 6-6-6 6-6",external:"M15 3h6v6m-11 5L21 3m-3 10v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",edit:"M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z",hash:"M4 9h16M4 15h16M10 3 8 21m8-18-2 18"},er="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z";function q(e,t=18){let n=ut({class:"icon",width:t,height:t,viewBox:"0 0 24 24",fill:e==="github"?"currentColor":"none",stroke:e==="github"?"none":"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"},()=>{pt({d:e==="github"?er:Qa[e]})});return n.setAttribute("aria-hidden","true"),n}var kn='# Introduction\n\nFia is a small library for building reactive user interfaces in TypeScript. You describe the DOM with plain functions (`div`, `button`, `ul`, …), keep state in signals, and Fia updates exactly the nodes that read the state that changed.\n\n```ts\nimport { $, Mut, button, div, p } from "fia";\n\nconst count = $(Mut(0));\n\ndiv(() => {\n  p($(() => `Clicked ${count.value} times`));\n  button("Click me", () => count.value++);\n});\n```\n\nThere\'s no JSX to compile, no virtual DOM to diff and no component re-render. The `p` above holds one binding to `count`; a click updates that one text node and nothing else runs.\n\n> [!WARNING]\n> Fia is under active development. APIs may change between minor versions until 1.0.\n\n## Why Fia\n\n- **Plain functions.** Elements are functions, components are functions, and static structure is ordinary `if` and `for`. Nothing to compile, nothing to learn twice.\n- **Fine-grained reactivity.** `$()` creates signals, computed values and stores. Effects track what they read and re-run only when that changes.\n- **Immutable by default.** State is read-only until you opt in, with `Mut()` or by naming the keys that may change. The types and the runtime both enforce it. See [Stores and immutability](guide/stores.md).\n- **A typed DOM.** Props, attributes, ARIA, CSS values and event handlers are typed per element. In an `input`\'s `oninput`, `e.currentTarget` is an `HTMLInputElement`.\n- **Exhaustive control flow.** `Match` checks at compile time that every member of a union is handled.\n- **Small, with no dependencies.** About 10 KB gzipped for everything and under 2.5 KB for signals alone. CI fails if a bundle outgrows its budget.\n\n## How it works\n\nThree ideas carry the library:\n\n1. **Signals hold state.** Reading `signal.value` inside an effect, a computed value or a reactive prop subscribes to it; writing it notifies the subscribers.\n2. **Elements append themselves.** Calling `div()` creates a `<div>` and appends it to the current parent. A children callback, `div(() => { … })`, makes the new element the parent of everything created inside it, so nesting in code is nesting in the DOM.\n3. **Bindings, not re-renders.** When you pass a signal as text or as a prop, Fia binds that one property to it. Your component function runs once.\n\n## Compared with other libraries\n\n| | Fia | React | Solid | Svelte |\n|---|---|---|---|---|\n| Templates | Function calls | JSX | JSX | Compiled templates |\n| Updates | Fine-grained signals | Re-render and diff a virtual DOM | Fine-grained signals | Compiled fine-grained updates |\n| Build step | None required | JSX transform | JSX compiler | Compiler |\n| Changing state | Read-only unless opted in | `setState` with new values | Setter functions | Assigning to `$state` |\n\n## Where to go next\n\n- New to Fia? Start the [tutorial](tutorial/1-first-app.md): it builds a small app in six steps.\n- Setting up a project? See [Installation](installation.md).\n- Coming from another framework? Read [Reactivity](guide/reactivity.md) and [Best practices](best-practices.md); a few habits differ.\n- Looking for a function? The [API reference](../../../docs/api.md) lists every export.\n';var Mn=`# Installation

Fia is published on [JSR](https://jsr.io/@fia/core) as \`@fia/core\`. It ships as TypeScript source and works with Deno, Bun and any Node-based bundler.

## Requirements

- Deno 1.30+, Bun 1.0+ or Node.js 18+
- TypeScript in \`strict\` mode. Fia's types (immutability, typed events, exhaustive \`Match\`) assume it.

## Install the package

\`\`\`bash
# Deno
deno add jsr:@fia/core

# Bun
bunx jsr add @fia/core

# npm, pnpm or Yarn
npx jsr add @fia/core
pnpm dlx jsr add @fia/core
yarn dlx jsr add @fia/core
\`\`\`

Run the same command again to update to the latest version.

## Import as \`fia\`

The examples in these docs import from \`"fia"\`. Either write \`"@fia/core"\` instead, or install the package under the name \`fia\`:

\`\`\`bash
# npm-compatible package managers: point @jsr at JSR's registry, then install with an alias
echo "@jsr:registry=https://npm.jsr.io" >> .npmrc
bun add fia@npm:@jsr/fia__core     # or: npm install fia@npm:@jsr/fia__core
\`\`\`

With Deno, map the name in \`deno.json\`:

\`\`\`json
{
  "imports": {
    "fia": "jsr:@fia/core",
    "fia/": "jsr:/@fia/core/"
  }
}
\`\`\`

## Your first page

Bun can serve an HTML file and bundle the TypeScript it references, so a project needs only two files.

\`\`\`html title="index.html"
<!doctype html>
<html lang="en">
  <body>
    <div id="app"></div>
    <script type="module" src="./main.ts"></script>
  </body>
</html>
\`\`\`

\`\`\`ts title="main.ts"
import { div, h1, mount, p } from "fia";

const App = () =>
  div(() => {
    h1("Hello, Fia!");
    p("Edit main.ts and save: the page reloads.");
  });

mount(App, "#app");
\`\`\`

\`\`\`bash
bun ./index.html
\`\`\`

Vite works the same way: create a \`vanilla-ts\` project with \`npm create vite@latest\`, install Fia, and replace \`src/main.ts\`.

## Mounting

\`mount(component, target)\` clears \`target\`, renders the component inside its own scope and returns a function that unmounts it. Unmounting removes the app's element and disposes every effect, computed value and control-flow block the app created.

\`\`\`ts
declare const App: () => HTMLElement; // @hide
const unmount = mount(App, "#app");

// Later, e.g. in a test or before hot-reloading
unmount();
\`\`\`

Without \`mount\`, elements created at the top level append to \`document.body\`. That's handy for experiments; real apps should mount into a container.

## Entry points

\`fia\` exports everything. Smaller entry points exist to say what a module uses:

| Import | Contains | Use it for |
|---|---|---|
| \`fia\` | Everything | Apps |
| \`fia/signals\` | \`$\`, \`$e\`, \`batch\`, \`Mut\`, \`untrack\`, \`onCleanup\`, \`root\`, context and \`resource\` | Reactive state without the DOM |
| \`fia/elements\` | Signals, HTML elements and \`mount\` | UI code that doesn't need control flow |
| \`fia/control\` | Signals and \`Show\`, \`Each\`, \`Match\`, \`Catch\`, \`Portal\` | Control-flow helpers |
| \`fia/svg\` | SVG elements, under their tag names (\`svgTitle\`, \`svgMask\`, \`svgFilter\`, \`svgSwitch\`, \`svgSet\` keep a prefix) | Graphics |
| \`fia/testing\` | \`render\`, \`fire\`, \`expectNoLeaks\`, \`checkProperty\` and the rest of the [test harness](guide/testing.md) | Tests |

\`\`\`ts nocheck
import { $, $e, batch } from "fia/signals";
import { svg, circle } from "fia/svg";
\`\`\`

All entry points tree-shake the same way: a bundle contains only what you use, whichever one you import from.

## TypeScript settings

A minimal \`tsconfig.json\` for a Fia app:

\`\`\`json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noEmit": true
  }
}
\`\`\`
`;var Tn=`# 1. Your first app

In this tutorial you'll build a small task list, one idea at a time: elements, signals, stores, lists, components and effects. Each step ends with the complete code running live, so you can compare it with yours.

You need a project with Fia installed; [Installation](../installation.md#your-first-page) sets one up in two files. Then open \`main.ts\`.

## Elements are functions

Every HTML tag has a function with the same name. Calling it creates the element and appends it to the current parent:

\`\`\`ts
import { h1, p } from "fia";

h1("My tasks");
p("Nothing is reactive yet.");
\`\`\`

With no parent, elements go to \`document.body\`. To nest, pass a **children callback**: everything created inside it is appended to the new element.

\`\`\`ts
div({ class: "tasks" }, () => {
  h1("My tasks");
  ul(() => {
    li("Read the tutorial");
    li("Build something small");
  });
});
\`\`\`

Every element accepts the same shapes: nothing, props, a children callback, or props followed by a children callback. Text elements such as \`h1\`, \`p\` and \`li\` also take their text first, as above. [Elements](../guide/elements.md) covers the full set.

## Static structure is plain code

Nothing here needs a special loop or condition. Fia doesn't re-run this code, so ordinary \`for\` and \`if\` are the right tools for structure that doesn't change:

\`\`\`ts
const titles = ["Read the tutorial", "Build something small"];

ul(() => {
  for (const title of titles) {
    li(title);
  }
});
\`\`\`

You'll reach for reactive versions (\`Each\`, \`Show\`) only when the structure depends on state that changes, in step 4.

## Mount the app

Wrap the UI in a function that returns its root element, and \`mount\` it into the page:

\`\`\`ts
const App = () =>
  div({ class: "tasks" }, () => {
    h1("My tasks");
  });

mount(App, "#app");
\`\`\`

\`mount\` clears the target, renders \`App\` and returns a function that removes it again, disposing everything it set up.

## The result

:::demo tutorial-1

Next, the list needs state: [2. State with signals](2-signals.md).
`;var En=`# 2. State with signals

A **signal** holds a value and remembers who reads it. When the value changes, everything that read it updates, and nothing else does.

## Create a signal

\`$()\` creates one. Signals are **read-only by default**; wrap the initial value in \`Mut()\` to get a signal you can write:

\`\`\`ts
const title = $("My tasks"); // Signal<string>: read-only
const draft = $(Mut(""));    // WritableSignal<string>

draft.value = "Buy milk";    // ✅
// @ts-expect-error
title.value = "Other";       // ❌ compile error, and it throws at runtime
\`\`\`

Read-only by default makes every place that changes state explicit. You'll see the same rule for objects in the next step.

## Show a signal

Pass a signal where an element expects text or a prop value, and Fia keeps that spot up to date:

\`\`\`ts
const draft = $(Mut(""));

p(draft);                                  // text follows the signal
input({ value: draft, placeholder: "…" }); // so does the value property
\`\`\`

## Derive values

\`$(() => …)\` creates a **computed** signal from other signals. It recalculates when something it read changes, and only when you read it:

\`\`\`ts
const draft = $(Mut(""));
const length = $(() => draft.value.trim().length);
const message = $(() => (length.value === 0 ? "Type a task above." : \`Next up: \${draft.value.trim()}\`));

p(message);
\`\`\`

Prefer a computed signal to a hand-built string: it's cached, and it can't drift out of date.

## Handle events

Event handlers are props named \`on\` + the event: \`onclick\`, \`oninput\`, \`onsubmit\`, and so on. They're typed per element, so \`e.currentTarget\` is the element itself:

\`\`\`ts
const draft = $(Mut(""));

input({
  type: "text",
  value: draft,
  oninput: (e) => (draft.value = e.currentTarget.value), // e.currentTarget: HTMLInputElement
});
\`\`\`

Together, \`value: draft\` and \`oninput\` form a two-way binding: explicit, and no magic.

## The result

The input below drives two computed values. Only the two paragraphs update as you type; \`App\` itself ran once.

:::demo tutorial-2

Next: one signal per value doesn't scale to a whole app. [3. Stores and immutability](3-stores.md) groups state into an object.
`;var Cn=`# 3. Stores and immutability

Pass an object to \`$()\` and you get a **store**: an object whose properties are each reactive. Read them like plain properties, with no \`.value\`.

\`\`\`ts
const state = $({ draft: "", tasks: [] as string[] });

p($(() => \`\${state.tasks.length} tasks\`)); // reactive read of one property
\`\`\`

## Read-only unless you say so

Like signals, stores are **immutable by default**. Name the keys that may change as extra arguments:

\`\`\`ts
interface Task {
  id: number;
  title: string;
  done: boolean;
}

const state = $({ draft: "", nextId: 1, tasks: [] as Task[] }, "draft", "nextId", "tasks");

state.draft = "Buy milk"; // ✅ listed as mutable
state.nextId++;           // ✅
\`\`\`

A key you didn't list is read-only in the types, and assigning it at runtime throws an error that says how to opt in. To make every key writable, wrap the object instead: \`$(Mut({ … }))\`.

## Update by replacing

The tutorial treats each task as an immutable value: to change the list, assign a new array.

\`\`\`ts
interface Task { id: number; title: string; done: boolean } // @hide
const state = $({ draft: "", nextId: 1, tasks: [] as Task[] }, "draft", "nextId", "tasks"); // @hide
state.tasks = [...state.tasks, { id: state.nextId, title: "Buy milk", done: false }];
\`\`\`

Replacing is explicit and easy to follow: one assignment, one update. [Stores](../guide/stores.md) covers the alternatives, such as in-place \`push\` on a \`Mut\` store.

## Batch related writes

Adding a task writes three keys. Each write notifies its readers immediately, so wrap related writes in \`batch\` to run the effects once, after all of them:

\`\`\`ts
interface Task { id: number; title: string; done: boolean } // @hide
const state = $({ draft: "", nextId: 1, tasks: [] as Task[] }, "draft", "nextId", "tasks"); // @hide
const add = () => {
  const title = state.draft.trim();
  if (!title) return;
  batch(() => {
    state.tasks = [...state.tasks, { id: state.nextId, title, done: false }];
    state.nextId++;
    state.draft = "";
  });
};
\`\`\`

## Reactive props

Any prop can take a signal, including a computed one. Here the button disables itself while the draft is empty:

\`\`\`ts
const state = $({ draft: "" }, "draft"); // @hide
button({ type: "submit", textContent: "Add", disabled: $(() => !state.draft.trim()) });
\`\`\`

> [!WARNING]
> Don't destructure a store: \`const { draft } = state\` copies the current value, and that copy never updates. Read \`state.draft\` where you need it.

## The result

Submitting the form adds a task, so the count updates. The list itself comes in the next step.

:::demo tutorial-3

Next: [4. Lists and conditions](4-lists-and-conditions.md).
`;var An="# 4. Lists and conditions\n\nSo far the structure of the page never changed. A task list does: tasks come and go, and an empty list needs a message. That's what Fia's three control-flow helpers are for.\n\n| Helper | Renders | Instead of |\n|---|---|---|\n| `Each` | One block per item, kept in sync with an array | `for` |\n| `Show` | One of two blocks, by a condition | `if` / `else` |\n| `Match` | The block for the current case of a value | `switch` |\n\nUse them only when the structure depends on state that changes. Static structure stays plain `for` and `if`.\n\n## Render a list with `Each`\n\n`Each` takes the items (an array, or a function or signal that returns one) and a function that renders one item:\n\n```ts\ninterface Task { id: number; title: string; done: boolean } // @hide\nconst state = $({ tasks: [] as Task[] }, \"tasks\"); // @hide\nul(() => {\n  Each(() => state.tasks, (task) => {\n    li(task.title);\n  });\n});\n```\n\nWhen the array changes, `Each` reconciles by key: items that stayed keep their DOM nodes (and their input state); only new items render and only removed items are destroyed. Objects are keyed by identity and unique primitives by value, so you rarely need a key function. See [Control flow](../guide/control-flow.md#each).\n\n## Update items immutably\n\nTo toggle a task, replace it with a new object. Its old row is removed and a fresh row renders with the new state; every other row is untouched.\n\n```ts\ninterface Task { id: number; title: string; done: boolean } // @hide\nconst state = $({ tasks: [] as Task[] }, \"tasks\"); // @hide\nconst toggle = (id: number) => {\n  state.tasks = state.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));\n};\nconst remove = (id: number) => {\n  state.tasks = state.tasks.filter((t) => t.id !== id);\n};\n```\n\nUse the task's `id`, not its index: the `index` argument `Each` passes is the position when the row rendered, and it doesn't change when rows move.\n\n## Filter with a computed list\n\n`Each` also accepts a signal, so a computed list is all a filter needs:\n\n```ts\ninterface Task { id: number; title: string; done: boolean } // @hide\nconst state = $({ tasks: [] as Task[] }, \"tasks\"); // @hide\ntype Filter = \"all\" | \"active\" | \"done\";\nconst filter = $(Mut<Filter>(\"all\"));\n\nconst visible = $(() =>\n  state.tasks.filter((t) => filter.value === \"all\" || t.done === (filter.value === \"done\")),\n);\n\nul(() => Each(visible, (task) => li(task.title)));\n```\n\n## Conditions with `Show`\n\n`Show` renders its block while the condition is true, and removes it (disposing its bindings) when it turns false. Pass `{ then, else }` for two branches.\n\n```ts\ndeclare const visible: Signal<readonly unknown[]>; // @hide\nShow(() => visible.value.length === 0, () => {\n  p(\"No tasks yet.\");\n});\n```\n\n## Cases with `Match`\n\nThe empty message should depend on the filter. `Match` picks a case by value, and because `Filter` is a union, it must handle every member: leave one out and it's a compile error.\n\n```ts\ntype Filter = \"all\" | \"active\" | \"done\"; // @hide\nconst filter = $(Mut<Filter>(\"all\")); // @hide\np(\n  Match(filter, {\n    all: () => \"No tasks yet.\",\n    active: () => \"Nothing left to do.\",\n    done: () => \"Nothing finished yet.\",\n  }),\n);\n```\n\n`Match` returns a signal of the case's result, so here it's simply the paragraph's text.\n\n## The result\n\nAdd a few tasks, tick them off, and switch filters. Watch the empty message change with the filter.\n\n:::demo tutorial-4\n\n`App` is getting long. Next: [5. Components](5-components.md).\n";var Vn=`# 5. Components

A component in Fia is a function that creates elements. There's no base class, no special return type and no hooks to order correctly: the function runs once, and the bindings it creates keep the DOM up to date.

## Extract a component

Move a piece of UI into a function and pass what it needs as an argument. Typing the argument gives you a typed "props" object for free:

\`\`\`ts
interface Task { id: number; title: string; done: boolean } // @hide
function TaskItem(props: { task: Task; onToggle: () => void; onRemove: () => void }) {
  const { task } = props;
  return li({ class: task.done ? "done" : "" }, () => {
    input({ type: "checkbox", checked: task.done, onchange: props.onToggle });
    span(task.title);
    button({ textContent: "×", ariaLabel: \`Delete \${task.title}\`, onclick: props.onRemove });
  });
}
\`\`\`

**Return the root element.** Callers can then hold a reference to it, and \`mount\` needs it.

Destructuring \`props\` is fine here because \`task\` is a plain value that never changes for this row. If a prop is a signal, pass the signal itself and read \`.value\` inside a binding.

## Local state

A component can own state. \`TaskInput\` keeps its own draft, and reports new titles through a callback:

\`\`\`ts
function TaskInput(props: { onAdd: (title: string) => void }) {
  const draft = $(Mut(""));
  return form(
    {
      onsubmit: (e) => {
        e.preventDefault();
        const title = draft.value.trim();
        if (title) props.onAdd(title);
        draft.value = "";
      },
    },
    () => {
      input({ type: "text", value: draft, oninput: (e) => (draft.value = e.currentTarget.value) });
      button({ type: "submit", textContent: "Add" });
    },
  );
}
\`\`\`

State lives where it's used. Each \`TaskInput\` gets its own \`draft\` because each call creates one.

## Pass signals down

To let a child both read and write shared state, pass the signal. Its type documents the contract: \`Signal<T>\` to read, \`WritableSignal<T>\` to write.

\`\`\`ts
type Filter = "all" | "active" | "done"; // @hide
function FilterBar(props: { filter: WritableSignal<Filter> }) {
  return div({ class: "filters" }, () => {
    for (const f of ["all", "active", "done"] as const) {
      button({
        textContent: f,
        class: $(() => (props.filter.value === f ? "active" : "")),
        onclick: () => (props.filter.value = f),
      });
    }
  });
}
\`\`\`

## Layout components

A wrapper takes a children callback and calls it where the content belongs, the same convention the element functions use:

\`\`\`ts
function Card(title: string, children: () => void) {
  return section({ class: "card" }, () => {
    h1(title);
    children();
  });
}

Card("My tasks", () => {
  p("Anything created here lands inside the card.");
});
\`\`\`

## The result

The same app, now as small functions. Behaviour is unchanged.

:::demo tutorial-5

Next: saving tasks across reloads, in [6. Effects and cleanup](6-effects.md).
`;var Gn=`# 6. Effects and cleanup

Bindings keep the DOM in sync. For everything else that should follow your state, such as saving it, logging it or syncing it to another API, use an **effect**.

## Run code when state changes

\`$e(fn)\` runs \`fn\` now, records the signals it reads, and runs it again whenever one of them changes:

\`\`\`ts
interface Task { id: number; title: string; done: boolean } // @hide
const state = $({ tasks: [] as Task[] }, "tasks"); // @hide
$e(() => {
  localStorage.setItem("tasks", JSON.stringify(state.tasks));
});
\`\`\`

That's the whole persistence layer: every change to \`state.tasks\`, from any component, is saved.

Effects run synchronously after each write. Use \`batch\` when several writes belong together (step 3) so the effect runs once.

## Clean up after yourself

Anything an effect starts, such as a timer, a subscription or a listener, must stop when the effect re-runs or goes away. Register that with \`onCleanup\`:

\`\`\`ts
const tasks = $(Mut(0)); // @hide
const saved = $(Mut(false));

$e(() => {
  void tasks.value; // re-run when the tasks change
  saved.value = true;
  const timer = setTimeout(() => (saved.value = false), 1200);
  onCleanup(() => clearTimeout(timer));
});
\`\`\`

\`onCleanup\` attaches to the current scope. That's the effect here; inside a component it's whatever owns the component: a \`Show\` branch, an \`Each\` row, or the \`mount\` root.

## Who owns what

Every effect, computed value and control-flow block belongs to the scope it was created in, and goes away with it:

- an \`Each\` row is disposed when its item leaves the list;
- a \`Show\` or \`Match\` branch is disposed when the branch switches;
- everything is disposed when you call the function \`mount\` returned.

So components don't need teardown code for their bindings, only \`onCleanup\` for resources they started themselves. Outside any scope (top-level module code), an effect lives until you call the dispose function \`$e\` returns.

## Read without subscribing

Sometimes an effect needs a value without re-running when it changes. Use \`signal.peek()\`, or wrap the reads in \`untrack\`:

\`\`\`ts
const query = $(Mut("")); // @hide
const pageSize = $(Mut(20)); // @hide
$e(() => {
  // Re-runs when \`query\` changes, not when \`pageSize\` does
  console.log(\`search "\${query.value}", \${pageSize.peek()} per page\`);
});
\`\`\`

## The finished app

Add tasks, reload the page, and they're still here. The "Saved" note flashes after each change.

:::demo tutorial-6

## Where to go from here

You've used every core idea in Fia. From here:

- [Best practices](../best-practices.md): the conventions to keep, and the mistakes to avoid.
- [Reactivity](../guide/reactivity.md) and [Stores](../guide/stores.md): the details behind steps 2, 3 and 6.
- [Control flow](../guide/control-flow.md): keys, \`Match\` on numbers and ranges, and discriminated unions.
- [Examples](../examples.md): small, complete patterns to copy.
`;var Pn='# Elements\n\nEvery HTML tag has a function of the same name: `div`, `button`, `input`, `table`, … Calling one creates the element, applies its props, renders its children and appends it to the current parent.\n\n## Call shapes\n\nElements that hold children accept four shapes (void elements, below, take props only):\n\n```ts\nsection();                                 // empty\nsection({ id: "intro", class: "card" });   // props\nsection(() => {                            // children\n  h2("Title");\n});\nsection({ class: "card" }, () => {         // props, then children\n  h2("Title");\n});\n```\n\nA children callback makes the new element the parent of everything created inside it. It also receives the element itself and an `onMount` helper (see [Lifecycle](#lifecycle)).\n\n### Text first\n\nElements that usually hold text (`h1`–`h6`, `p`, `span`, `div`, `li`, `td`, `label`, `strong`, `code`, …) also take text as the first argument, followed by props and children:\n\n```ts\nconst count = $(Mut(0)); // @hide\nh1("Hello");                                   // text\nh1($(() => `Count: ${count.value}`));          // reactive text\nh1("Hello", { class: "title" });               // text, props\nh1("Main title", { class: "hero" }, () => {    // text, props, children\n  span(" subtitle");\n});\n```\n\n### Buttons and click handlers\n\n`button`, `summary`, `option` and `optgroup` add one more shape: text followed by a click handler, with or without props in between.\n\n```ts\nconst count = $(Mut(0)); // @hide\nbutton("Increment", () => count.value++);\nbutton("Reset", { class: "secondary" }, () => (count.value = 0));\n```\n\nThe handler receives the click event, typed for the element:\n\n```ts\nbutton("Save", { type: "button" }, (e) => {\n  e.currentTarget.disabled = true;\n});\n```\n\n> [!NOTE]\n> After text, a function with zero or one parameter is the **click handler**. A children callback in that position must take both parameters, `(el, onMount)`, and TypeScript needs them annotated. To add children to a button, the props form is simpler: `button({ class: "icon" }, () => { … })`.\n\n### Void elements\n\nElements that can\'t have children (`input`, `img`, `br`, `hr`, `meta`, `link`, …) take props only:\n\n```ts\ninput({ type: "email", placeholder: "you@example.com", required: true });\nimg({ src: "/photo.jpg", alt: "A photo", loading: "lazy" });\nhr();\n```\n\n## Props\n\nProps set DOM properties or attributes, by name. Fia knows which names are properties (`value`, `checked`, `textContent`, …) and which are attributes.\n\n- `class` takes a string, or an object of class names to booleans.\n- `style` takes an object of CSS properties, typed per property.\n- `aria*` props (`ariaLabel`, `ariaExpanded`, …) become `aria-*` attributes, with typed values.\n- `on*` props are event handlers (see below).\n\n```ts\nconst active = $(Mut(false)); // @hide\ndiv({\n  id: "panel",\n  class: { panel: true, active },\n  style: { display: "flex", gap: "1rem" },\n  ariaLabel: "Settings",\n});\n```\n\n### Reactive props\n\nAny prop can be a signal. Fia binds it, and updates only that property when the signal changes:\n\n```ts\nconst progress = $(Mut(40));\nconst error = $(Mut(""));\n\ndiv({\n  class: $(() => (error.value ? "field invalid" : "field")),\n  style: { width: $(() => `${progress.value}%`) },\n  title: $(() => error.value || undefined), // undefined removes the attribute\n});\n```\n\nA signal that yields `null` or `undefined` removes the attribute (or resets the property).\n\n## Events\n\nEvent handlers are props named `on` + the event name, in lower case:\n\n```ts\ninput({\n  type: "text",\n  oninput: (e) => console.log(e.currentTarget.value), // e.currentTarget: HTMLInputElement\n  onkeydown: (e) => {\n    if (e.key === "Escape") e.currentTarget.blur();\n  },\n});\n```\n\nHandlers are typed for the element, so `e.currentTarget` needs no cast. Common events (click, input, keydown, …) are **delegated**: Fia keeps one listener per event type on the document instead of one per element. See [Performance](performance.md#event-delegation).\n\n## Lifecycle\n\nA children callback receives the element and `onMount`. Callbacks passed to `onMount` run after the element is in the document, when layout can be measured. Return a function to clean up when the element\'s scope is disposed.\n\n```ts\ndiv((el, onMount) => {\n  p("Measured after mount");\n  onMount(() => {\n    console.log(el.offsetHeight); // layout is available here\n  });\n});\n```\n\nFor resources tied to a component rather than an element, use [`onCleanup`](reactivity.md#cleanup).\n\n## How nesting works\n\nFia keeps a stack of parents. An element function appends its element to the top of the stack; a children callback pushes a `DocumentFragment` for the new element\'s children, runs, pops it, and inserts the fragment into the element in one operation. That\'s why code nesting is DOM nesting, and why an element created outside any callback lands in `document.body`. (While the callback runs, its children aren\'t in the element or the document yet.) `fragment(fn)` gives the same batching to siblings created outside a children callback. When nesting surprises you, `debugContext()` logs the current stack to the console.\n\n## Element types at a glance\n\n| Kind | Examples | Extra shapes |\n|---|---|---|\n| Standard | `section`, `nav`, `form`, `ul`, `table`, `dialog` | none |\n| Text | `h1`–`h6`, `p`, `div`, `span`, `li`, `td`, `label`, `code` | text first |\n| Interactive | `button`, `summary`, `option`, `optgroup` | text + click handler |\n| Void | `input`, `img`, `br`, `hr`, `meta`, `link` | props only |\n\nThe [API reference](../../../../docs/api.md#html-elements) lists every element function.\n';var Fn=`# Reactivity

Fia's reactivity is built from three things: **signals** hold values, **computed** signals derive values, and **effects** run code when values change. Everything reactive in the library, bindings and control flow included, is made of these.

## Signals

\`$(value)\` creates a signal for a primitive (string, number, boolean, \`null\`, \`undefined\`). Signals are read-only unless created with \`Mut\`:

\`\`\`ts
const name = $("Ada");      // Signal<string>
const count = $(Mut(0));    // WritableSignal<number>

count.value++;              // write through .value
count(10);                  // or call with the new value
console.log(count.value);   // read
console.log(count());       // or call with no arguments
\`\`\`

Writing to a read-only signal is a compile error, and throws at runtime.

Writes compare with \`Object.is\`: setting a signal to its current value notifies no one.

\`$\` is also exported as \`signal\`, if you prefer a word.

## Computed values

\`$(() => …)\` creates a read-only signal derived from others. It tracks what it reads, caches the result, and recalculates lazily: only when read after a dependency changed.

\`\`\`ts
const price = $(Mut(100));
const quantity = $(Mut(2));
const total = $(() => price.value * quantity.value);

quantity.value = 3;
console.log(total.value); // 300
\`\`\`

Computed values can read other computed values; Fia recomputes in the right order and skips work when an intermediate result didn't change.

## Effects

\`$e(fn)\` runs \`fn\` immediately and again whenever a signal it read changes. It returns a function that stops it.

\`\`\`ts
const count = $(Mut(0));

const stop = $e(() => {
  document.title = \`Count: \${count.value}\`;
});

count.value = 1; // the effect runs again
stop();          // and never again
\`\`\`

Effects run **synchronously** after each write. Dependencies are collected fresh on every run, so an effect that reads a signal only in one branch subscribes to it only while that branch runs.

Use effects for side effects: storage, logging, timers, imperative APIs. For values, use computed signals; for the DOM, use bindings.

## Batching

\`batch(fn)\` defers effects until \`fn\` returns, then runs each affected effect once:

\`\`\`ts
const first = $(Mut("Ada")); // @hide
const last = $(Mut("Lovelace")); // @hide
batch(() => {
  first.value = "Grace";
  last.value = "Hopper";
}); // effects that read both run once, with both values new
\`\`\`

## Reading without tracking

\`signal.peek()\` reads a value without subscribing. \`untrack(fn)\` does the same for every read inside \`fn\`:

\`\`\`ts
const query = $(Mut("")); // @hide
const settings = $(Mut("default")); // @hide
$e(() => {
  // Re-runs when \`query\` changes; reads \`settings\` without depending on it
  console.log(query.value, settings.peek());
  untrack(() => console.log(settings.value));
});
\`\`\`

## Cleanup

\`onCleanup(fn)\` registers \`fn\` with the current scope: it runs before an effect re-runs, when the effect is stopped, and when the \`Show\`/\`Match\` branch, \`Each\` row or \`mount\` root that owns it is disposed.

\`\`\`ts
const delay = $(Mut(1000));

$e(() => {
  const id = setInterval(() => console.log("tick"), delay.value);
  onCleanup(() => clearInterval(id));
});
\`\`\`

Outside any scope, \`onCleanup\` has nothing to attach to and does nothing.

## Scopes and ownership

Every effect and computed value is owned by the scope it was created in. Disposing a scope disposes everything it owns, so nested UI cleans itself up:

| Scope | Disposed when |
|---|---|
| An effect run | the effect re-runs or is stopped |
| A \`Show\` / \`Match\` branch | the branch switches |
| An \`Each\` row | its item leaves the list |
| \`mount(...)\` | you call the returned \`unmount\` |
| \`root(fn)\` | you call the \`dispose\` it passes to \`fn\` |

\`root\` creates an independent scope, for reactive code that lives outside any component:

\`\`\`ts
const count = $(Mut(0)); // @hide
const stop = root((dispose) => {
  $e(() => console.log(count.value));
  return dispose;
});

stop(); // disposes the effect
\`\`\`

## Async data

\`resource(fetcher)\` runs an async function and gives a signal of its state, a discriminated union you can \`Match\` on:

| \`status\` | Fields |
|---|---|
| \`"loading"\` | \`previous\`: the last data, while reloading (else \`undefined\`) |
| \`"ready"\` | \`data\` |
| \`"error"\` | \`error\` |

\`\`\`ts
type User = { name: string };
const userId = $(Mut(1));

const user = resource(userId, (id, signal) =>
  fetch(\`/api/users/\${id}\`, { signal }).then((r) => r.json() as Promise<User>),
);

Match(user, "status", {
  loading: () => p("Loading…"),
  ready: (u) => h2($(() => u.value.data.name)),
  error: () => p("Couldn't load the user"),
});

userId.value = 2; // aborts request 1 and loads user 2
\`\`\`

- With a source (a signal or a function), the fetcher runs again when the source changes. The fetcher's own reads aren't tracked.
- Only the latest request counts. The previous one is aborted through the \`AbortSignal\` the fetcher receives, and its result is ignored if it still arrives.
- When the scope that created the resource is disposed, the request in flight is aborted.
- \`user.refetch()\` runs the fetcher again.

## Signals in props and text

Anywhere an element accepts a value, it accepts a signal of that value. Fia then binds that one spot:

\`\`\`ts
const name = $(Mut("Ada"));
p(name);                                       // text
p($(() => \`Hello, \${name.value}!\`));           // derived text
input({ value: name, oninput: (e) => (name.value = e.currentTarget.value) });
\`\`\`

Pass the signal itself, not \`name.value\`: \`p(name.value)\` reads once and renders a constant.
`;var $n='# Stores and immutability\n\nPass an object or array to `$()` and you get a **store**: a proxy whose properties are each reactive. Reading `store.key` inside a binding, computed value or effect subscribes to that key alone.\n\n```ts\nconst user = $({ name: "Ada", role: "admin" });\n\np($(() => `${user.name} (${user.role})`)); // subscribes to name and role\n```\n\nThere\'s no `.value` on a store: read and write its properties directly.\n\n## Immutable by default\n\nFia makes state read-only until you opt in. This is deliberate: every place that changes state is visible in the code, and TypeScript catches accidental writes before they ship.\n\n| You write | You get | Writable |\n|---|---|---|\n| `$({ a: 1, b: 2 })` | A frozen store | Nothing |\n| `$({ a: 1, b: 2 }, "a")` | A store with named mutable keys | `a` only |\n| `$(Mut({ a: 1, b: 2 }))` | A fully mutable store | Every top-level key, and array methods |\n| `$([1, 2, 3])` | A read-only array store | Nothing |\n| `$(Mut([1, 2, 3]))` | A mutable array store | Items, `push`, `splice`, … |\n\nWrites to read-only keys are compile errors. At runtime they throw, and the message says how to opt in:\n\n```ts\nconst config = $({ theme: "dark", version: 1 });\n// @ts-expect-error\nconfig.theme = "light"; // ❌ [Fia] Cannot mutate immutable store property "theme". Opt in with $(obj, "theme") or wrap the value in Mut().\n```\n\n### Named mutable keys\n\nList the keys that may change. Everything else stays read-only, which documents the shape of your state:\n\n```ts\nconst form = $({ email: "", password: "", submittedAt: 0 }, "email", "password");\n\nform.email = "ada@example.com"; // ✅\n// @ts-expect-error\nform.submittedAt = Date.now();   // ❌ not listed\n```\n\n### Fully mutable stores\n\n`Mut` makes every top-level key writable and enables in-place array methods:\n\n```ts\nconst todos = $(Mut({ items: [] as string[] }));\n\ntodos.items.push("Buy milk");  // reactive: readers of its items and length update\ntodos.items.splice(0, 1);\n```\n\n## Two ways to update\n\n**Replace values** (the default style in these docs): assign a new object or array to a mutable key.\n\n```ts\nconst state = $({ items: [] as string[] }, "items");\nstate.items = [...state.items, "Buy milk"];\nstate.items = state.items.filter((item) => item !== "Buy milk");\n```\n\nReplacing is explicit and works with `Each`\'s keying out of the box: a replaced object is a new item.\n\n**Mutate in place** with a `Mut` store: `push`, `splice` and item assignments are reactive. It\'s convenient for forms and large collections where copying would be wasteful. Prefer one style per piece of state.\n\n## Nested objects\n\nNested objects and arrays are reactive too: they\'re wrapped lazily, when first read, and within a store the same object always yields the same proxy, so `===` comparisons work.\n\nA nested object follows the same rule as the store: its own keys are read-only. To change it, **replace it**: assign a plain object of its type to a mutable key. Readers of any of its fields update.\n\n```ts\nconst state = $({ user: { name: "Ada", address: { city: "London" } } }, "user");\n\nstate.user = { name: "Grace", address: { city: "Arlington" } }; // ✅ replace the object\n// @ts-expect-error\nstate.user.name = "Grace"; // ❌ its own keys are read-only\n\n// Objects inside an array: replace the array\ninterface Todo { id: number; done: boolean } // @hide\nconst todos = $({ items: [] as Todo[] }, "items");\ntodos.items = todos.items.map((t) => (t.id === 1 ? { ...t, done: true } : t));\n\n// Or make one object\'s keys writable with Mut()\nconst prefs = $({ settings: Mut({ theme: "dark" }) });\nprefs.settings.theme = "light";\n```\n\nLiteral types widen at a mutable key, as they do for primitives: `state.user.name` is a `string`, so any name can be assigned. A declared union of literals is kept.\n\n## Unions\n\nA store is typed like the plain object it wraps, so a field that holds a union keeps each member\'s fields and narrows on its tag:\n\n```ts\ntype Load =\n  | { status: "loading" }\n  | { status: "ready"; items: string[] }\n  | { status: "error"; message: string };\n\nconst page = $({ load: { status: "loading" } as Load }, "load");\n\nif (page.load.status === "ready") {\n  console.log(page.load.items.length); // narrowed: items exists here\n}\npage.load = { status: "error", message: "Offline" }; // replace the whole value\n```\n\nChange a union by replacing the value, never by writing its tag: a member\'s keys are read-only, so `page.load.status = "ready"` is a compile error. `Match` reads a union straight from a store field; see [discriminated unions](control-flow.md#discriminated-unions).\n\n## Snapshots and raw values\n\nSpreading a store gives a non-reactive snapshot of its top-level values. Nested objects in it are still the store\'s proxies:\n\n```ts\nconst user = $({ name: "Ada", age: 36 });\nconst snapshot = { ...user };     // plain object, not reactive\nconst copy = $({ ...user });      // a new store over the same values\n```\n\n`store.$raw` returns the object the store wraps. A fully read-only store (`$(obj)` with no mutable keys) **freezes the object you pass in** and replaces its nested objects with read-only proxies, so its `$raw` still contains proxies. Stores with mutable keys leave the object as it is. For a plain deep copy to hand to other code, use `JSON.parse(JSON.stringify(store))`.\n\n## Pitfalls\n\n> [!WARNING]\n> **Destructuring breaks reactivity.** `const { name } = user` copies the current value once. Read `user.name` where you need it, inside the binding or effect.\n\n- A store tracks **keys**, not deep equality. Assigning an equal-but-new object notifies readers.\n';var Ln='# Control flow\n\n`Show`, `Each` and `Match` change the **structure** of the page when state changes. Each drops a marker into the DOM and re-renders only its own region.\n\n> [!TIP]\n> Use them only for structure that depends on reactive state. For structure that\'s fixed once rendered, plain `if`, `for` and `forEach` are simpler and faster.\n\n```ts\nconst items = ["Apple", "Banana", "Cherry"];\nconst showFooter = true;\n\nul(() => items.forEach((item) => li(item))); // static list: plain loop\nif (showFooter) p("Thanks for visiting");     // static condition: plain if\n```\n\n## Show\n\n`Show(when, render)` renders `render` while `when()` is truthy. With `{ then, else }`, it switches between two branches:\n\n```ts\nconst loggedIn = $(Mut(false));\n\nShow(loggedIn, () => p("Welcome back"));\n\nShow(() => loggedIn.value, {\n  then: () => button("Log out", () => (loggedIn.value = false)),\n  else: () => button("Log in", () => (loggedIn.value = true)),\n});\n```\n\nA branch re-renders only when the condition flips between truthy and falsy. Changes inside a branch flow through that branch\'s own bindings. When a branch is removed, its effects and cleanups are disposed.\n\n### The shown value\n\nThe branch receives a signal of the value, **narrowed**: `null`, `undefined`, `false`, `0` and `""` are removed from its type, so a nullable value needs no `!`:\n\n```ts\ntype User = { name: string; role: "admin" | "member" };\nconst session = $({ user: null as User | null }, "user");\n\nShow(() => session.user, (user) => {\n  p($(() => `Signed in as ${user.value.name}`)); // user: Signal<User>\n});\n```\n\nIt\'s a signal rather than a plain value because the branch doesn\'t re-render while the value stays truthy: when `session.user` changes to another user, bindings that read `user.value` update. After the branch is removed, the signal keeps its last value.\n\n### Narrowing with a type predicate\n\nPass a type predicate before the branches to show only values it accepts, narrowed to the type it guards:\n\n```ts\ntype User = { name: string; role: "admin" | "member" }; // @hide\nconst session = $({ user: null as User | null }, "user"); // @hide\ntype Admin = User & { role: "admin" };\nconst isAdmin = (u: User | null): u is Admin => u?.role === "admin";\n\nShow(() => session.user, isAdmin, {\n  then: (admin) => p($(() => `${admin.value.name} can manage users`)), // admin: Signal<Admin>\n  else: () => p("Ask an admin for access"),\n});\n```\n\n## Each\n\n`Each(items, render, key?)` renders one block per item and keeps the blocks in sync with the array. `items` can be an array, a function that returns one, or a signal.\n\n```ts\ninterface Todo { id: number; text: string } // @hide\nconst todos = $({ items: [] as Todo[] }, "items");\n\nul(() => {\n  Each(() => todos.items, (todo) => {\n    li(todo.text);\n  });\n});\n```\n\n### Keys\n\n`Each` reconciles by key. Items whose key is still present keep their DOM nodes and aren\'t re-rendered, so their input state and running transitions are kept. Only new items render, and only removed items are disposed. A kept row that moves is re-inserted, which in browsers can drop focus inside it; rows that stay in place keep focus and scroll position.\n\nKeys are automatic:\n\n- **Objects** are keyed by identity. A new object (for example after `{ ...todo, done: true }`) is a new item.\n- **Primitives** are keyed by value: `"apple"` and `42` are their own keys.\n\nPass a key function when the automatic keys collide: duplicate primitive values, or the same object listed more than once. Keys must be unique.\n\n```ts\ninterface Todo { id: number; text: string } // @hide\nconst todos = $({ items: [] as Todo[] }, "items"); // @hide\nEach(\n  () => todos.items,\n  (todo) => li(todo.text),\n  (todo) => todo.id,\n);\n\nconst tags = ["new", "sale", "new"]; // duplicate primitive values\nEach(tags, (tag) => span(tag), (tag, index) => `${tag}-${index}`);\n```\n\nWith a key function, an item whose key matches but whose object changed is re-rendered, so rows never show stale data. This means a key function doesn\'t keep rows for refetched data: objects recreated from a server response re-render even when their ids match. To keep those rows, keep the objects that didn\'t change (reuse the previous object for an id whose fields are the same).\n\n> [!NOTE]\n> The `index` argument is the item\'s position when its row rendered. Rows that are kept aren\'t re-rendered when they move, so don\'t use `index` to identify an item later; use the item or its id.\n\n| Good keys | Bad keys |\n|---|---|\n| `(item) => item.id` | `(item, index) => index` (rows follow positions, not items) |\n| `(item) => item.uuid` | `() => Math.random()` (nothing is ever reused) |\n| `(item) => item.category + "/" + item.slug` | `(item) => item.category` (collides) |\n\nReconciliation moves the fewest nodes it can (it keeps the longest run of items already in order). Adding or removing one item among thousands touches one row.\n\n## Match\n\n`Match(value, cases)` renders the case that matches the current value, and returns a signal of that case\'s result. `value` is a signal or a function. Matching is checked like a `switch` over a union:\n\n- Case names must be values of the matched type. A misspelled case is a compile error.\n- A finite union (`"a" | "b"`, `boolean`, `0 | 1 | 2`, `T | null`) must handle every value, unless `_` handles the rest. A missing case is a compile error that names it.\n- Open types (`string`, `number`) always need `_`.\n- The result type is the union of what the cases return.\n\n### Unions\n\n```ts\ntype Status = "idle" | "loading" | "error";\nconst status = $(Mut<Status>("idle"));\n\nMatch(status, {\n  idle: () => p("Ready"),\n  loading: () => p("Loading…"),\n  error: () => p("Something went wrong"),\n});\n\n// @ts-expect-error\nMatch(status, { idle: () => p("Ready"), loading: () => p("…") }); // ❌ property \'error\' is missing\n```\n\n### Strings\n\nA plain `string` is open, so `_` is required:\n\n```ts\ndeclare function Home(): HTMLElement; // @hide\ndeclare function Docs(): HTMLElement; // @hide\ndeclare function NotFound(): HTMLElement; // @hide\nconst route = $(Mut("#home"));\n\nMatch(route, {\n  "#home": () => Home(),\n  "#docs": () => Docs(),\n  _: () => NotFound(),\n});\n```\n\n### Booleans\n\nBooleans are matched by name:\n\n```ts\nconst online = $(Mut(true));\n\nconst label = Match(online, {\n  true: () => "Online",\n  false: () => "Offline",\n}); // Signal<string>\n```\n\n### Numbers and ranges\n\nBesides exact values, number cases can be comparisons (`"<18"`, `">=65"`) or ranges: `"18..64"` is inclusive, and interval notation picks each end with `[`/`]` (inclusive) or `(`/`)` (exclusive). Exact values are tried first, then patterns in the order written. A malformed pattern is a compile error.\n\n```ts\nconst age = $(Mut(25));\n\nMatch(age, {\n  "<13": () => "Child",\n  "[13..18)": () => "Teen",\n  "[18..65)": () => "Adult",\n  _: () => "Senior",\n});\n```\n\n### Discriminated unions\n\nPass the name of the tag field before the cases. Each case receives a signal of its own member, so its fields are typed without casts:\n\n```ts\ntype Load =\n  | { status: "loading" }\n  | { status: "ready"; items: string[] }\n  | { status: "error"; message: string };\n\ndeclare const load: Signal<Load>; // @hide\nMatch(load, "status", {\n  loading: () => p("Loading…"),\n  ready: (s) => ul(() => s.value.items.forEach((item) => li(item))),\n  error: (s) => p(s.value.message),\n});\n```\n\n`load` can be any signal or function that returns a `Load`, including a store field: `Match(() => page.load, "status", { … })`, where `page.load` holds the union ([Unions](stores.md#unions)). [Loading data](../examples.md#loading-data) shows the pattern.\n\nWhen the value changes to a different tag, the case switches. Replace the value to change its tag (`page.load = { status: "ready", items }`); don\'t change the tag of an object in place.\n\n### The case\'s value\n\nEvery case receives a signal of the matched value, narrowed to that case (`_` receives the full type). A case re-renders only when the **matched case** changes, so read the signal inside a binding to follow changes within the same case:\n\n```ts\nconst age = $(Mut(25)); // @hide\nMatch(age, {\n  "[18..65)": (a) => p($(() => `Adult, ${a.value}`)), // updates as age changes within 18..64\n  _: (a) => p(a),\n});\n```\n\n### Match as a value\n\nBecause `Match` returns a signal, it works anywhere a reactive value does. It still drops its markers into the current parent where it\'s called, so call it inside the element it belongs to:\n\n```ts\nconst score = $(Mut(10));\n\np({\n  textContent: Match(score, {\n    10: () => "Perfect score!",\n    0: () => "Maybe next time…",\n    _: (s) => `Score: ${s.value}`,\n  }),\n});\n```\n\n## Catch\n\n`Catch(render, fallback)` is an error boundary. If `render` throws, or an effect, binding or control-flow block inside it throws later, the content is disposed and `fallback(error, reset)` renders in its place. `reset()` tries the content again:\n\n```ts\ntype Point = { x: number; y: number };\ndeclare function Chart(points: Point[]): void; // @hide\nconst data = $({ points: [] as Point[] }, "points");\n\nCatch(\n  () => Chart(data.points),\n  (error, reset) =>\n    div({ class: "error" }, () => {\n      p(`The chart failed: ${String(error)}`);\n      button("Try again", reset);\n    }),\n);\n```\n\n- The nearest boundary handles the error. An error thrown by a fallback goes to the next `Catch` up.\n- Without a boundary, an error thrown during an update propagates to the code that wrote the signal, as before.\n- Event handlers, timers and promise callbacks run outside the render tree, so `Catch` doesn\'t see their errors. Handle those where they happen; for requests, [`resource`](reactivity.md#async-data) turns failures into its `error` state.\n\n## Portal\n\n`Portal(target, render)` renders content into another element, typically `document.body` for modals, toasts and menus that must escape `overflow: hidden` or a stacking context. The content still belongs to the component that rendered it: it sees that component\'s [context](components.md#context), and it\'s removed when the component is.\n\n```ts\nconst ui = $({ open: false }, "open");\n\nbutton("Open", () => (ui.open = true));\nShow(() => ui.open, () => {\n  Portal(document.body, () =>\n    div({ class: "modal", role: "dialog", ariaModal: true, ariaLabel: "Example" }, () => {\n      p("Rendered at the end of <body>");\n      button("Close", () => (ui.open = false));\n    }),\n  );\n});\n```\n\n`target` can also be a selector. A selector that matches nothing throws [E103](../errors.md#e103).\n';var In=`# Components

A component is a function that creates elements. There's no component type, no lifecycle class and no re-render: the function runs once, and its bindings keep the DOM current.

\`\`\`ts
function Greeting(props: { name: string }) {
  return p(\`Hello, \${props.name}!\`);
}

div(() => {
  Greeting({ name: "Ada" });
  Greeting({ name: "Grace" });
});
\`\`\`

## Conventions

- **Name components in PascalCase** so they read differently from element functions.
- **Take one typed \`props\` object** (or a few plain arguments for very small components).
- **Return the root element.** Callers can keep a reference, and \`mount\` needs one.
- **Accept signals for values that change**, and plain values for those that don't. The type says which: \`Signal<T>\` to read, \`WritableSignal<T>\` to read and write.

\`\`\`ts
function Field(props: { label: string; value: WritableSignal<string>; error?: Signal<string> }) {
  return label({ class: "field" }, () => {
    span(props.label);
    input({ value: props.value, oninput: (e) => (props.value.value = e.currentTarget.value) });
    if (props.error) {
      const error = props.error;
      Show(() => error.value !== "", () => small({ class: "error", textContent: error }));
    }
  });
}
\`\`\`

### Values or signals

To accept either a plain value or a signal, type the prop as \`MaybeSignal<T>\` and pass it straight to an element, which handles both. When you need to tell them apart in your own code, use \`isSignal\`:

\`\`\`ts
function Badge(props: { count: MaybeSignal<number> }) {
  const { count } = props;
  const label = isSignal(count) ? $(() => \`\${count.value} new\`) : \`\${count} new\`;
  return span({ class: "badge" }, () => {
    span(label);
  });
}

Badge({ count: 3 });
Badge({ count: $(Mut(0)) });
\`\`\`

## Children

A layout component takes a callback and calls it where the content goes, just like the element functions do:

\`\`\`ts
function Card(props: { title: string }, children: () => void) {
  return section({ class: "card" }, () => {
    h2({ class: "card-title", textContent: props.title });
    div({ class: "card-body" }, children);
  });
}

Card({ title: "Profile" }, () => {
  p("Ada Lovelace");
  button("Edit", () => console.log("edit"));
});
\`\`\`

## Local state and events up

State a component alone uses lives inside it. To report changes, take callbacks:

\`\`\`ts
function Counter(props: { onChange?: (n: number) => void }) {
  const count = $(Mut(0));
  const set = (n: number) => {
    count.value = n;
    props.onChange?.(n);
  };
  return div({ class: "counter" }, () => {
    button("−", () => set(count.value - 1));
    span(count);
    button("+", () => set(count.value + 1));
  });
}
\`\`\`

Shared state can live in a module, a store passed down as a prop, or a signal created by the parent. For values many components deep in the tree need (the signed-in user, a theme, a service), use context.

## Context

\`createContext\` makes a typed key. \`provide(key, value, fn)\` sets the value for everything \`fn\` renders, however deep, and \`useContext(key)\` reads the nearest one:

\`\`\`ts
type User = { name: string };
const UserContext = createContext<User>("User");             // must be provided
const ThemeContext = createContext<"light" | "dark">("Theme", "light"); // has a default

function Greeting() {
  const user = useContext(UserContext); // User, never undefined
  return p(\`Hello, \${user.name}\`);
}

provide(UserContext, { name: "Ada" }, () => {
  div(() => {
    Greeting();
    p(useContext(ThemeContext)); // "light": nothing provides it, so the default
  });
});
\`\`\`

- A context without a default must be provided: reading it with no provider throws [E005](../errors.md#e005), never a silent \`undefined\`.
- An inner \`provide\` of the same key overrides it for its subtree. Content rendered later by \`Show\`, \`Each\` and \`Match\`, and effects as they re-run, see the values provided where they were created.
- Call \`useContext\` while rendering: in a component's body or a children callback. Event handlers, timers and computeds run outside the tree; read the value during render and use it there.
- The value itself isn't reactive. To share changing state, provide a signal or a store and read it in bindings.

## Cleanup

Bindings, effects and control-flow blocks a component creates are owned by the scope that rendered it, and disposed with it. For resources the component starts itself, register a cleanup:

\`\`\`ts
function Clock() {
  const now = $(Mut(new Date().toLocaleTimeString()));
  const id = setInterval(() => (now.value = new Date().toLocaleTimeString()), 1000);
  onCleanup(() => clearInterval(id));
  return time(now);
}

const visible = $(Mut(true));
Show(visible, () => Clock()); // hiding the clock stops its timer
\`\`\`

## Factories

Components are values, so ordinary functional patterns apply:

\`\`\`ts
const buttonVariant = (className: string) => (text: string, onclick: () => void) =>
  button({ class: className, textContent: text, onclick });

const PrimaryButton = buttonVariant("btn primary");
const DangerButton = buttonVariant("btn danger");

div(() => {
  PrimaryButton("Save", () => console.log("save"));
  DangerButton("Delete", () => console.log("delete"));
});
\`\`\`

## Mounting an app

The top-level component goes to [\`mount\`](../installation.md#mounting), which gives the whole app one root scope and returns \`unmount\`:

\`\`\`ts
declare function Header(): HTMLElement; // @hide
declare function Main(): HTMLElement; // @hide
const App = () =>
  div({ class: "app" }, () => {
    Header();
    Main();
  });

const unmount = mount(App, "#app");
\`\`\`
`;var Rn=`# Performance

Fia is fast by construction: updates touch only the DOM that depends on what changed, and creating DOM is batched. This page explains the mechanisms, and the few habits that keep an app fast.

## Fine-grained updates

A component function runs once. What re-runs is each **binding**: the small effect that keeps one text node, attribute or property in sync with the signals it reads.

\`\`\`ts
const count = $(Mut(0));

div(() => {
  p($(() => \`Count: \${count.value}\`)); // the only thing that updates
  button("+", () => count.value++);    // created once, never touched again
});
\`\`\`

There's no tree to diff, so the cost of an update is proportional to what changed, not to the size of the page.

## Batched DOM creation

A children callback builds its children into a \`DocumentFragment\` and inserts them in one operation, so rendering a subtree causes one layout, not one per element. \`fragment(fn)\` does the same for siblings rendered outside a children callback:

\`\`\`ts
const rows = Array.from({ length: 1000 }, (_, i) => \`Row \${i}\`); // @hide
// In a component body, outside any children callback:
fragment(() => {
  rows.forEach((row) => p(row)); // one insertion into the current parent
});
\`\`\`

## Event delegation

Common bubbling events (\`click\`, \`dblclick\`, \`input\`, \`change\`, \`submit\`, \`keydown\`/\`keyup\`, mouse and touch events, \`focusin\`/\`focusout\`) use **one** listener per event type on the document. Handlers live in a \`WeakMap\` keyed by element, and Fia walks the event path itself, setting \`currentTarget\` for each handler.

- A list of 10,000 buttons still has one click listener.
- Handlers are released with their elements; there is nothing to unsubscribe.
- Other events (\`focus\`, \`blur\`, \`mouseenter\`, \`scroll\`, …) get a native listener on the element.

## Keyed lists

\`Each\` reuses the DOM nodes of items that stayed, moves the fewest nodes it can, and renders only new items. See [Keys](control-flow.md#keys).

## Habits that keep apps fast

1. **Batch related writes.** Effects run synchronously after each write; \`batch\` makes them run once.

   \`\`\`ts
   const state = $({ name: "", age: 0, active: false }, "name", "age", "active"); // @hide
   batch(() => {
     state.name = "Ada";
     state.age = 36;
     state.active = true;
   });
   \`\`\`

2. **Derive with computed signals.** A computed value caches its result, and readers downstream skip work when it didn't change.

   \`\`\`ts
   const items = $(Mut([3, 1, 2])); // @hide
   const sorted = $(() => [...items].sort((a, b) => a - b)); // sorts once per change, not per read
   \`\`\`

3. **Read with \`peek()\` what shouldn't trigger.** An effect that only needs a value now and then shouldn't re-run when it changes.

4. **Use plain loops for static structure.** \`Each\` and \`Show\` have bookkeeping that a list rendered once doesn't need.

5. **Keep bindings narrow.** Bind the property that changes (\`textContent\`, one \`style\` property) rather than rebuilding an element in an effect.

## Measuring

The repository's benchmark suite compares builds against any git ref (\`bun run bench --against <ref>\`), and Fia runs in the [js-framework-benchmark](https://github.com/krausest/js-framework-benchmark) harness. See [Contributing](../contributing.md).
`;var Kn=`# Type safety

Fia is designed so that the compiler catches UI mistakes: a typo in a prop, a write to state that shouldn't change, a missing case, an event handler that assumes the wrong element. This page tours what's checked.

## Typed elements and props

Each element function knows its tag, so props are checked against that element's attributes and properties:

\`\`\`ts
input({ type: "email", required: true, maxLength: 120 });
a({ href: "/docs", target: "_blank", rel: "noopener" });

// @ts-expect-error
img({ src: "/a.png", href: "/b" }); // ❌ img has no href
\`\`\`

The element functions return the specific element type (\`HTMLInputElement\`, \`HTMLAnchorElement\`, …), so references need no casts.

## Typed events

Handlers are typed for the element they're on. \`e.currentTarget\` is that element, and the event is the right subtype:

\`\`\`ts
input({
  oninput: (e) => console.log(e.currentTarget.value),     // HTMLInputElement
  onkeydown: (e) => console.log(e.key),                    // KeyboardEvent
});
form({ onsubmit: (e) => e.preventDefault() });           // SubmitEvent
\`\`\`

## CSS values

\`style\` objects are typed per property, with autocomplete for keywords and checked units:

\`\`\`ts
div({
  style: {
    display: "grid",
    gridTemplateColumns: "1fr 2fr",
    gap: "1rem",
    justifyContent: "center",
  },
});
\`\`\`

## ARIA

\`aria*\` props take the values the ARIA spec allows, and roles are checked against their requirements. A role that needs an accessible name, such as \`listbox\` or \`dialog\`, must get one:

\`\`\`ts
const open = $(Mut(false)); // @hide
button({ textContent: "Menu", ariaExpanded: $(() => (open.value ? "true" : "false")), ariaHasPopup: "menu" });
div({ role: "listbox", ariaLabel: "Fruits" });
\`\`\`

## Immutability in the types

Read-only state is read-only in the types, not just at runtime: signals without \`Mut\` have a read-only \`.value\`, and stores mark every key you didn't opt in as \`readonly\`, including array methods like \`push\`.

\`\`\`ts
const count = $(0);
// @ts-expect-error
count.value = 1; // ❌ read-only

const list = $({ items: [1, 2, 3] as number[] });
// @ts-expect-error
list.items.push(4); // ❌ readonly array
\`\`\`

## Exhaustive matching

\`Match\` checks case names against the matched type, requires every member of a finite union, and infers the result type. See [Control flow](control-flow.md#match).

## Literal types are kept

\`Mut\` keeps literal unions, so a signal of a union stays a union:

\`\`\`ts
type Theme = "light" | "dark";
const theme = $(Mut<Theme>("light"));

theme.value = "dark";  // ✅
// @ts-expect-error
theme.value = "blue";  // ❌ not a Theme
\`\`\`

## Recommended compiler settings

Use \`"strict": true\`. Fia's guarantees about \`null\`, read-only state and narrowing depend on it. See [Installation](../installation.md#typescript-settings).
`;var On='# SVG\n\nSVG elements live in their own entry point, `fia/svg`, because several SVG tag names (`a`, `title`, …) clash with HTML ones. They\'re created in the SVG namespace and take typed SVG attributes. Most are exported under their tag names; five carry an `svg` prefix even here: `svgTitle`, `svgMask`, `svgFilter`, `svgSwitch` and `svgSet`.\n\n```ts\nimport { svg, circle, path } from "fia/svg";\n\nsvg({ width: 120, height: 120, viewBox: "0 0 120 120" }, () => {\n  circle({ cx: 60, cy: 60, r: 50, fill: "none", stroke: "currentColor", strokeWidth: 4 });\n  path({ d: "M40 60 L55 75 L82 45", fill: "none", stroke: "currentColor", strokeWidth: 6 });\n});\n```\n\n## From the main entry point\n\n`fia` re-exports the most common SVG elements with an `svg` prefix, so they can sit next to HTML elements in one import:\n\n```ts\nimport { div, svg, svgCircle } from "fia";\n\ndiv({ class: "badge" }, () => {\n  svg({ width: 16, height: 16, viewBox: "0 0 16 16" }, () => {\n    svgCircle({ cx: 8, cy: 8, r: 6, fill: "currentColor" });\n  });\n});\n```\n\n## Reactive attributes\n\nLike HTML props, any SVG attribute can be a signal:\n\n```ts\nimport { $, Mut } from "fia";\nimport { svg, rect } from "fia/svg";\n\nconst value = $(Mut(40));\n\nsvg({ width: 200, height: 20, viewBox: "0 0 200 20" }, () => {\n  rect({ x: 0, y: 0, width: 200, height: 20, fill: "#eee" });\n  rect({ x: 0, y: 0, width: $(() => value.value * 2), height: 20, fill: "teal" });\n});\n```\n\n## Names\n\nAttributes accept both their SVG spelling and camel case: `stroke-width` and `strokeWidth` are the same prop. Text-bearing elements (`text`, `tspan`, `textPath`, `svgTitle`) take their text as an argument. Unlike HTML text elements, props come **first** when you pass both: `text({ x: 10, y: 20 }, "Label")`.\n\nThe [API reference](../../../../docs/api.md#svg-elements) lists every SVG element.\n';var Nn=`# Best practices

The conventions that keep Fia apps fast, typed and free of leaks. Most of them follow from two rules: **state is read-only unless you say otherwise**, and **component code runs once**.

This page doubles as a brief for coding agents: point yours at it, or at [\`llms-full.txt\`](https://o-sofos.github.io/fia/llms-full.txt), before it writes Fia code. [Coding agents](agents.md) has instructions to drop into your repository.

## State

**Opt in to mutability per key.** \`$(obj, "a", "b")\` documents exactly what changes. Reach for \`$(Mut(obj))\` when most of an object changes, such as a form or a large mutable collection.

**Derive, don't synchronise.** If a value can be computed from other state, make it a computed signal. Never keep two signals in step with an effect.

\`\`\`ts
const items = $(Mut([1, 2, 3])); // @hide
// ✅ derived: always correct, cached, lazy
const total = $(() => items.reduce((sum, n) => sum + n, 0));

// ❌ synchronised by hand: an extra signal, an extra effect, and a window where they disagree
const totalCopy = $(Mut(0));
$e(() => (totalCopy.value = items.reduce((sum, n) => sum + n, 0)));
\`\`\`

**Update one way per piece of state.** Either replace values (\`state.items = [...]\`) or mutate a \`Mut\` store in place, not both. Replacing is the default in these docs: one assignment, one notification, and \`Each\` sees changed items as new.

**Batch writes that belong together.** Effects run synchronously after every write; \`batch\` runs them once, after the last.

**Replace nested objects; don't patch them.** A nested object's keys are read-only like the store's. Assign a new object to the mutable key that holds it (\`state.user = { ...state.user, name }\`), or wrap it in \`Mut()\` when its keys really change one by one (see [Stores](guide/stores.md#nested-objects)).

**Model shapes as unions.** A value that is one of several shapes (\`loading | ready | error\`) is a discriminated union in a mutable store field, replaced as a whole and read with \`Match(() => state.load, "status", …)\`. See [Loading data](examples.md#loading-data).

**Don't cast away read-only.** A compile error on a write means the state wasn't declared mutable. Opt in where it's declared; \`as any\` hides the runtime error until a user hits it.

## Rendering

**Plain code for static structure, control flow for reactive structure.** A list rendered once is a \`for\` loop; a list that changes is \`Each\`. A condition fixed at render time is \`if\`; one that changes is \`Show\` or \`Match\`.

**Pass signals, not values.** Elements bind signals; a \`.value\` read at render time is a constant.

\`\`\`ts
const count = $(Mut(0)); // @hide
p(count);                              // ✅ updates
p($(() => \`Count: \${count.value}\`));   // ✅ updates
p(\`Count: \${count.value}\`);            // ❌ renders "Count: 0" forever
\`\`\`

**Prefer \`Match\` to chains of \`Show\`.** \`Match\` is exhaustive: add a status to a union and every \`Match\` on it fails to compile until handled.

**Bind narrowly.** Bind the one property that changes (\`textContent\`, a \`class\`, one \`style\` property). Rebuilding elements inside an effect throws away Fia's main advantage.

**Key lists by identity or id, never by index.** \`Each\` keys objects by identity already; give a key function only when keys would collide (duplicate values). The \`index\` argument is the position at render time, not a stable identity.

**One way to attach a click handler per call.** On \`button\`, \`summary\`, \`option\` and \`optgroup\`, a function after the text is the click handler: \`button("Save", save)\` or \`button("Save", { class: "primary" }, save)\`. Everywhere else, and for any other event, use \`on*\` props. Pick one per element: an element keeps one click handler, so a handler argument replaces an \`onclick\` prop.

## Components

- **Functions in PascalCase** that take one typed props object and **return their root element**.
- **Signals for changing inputs** (\`Signal<T>\` to read, \`WritableSignal<T>\` to read and write); plain values for fixed ones.
- **State lives where it's used.** Lift it only as far as the nearest component that needs it.
- **No effects for DOM work.** If an effect sets \`textContent\`, \`className\` or \`style\`, it should be a binding.
- **Clean up what you start.** Timers, subscriptions, observers and global listeners get an \`onCleanup\`. Bindings and effects don't need one: their scope disposes them.

## Effects

- **For side effects only**: storage, network, logging, imperative APIs. Keep each one small and focused.
- **Never write a signal the same effect reads.** It re-triggers itself. If you're computing a value, use a computed signal.
- **Untrack deliberately.** \`peek()\` and \`untrack\` are for values an effect needs but shouldn't re-run for. Comment why.
- **Own long-lived effects.** Outside a component, keep the dispose function \`$e\` returns, or create effects inside \`root\`.

## Accessibility

- Use the element for the job: \`button\` for actions, \`a\` for navigation, \`label\` around or for every input, headings in order.
- Give icon-only buttons an \`ariaLabel\`.
- Fia's ARIA types reject roles without required names (\`listbox\`, \`dialog\`, …) and invalid \`aria-*\` values. Fix the markup rather than casting.
- Prefer native \`dialog\`, \`details\` and form validation to hand-built versions.

## TypeScript

- Compile with \`"strict": true\` and run \`tsc --noEmit\` in CI. Most Fia mistakes are type errors.
- Annotate literal unions when creating signals, \`$(Mut<Theme>("light"))\`, so the signal accepts every member.
- Type component props explicitly; let everything else infer.

## Common mistakes

| Mistake | What happens | Fix |
|---|---|---|
| \`p(count.value)\` | The text never updates | \`p(count)\` or \`p($(() => …))\` |
| \`const { name } = store\` | \`name\` is frozen at its first value | Read \`store.name\` in the binding |
| \`button("Save", props, () => { span("…") })\` | The callback is the click handler, so nothing renders | Children after text take \`(el, onMount)\`; or use \`button(props, () => …)\` |
| Writing a read-only signal or key | Compile error; throws at runtime | \`Mut(...)\` or list the key in \`$(obj, "key")\` |
| An effect writes what it reads | It re-runs itself | Derive with \`$(() => …)\` |
| Using \`Each\`'s \`index\` as identity | The wrong item changes after a reorder | Use the item or its id |
| A timer without \`onCleanup\` | It keeps running after the component is gone | \`onCleanup(() => clearInterval(id))\` |
| \`Show\` for a condition that never changes | Needless bookkeeping | Plain \`if\` |

## For coding agents

[Coding agents](agents.md) has a block of these rules to paste into your repository's \`AGENTS.md\`, along with where agents find the docs, how they should check their work, and what to look for when reviewing their code.
`;var Dn=`# Coding agents

This page is for anyone who has an AI coding agent write Fia code. It covers where an agent finds the docs, the instructions to put in your repository, and the loop an agent should follow. Nothing here depends on a particular agent, model or vendor: it works with any tool that can read files or fetch a URL and run a command.

Fia suits agents well. There's no compiler step or framework runtime to reason about, the API is small, and the types reject most UI mistakes before the code runs, so \`tsc\` gives an agent fast, precise feedback.

## Give it the docs

Agents trained mostly on React and similar libraries will guess at Fia from habit. Give yours the docs before it writes code.

| Source | What it is | Use it when |
|---|---|---|
| [\`llms.txt\`](https://o-sofos.github.io/fia/llms.txt) | An index: one line per page, each linking to the page's Markdown | The agent fetches pages on demand |
| [\`llms-full.txt\`](https://o-sofos.github.io/fia/llms-full.txt) | Every page in one Markdown file, with the API reference | The agent should read everything once |
| The installed package | Fia's type declarations, with the same JSDoc as the [API reference](../../../docs/api.md) | The project pins a version other than the latest |

The site always describes the latest version; \`llms.txt\` states which one. Fia is before 1.0 and APIs can change between minor versions, so when the project's installed version differs, the installed types win.

For an agent without web access, keep a copy in the repository and point at it from your instructions:

\`\`\`bash
curl -o docs/fia.md https://o-sofos.github.io/fia/llms-full.txt
\`\`\`

Refresh it when you update Fia.

## Add instructions to your repository

Most coding agents read an \`AGENTS.md\` file at the repository root. If yours reads a different file, make that file say "Follow AGENTS.md" (or include the block below in it too), so every agent works from one set of rules.

Paste this block into \`AGENTS.md\` and adjust the commands at the end to your project:

\`\`\`md
## UI: Fia (@fia/core)

The UI is built with Fia: signals plus typed element functions. There is no JSX,
no virtual DOM, no hooks and no re-render.

Docs: https://o-sofos.github.io/fia/llms-full.txt (every page as Markdown). Read
it, or at least the "Best practices" page, before writing UI code. If the
installed version of Fia differs from the docs, its type declarations win.

### How Fia works
- Element functions (\`div\`, \`button\`, \`input\`, ...) create an element and append
  it to the current parent. \`div(() => { ... })\` nests: everything created in the
  callback goes inside the div.
- A component is a function that runs once and returns its root element.
  Bindings update the DOM afterwards; nothing re-renders.
- State is read-only by default: \`$(0)\` and \`$({ ... })\` can't be written.
  \`$(Mut(0))\` is a writable signal, \`$(obj, "key")\` makes only \`key\` writable,
  \`$(Mut(obj))\` makes every top-level key writable.
- \`$(() => ...)\` is a computed value, \`$e(() => ...)\` an effect, \`batch(fn)\` groups
  writes, \`onCleanup(fn)\` releases what a scope started.
- \`Show\`, \`Each\` and \`Match\` render structure that changes with state. Plain
  \`if\` and \`for\` render structure that doesn't.

### Rules
- No JSX, no hooks, no virtual-DOM patterns. Never rebuild elements in an
  effect: bind the one property that changes.
- Pass signals to elements, not their values: \`p(count)\` or
  \`\`p($(() => \`Total: \${count.value}\`))\`\`. \`p(count.value)\` renders a constant.
- Read store keys where they're used (\`store.name\` in the binding). Don't
  destructure stores.
- Derive values with \`$(() => ...)\`. Never keep one signal in sync with another
  through an effect, and never write a signal in an effect that reads it.
- Use \`$e\` only for side effects (storage, network, timers, imperative APIs).
  Give timers, listeners and subscriptions an \`onCleanup\`.
- A type error on a write means the state isn't declared mutable: opt in where
  it's declared. Never use \`as any\` or \`@ts-ignore\` to get past Fia's types.
- Handlers go in props (\`onclick: save\`). \`button\`, \`summary\`, \`option\` and
  \`optgroup\` also take a click handler after the text: \`button("Save", save)\`
  or \`button("Save", props, save)\`.
- \`Each\` keys objects by identity. A key function is for values that collide
  (duplicates); it doesn't keep rows for recreated objects. Never key or
  identify items by index.
- Use \`Match\` over a union instead of several \`Show\`s; for a discriminated
  union, \`Match(value, "tag", { ... })\`.
- \`Show\`'s branch receives the value narrowed: \`Show(() => state.user, (u) =>
  ...)\` gives \`u: Signal<User>\`, so don't add \`!\`. A type predicate narrows
  further: \`Show(value, isAdmin, (admin) => ...)\`.
- Replace nested objects and unions as a whole (\`state.load = { status:
  "ready", items }\`); their own keys are read-only.
- Load async data with \`resource(source, (value, signal) => fetch(..., {
  signal }))\` and render it with \`Match(res, "status", { loading, ready,
  error })\`. Don't track requests by hand with flags.
- Values many components need (user, theme, services) go through context:
  \`createContext<T>(name)\`, \`provide(key, value, () => ...)\`, and
  \`useContext(key)\` in the component body, never in a handler.
- Semantic elements: \`button\` for actions, \`a\` for navigation, a \`label\` for
  every input, \`ariaLabel\` on icon-only buttons.

### Testing
- Test components with \`@fia/core/testing\`: \`render(() => App())\`, \`fire.click(view.get("button"))\`, assert on \`view.text()\`, then \`view.dispose()\`. Wrap stateful tests in \`expectNoLeaks\`.

### Before finishing
- \`npx tsc --noEmit\` passes in strict mode. Fix errors at their cause.
- The tests pass: \`npm test\`.
\`\`\`

Keep the block short. It's a reminder of the rules an agent most often breaks, not a copy of the docs; the docs link carries the rest.

## The loop

Whatever the tool, an agent writing Fia code should work in this order.

1. **Read first.** Load \`llms-full.txt\`, or the pages for the task from \`llms.txt\`. Check the installed version of Fia against the version the docs state.
2. **Plan the state.** Decide what changes and what's derived before writing elements: which keys are mutable, which values are computed, which unions drive \`Match\`. This is where most Fia designs go right or wrong.
3. **Write in the idioms.** Components run once, signals go to elements, structure that changes goes through \`Show\`, \`Each\` or \`Match\`. The [best practices](best-practices.md) list them all.
4. **Type-check.** Run \`tsc --noEmit\` and read the errors as design feedback, not obstacles (see below).
5. **Run it.** Mount the UI in a test or a page and exercise it (see [Testing](#testing)).

### Reading type errors

Fia's types encode its rules, so its errors usually point at the fix. An agent should never silence one with a cast.

| Error | What it means | Fix |
|---|---|---|
| \`Cannot assign to 'x' because it is a read-only property\` | The state wasn't declared mutable | \`Mut(...)\`, or list the key: \`$(obj, "x")\` |
| A \`Match\` case is missing (\`property 'error' is missing\`) | The union gained a member, or a case was forgotten | Handle the case, or add \`_\` for open types |
| A prop name or value is rejected | A typo, or a prop that element doesn't have | Use the element's real prop; check the [API reference](../../../docs/api.md) |
| An ARIA prop or role is rejected | Invalid \`aria-*\` value, or a role missing a required name | Fix the markup |

At runtime, a write to a read-only store throws an error that starts with \`[Fia]\` and says how to opt in. Writing a read-only signal throws \`Cannot update a read-only signal.\`; create it with \`$(Mut(value))\` instead.

## Testing

Fia needs only a DOM: run tests in a browser, or in Node or Bun with happy-dom or jsdom. Mount the component into a container, act on it, check the DOM, and unmount, which disposes every effect the component created:

\`\`\`ts
const Counter = () => {
  const count = $(Mut(0));
  return div(() => {
    span(count);
    button("+1", () => count.value++);
  });
};

const container = document.createElement("div");
document.body.append(container);
const unmount = mount(Counter, container);

container.querySelector("button")!.click();
console.assert(container.querySelector("span")!.textContent === "1");

unmount();
container.remove();
\`\`\`

Two details trip agents up:

- **Events must bubble to the document.** Fia delegates common events to one listener per type on \`document\`, so the container must be attached to the document, and synthetic events need \`{ bubbles: true }\`. \`element.click()\` already bubbles.
- **Updates are synchronous.** A write updates the DOM before the next line runs, so there's nothing to await between acting and asserting.

## Reviewing agent-written code

When you review Fia code an agent wrote, these are the patterns worth searching for:

- \`.value\` passed straight to an element function or prop: renders a constant.
- \`$e\` that assigns a signal: should usually be a computed value.
- \`as any\`, \`@ts-ignore\` or \`@ts-expect-error\` near state: a mutability opt-in was skipped.
- \`setInterval\`, \`addEventListener\` or \`new …Observer\` without \`onCleanup\`: leaks after unmount.
- \`Each\` with an index key, or \`Show\` around a condition that never changes.

The full list is in [Common mistakes](best-practices.md#common-mistakes).

## Working on Fia itself

To have an agent change the library rather than an app, point it at the repository's [\`AGENTS.md\`](https://github.com/o-sofos/fia/blob/main/AGENTS.md). It covers the architecture, the commands and the checks every change must pass, and it is written for any agent.
`;var jn=`# Errors and warnings

Every error Fia throws and every warning it logs starts with a code: \`[Fia E001]\` for errors, \`[Fia W001]\` for warnings. The message says what went wrong and how to fix it, and ends with a link to the code's entry below.

\`\`\`text
[Fia E001] Cannot write a read-only signal. Create it with $(Mut(value)) to make it writable, or derive the value with $(() => ...) instead of writing it. See https://o-sofos.github.io/fia/#/errors#e001
\`\`\`

Most of these are compile errors first: the types reject the same code the runtime does. You see the runtime error when a value crossed the type checker, through \`any\`, a cast, or data from outside (JSON, \`localStorage\`).

> [!TIP]
> Coding agents: search this page for the code in an error message. Each entry names the cause and the fix to apply where the state is declared, not where it fails.

## Errors

### E001

**Cannot write a read-only signal.** Signals are read-only unless created with \`Mut()\`.

\`\`\`ts
const count = $(0);
// @ts-expect-error
count.value = 1; // ❌ E001

const writable = $(Mut(0));
writable.value = 1; // ✅
\`\`\`

If the value follows other state, don't write it at all: derive it with \`$(() => …)\`.

### E002

**Cannot write the read-only store key.** A store's keys are read-only unless you opt in when you create it.

\`\`\`ts
const user = $({ name: "Ada", age: 36 });
// @ts-expect-error
user.age = 37; // ❌ E002

const editable = $({ name: "Ada", age: 36 }, "age"); // list the writable keys
editable.age = 37; // ✅
\`\`\`

\`$(Mut(obj))\` makes every top-level key writable; \`Mut()\` around one value makes that value's keys writable. Nested objects and arrays under a read-only key are read-only too: \`push\` on them is E002. Replace them through a writable key instead. See [Stores](guide/stores.md).

### E003

**Cannot delete the read-only store key.** Same cause and fix as [E002](#e002): only writable keys can be deleted.

### E004

**\`Match\` has no case for a value.** The types make \`Match\` exhaustive, so this means a value outside the matched type reached it at runtime, typically from JSON or a cast. Add the missing case, or \`_\` for values you don't list:

\`\`\`ts
const status = $(Mut<string>("idle")); // from a server: any string
Match(status, {
  idle: () => p("Ready"),
  loading: () => p("Loading…"),
  _: (s) => p($(() => \`Unknown status: \${s.value}\`)),
});
\`\`\`

Validate outside data at the boundary, so a bad value is rejected where it enters.

### E005

**\`useContext\` found no provider.** The context has no default and no enclosing \`provide\` sets it. Either wrap the subtree:

\`\`\`ts
type User = { name: string };
const UserContext = createContext<User>("User");

provide(UserContext, { name: "Ada" }, () => {
  p(useContext(UserContext).name);
});
\`\`\`

or give the context a default, \`createContext<User>("User", guest)\`. If a provider does enclose the component, the read is happening outside rendering: in an event handler, a timer, a promise callback or a computed. Read the context in the component's body and use the value later.

### E101

**\`mount()\` found no element for the selector.** The selector matches nothing, usually because the script runs before the element exists. Load the script at the end of \`<body>\`, with \`type="module"\` (deferred), or mount on \`DOMContentLoaded\`.

### E102

**\`mount()\` needs an HTMLElement.** The target is an SVG element, a text node or another non-HTML node. Mount into an HTML element such as a \`div\`.

### E103

**\`Portal\` found no element for the selector.** As with [E101](#e101), the selector matches nothing, usually because the element doesn't exist yet. Pass the element itself (\`Portal(document.body, …)\`), or render the portal after its target exists.

## Warnings

### W001

**\`Each\` got the same key twice.** Keys must be unique within one list. The duplicate is rendered without a key, so it's recreated on every update. Return a unique id from the key function, or remove the duplicates:

\`\`\`ts
type Row = { id: number; label: string };
const rows = $({ list: [] as Row[] }, "list");

Each(() => rows.list, (row) => li(row.label), (row) => row.id);
\`\`\`
`;var Bn=`# Testing

\`@fia/core/testing\` is the harness Fia tests itself with: render a component, fire events, check that nothing leaks, and run property tests. It works in any test runner with a DOM: Bun or Vitest with happy-dom or jsdom, or a browser runner.

## Setup

Install a DOM for your runner. With Bun and happy-dom:

\`\`\`sh
bun add -d @happy-dom/global-registrator
\`\`\`

Register the DOM in a preload, and reset Fia's state around every test:

\`\`\`ts nocheck
// test/setup.ts (in bunfig.toml: [test] preload = ["./test/setup.ts"])
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterEach, beforeEach } from "bun:test";
import { assertRuntimeIdle, resetDom } from "@fia/core/testing";

GlobalRegistrator.register();
beforeEach(resetDom);
afterEach(assertRuntimeIdle);
\`\`\`

\`resetDom()\` empties the document and drains Fia's element stack. \`assertRuntimeIdle()\` fails the test that left Fia's runtime dirty (an open batch, queued effects, an unbalanced element stack), instead of letting it break the next test. With Vitest, use \`environment: "jsdom"\` and the same two hooks in a setup file.

## Rendering

\`render(ui)\` renders into a fresh container under its own scope. Query the result, fire events, and \`dispose()\` at the end, which tears down every effect and binding the UI created:

\`\`\`ts
import { $, Mut, button, div, span } from "fia";
import { fire, render } from "fia/testing";
declare function test(name: string, fn: () => void | Promise<void>): void; // @hide
declare function expect(value: unknown): { toBe(expected: unknown): void }; // @hide

function Counter() {
  const count = $(Mut(0));
  return div(() => {
    span({ class: "count", textContent: count });
    button("+", () => count.value++);
  });
}

test("counts clicks", () => {
  const view = render(() => Counter());
  fire.click(view.get("button"));
  fire.click(view.get("button"));
  expect(view.get(".count").textContent).toBe("2");
  view.dispose();
});
\`\`\`

- \`get(selector)\` returns the first match or throws with the rendered HTML, so a test never asserts on \`null\` by accident. \`query\` returns \`null\` instead, and \`all\` returns every match.
- \`text()\` and \`html()\` read the container.
- \`fire.click\`, \`fire.input(el, value)\`, \`fire.change\`, \`fire.keydown(el, key)\`, \`fire.submit\` and the rest dispatch bubbling events, so they reach Fia's delegated listeners just like real input. \`fire(el, type)\` dispatches any other event.
- \`onMount\` callbacks run on the next animation frame: \`await nextFrame()\` before checking what they did.

## Leaks

\`expectNoLeaks(fn)\` fails if an effect or computed created inside \`fn\` is still subscribed after \`fn\` disposed what it rendered. The error lists each leak with the stack that created it. Pass an async function to check code that awaits:

\`\`\`ts
import { $, Mut, Show, p } from "fia";
import { expectNoLeaks, render } from "fia/testing";
declare function test(name: string, fn: () => void | Promise<void>): void; // @hide

test("the panel releases its bindings", () => {
  const open = $(Mut(true));
  expectNoLeaks(() => {
    const view = render(() => Show(open, () => p("panel")));
    open.value = false;
    open.value = true;
    view.dispose();
  });
});
\`\`\`

Create long-lived signals (like \`open\`) before the check starts: they outlive it on purpose. For finer control, \`trackLeaks()\` returns a tracker with \`leaked()\`, \`stop()\` and \`expectNone()\`.

## Property tests

\`checkProperty(name, spec)\` runs a check over many generated cases. When one fails, it shrinks the case to a minimal one and throws with a seed that replays it:

\`\`\`ts
import { $, Each, Mut, li, ul } from "fia";
import { checkProperty, render, shrinkArray } from "fia/testing";
declare function test(name: string, fn: () => void | Promise<void>): void; // @hide
declare function expect(value: unknown): { toEqual(expected: unknown): void }; // @hide

test("property: the list always shows the items, in order", () => {
  checkProperty("list matches items", {
    generate: (rng) => rng.shuffle(rng.subset(["a", "b", "c", "d", "e"])),
    shrink: (items) => shrinkArray(items),
    check: (items) => {
      const list = $({ items: [] as string[] }, "items");
      const view = render(() => ul(() => Each(() => list.items, (x) => li(x))));
      list.items = items;
      expect(view.all("li").map((el) => el.textContent)).toEqual(items);
      view.dispose();
    },
  });
});
\`\`\`

- \`rng\` (the generator passed to \`generate\`) has \`int\`, \`range\`, \`bool\`, \`pick\`, \`weighted\`, \`shuffle\` and \`subset\`; \`rng(seed)\` creates one directly.
- \`shrinkArray(items, shrinkItem?)\` and \`shrinkInt(n)\` produce smaller candidates; \`shrink\` returns any iterable of them.
- Set \`FIA_FUZZ_SEED=<seed> FIA_FUZZ_RUNS=1\` to replay a failure, and \`FIA_FUZZ_SCALE=20\` to run 20× the cases (Fia's CI does this with a random seed).
- \`checkProperty\` calls \`resetDom()\` before every attempt; pass \`reset\` to use your own.
`;var Hn=`# Examples

Small, complete patterns. Each one type-checks against the current version of Fia.

## Counter

\`\`\`ts
const count = $(Mut(0));

div(() => {
  button("−", () => count.value--);
  span(count);
  button("+", () => count.value++);
});
\`\`\`

## Toggle

\`\`\`ts
const open = $(Mut(false));

button({
  textContent: $(() => (open.value ? "Hide details" : "Show details")),
  ariaExpanded: $(() => (open.value ? "true" : "false")),
  onclick: () => (open.value = !open.value),
});
Show(open, () => p("Here are the details."));
\`\`\`

## Input binding

\`\`\`ts
const name = $(Mut(""));

input({ type: "text", placeholder: "Your name", value: name, oninput: (e) => (name.value = e.currentTarget.value) });
p($(() => \`Hello, \${name.value || "stranger"}!\`));
\`\`\`

## Conditional classes

\`\`\`ts
const active = $(Mut(false));

button({
  textContent: "Toggle",
  class: { btn: true, active },
  onclick: () => (active.value = !active.value),
});
\`\`\`

## Form with a store

\`\`\`ts
const form$ = $({ email: "", password: "" }, "email", "password");
const valid = $(() => form$.email.includes("@") && form$.password.length >= 8);

form(
  {
    onsubmit: (e) => {
      e.preventDefault();
      console.log({ ...form$ }); // a plain snapshot, not the proxy
    },
  },
  () => {
    input({ type: "email", value: $(() => form$.email), oninput: (e) => (form$.email = e.currentTarget.value) });
    input({ type: "password", value: $(() => form$.password), oninput: (e) => (form$.password = e.currentTarget.value) });
    button({ type: "submit", textContent: "Sign in", disabled: $(() => !valid.value) });
  },
);
\`\`\`

## Derived totals

\`\`\`ts
const cart = $({ price: 100, quantity: 2 }, "quantity");
const total = $(() => cart.price * cart.quantity);

div(() => {
  p($(() => \`\${cart.quantity} × $\${cart.price} = $\${total.value}\`));
  button("Add one", () => cart.quantity++);
});
\`\`\`

## Theme switch

\`\`\`ts
type Theme = "light" | "dark";
const theme = $(Mut<Theme>("light"));

div(
  {
    style: {
      background: Match(theme, { light: () => "#fff", dark: () => "#111" }),
      color: Match(theme, { light: () => "#111", dark: () => "#eee" }),
      padding: "2rem",
    },
  },
  () => {
    button("Toggle theme", () => (theme.value = theme.value === "dark" ? "light" : "dark"));
  },
);
\`\`\`

## Todo list

\`\`\`ts
interface Todo {
  id: number;
  text: string;
}

const state = $({ draft: "", nextId: 1, todos: [] as Todo[] }, "draft", "nextId", "todos");

const add = () => {
  const text = state.draft.trim();
  if (!text) return;
  batch(() => {
    state.todos = [...state.todos, { id: state.nextId++, text }];
    state.draft = "";
  });
};

div(() => {
  input({
    value: $(() => state.draft),
    oninput: (e) => (state.draft = e.currentTarget.value),
    onkeydown: (e) => e.key === "Enter" && add(),
  });
  button("Add", add);
  ul(() => {
    Each(() => state.todos, (todo) => {
      li(() => {
        span(todo.text);
        button({ textContent: "×", ariaLabel: \`Remove \${todo.text}\`, onclick: () => (state.todos = state.todos.filter((t) => t.id !== todo.id)) });
      });
    });
  });
});
\`\`\`

## Tabs

A literal union for the active tab makes \`Match\` check that every tab has content:

\`\`\`ts
const tabs = ["Home", "About", "Contact"] as const;
type Tab = (typeof tabs)[number];
const active = $(Mut<Tab>("Home"));

div(() => {
  div({ role: "tablist", ariaLabel: "Sections" }, () => {
    for (const tab of tabs) {
      button({
        role: "tab",
        textContent: tab,
        ariaSelected: $(() => (active.value === tab ? "true" : "false")),
        onclick: () => (active.value = tab),
      });
    }
  });
  Match(active, {
    Home: () => p("Welcome home."),
    About: () => p("About Fia."),
    Contact: () => p("Write to us."),
  });
});
\`\`\`

## Loading data

\`resource\` turns a request into a signal of \`loading | ready | error\`, and \`Match\` renders each state. Changing the search aborts the request in flight and starts a new one:

\`\`\`ts
const query = $(Mut(""));

const users = resource(query, (q, signal) =>
  fetch(\`/api/users?q=\${encodeURIComponent(q)}\`, { signal }).then((r) => r.json() as Promise<string[]>),
);

input({ type: "search", placeholder: "Search users", oninput: (e) => (query.value = e.currentTarget.value) });
button("Reload", () => users.refetch());

Match(users, "status", {
  loading: () => p("Loading…"),
  ready: (u) => ul(() => u.value.data.forEach((name) => li(name))),
  error: (u) => p({ class: "error", textContent: $(() => \`Failed: \${String(u.value.error)}\`) }),
});
\`\`\`

For state that isn't a request, the same shape works by hand: hold a discriminated union in a store field and replace it as things change ([Unions](guide/stores.md#unions)).

## Modal dialog

The native \`dialog\` element handles focus, Escape and the backdrop:

\`\`\`ts
const modal = dialog({ ariaLabel: "Confirm" }, (el) => {
  p("Delete this item?");
  button("Cancel", () => el.close());
  button("Delete", () => {
    console.log("deleted");
    el.close();
  });
});

button("Delete…", () => modal.showModal());
\`\`\`

## Timer with cleanup

\`\`\`ts
function Stopwatch() {
  const seconds = $(Mut(0));
  const running = $(Mut(false));

  $e(() => {
    if (!running.value) return;
    const id = setInterval(() => seconds.value++, 1000);
    onCleanup(() => clearInterval(id));
  });

  return div(() => {
    span($(() => \`\${seconds.value}s\`));
    button({ textContent: $(() => (running.value ? "Stop" : "Start")), onclick: () => (running.value = !running.value) });
  });
}
\`\`\`
`;var Wn=`# Contributing

Fia is developed in the open at [github.com/o-sofos/fia](https://github.com/o-sofos/fia). This page covers the parts of contributing that are about this site. The repository's \`AGENTS.md\` covers the library itself: architecture, tests, benchmarks and release.

## The docs rule

**A change isn't done until the docs describe it.** If a change adds, removes or alters anything a user can observe (an export, a signature, a behaviour, an error message they might search for), update the docs in the same commit:

- the JSDoc on the declaration, which becomes the [API reference](../../../docs/api.md);
- the guide page that explains the feature, and any tutorial step or example that uses it;
- the built site in \`docs/\`, with \`bun run build:docs\`.

\`bun run check:docs\` enforces what a machine can check, in CI and in the agent hooks. Judging whether the prose still matches the behaviour is on the author and the reviewer.

## Where things live

| Path | What |
|---|---|
| \`src/docs/content/*.md\` | Every page, as Markdown. Readable on GitHub as-is. |
| \`src/docs/content/pages.ts\` | The page list and sidebar order |
| \`src/docs/demos/*.ts\` | Live demos embedded with \`:::demo <name>\` |
| \`src/docs/ui\`, \`src/docs/lib\` | The site itself, written in Fia |
| \`scripts/build-docs.ts\` | Builds the site into \`docs/\` (GitHub Pages) |
| \`scripts/check-docs.ts\` | The docs gate |
| \`docs/\` | Build output. Never edit it by hand. |

The API reference is generated: it comes from the JSDoc on each export in \`src/core\`, so to change it, edit the comment.

## Commands

\`\`\`bash
bun run dev:docs     # serve the site on :4001, rebuild and reload on change
bun run build:docs   # rebuild docs/ (commit the result)
bun run check:docs   # what CI checks (below)
\`\`\`

## What \`check:docs\` checks

- **Every code sample type-checks** against the current source. TypeScript fences (\`ts\`) are compiled as modules; Fia's exports are available as globals, so samples can skip their imports.
- **Every public export is documented.** Functions and other values need JSDoc and a mention in a guide; types need JSDoc. Exports tagged \`@internal\` are exempt and left out of the reference.
- **Every link resolves**, to an existing page and heading.
- **Every page is listed** in \`pages.ts\`, and every \`:::demo\` exists.
- **\`docs/\` is up to date** with its sources.
- **Every error code is documented.** A message thrown or logged with \`fiaMessage("E…", …)\` in \`src/core\` needs a \`### E…\` entry on the [errors page](errors.md) with its cause and fix, and an entry whose code is no longer used fails too.

## Writing code samples

Samples are compiled, so they can't drift. A few markers help:

| In a fence | Effect |
|---|---|
| Language \`ts\` | Type-checked |
| \`ts nocheck\` | Shown as-is, not checked. Use sparingly, e.g. for import lists. |
| \`ts title="main.ts"\` | Shows a file name instead of the language |
| a line ending in \`// @hide\` | Checked but not shown: setup a fragment needs, like \`declare const user: …\` |
| \`// @ts-expect-error\` on its own line | Not shown; the next line **must** be a type error. Use it to show what the compiler rejects. |

\`\`\`md
const count = $(0);
// @ts-expect-error
count.value = 1; // ❌ read-only
\`\`\`

## Style

- Write for someone who knows TypeScript and the DOM but not Fia. Lead with what the reader can do, then how.
- Short sentences, active voice, present tense. Code beats prose: show the call, then explain it.
- One idea per section. Use \`##\` and \`###\` headings; they feed the outline and search.
- Link to the page that owns a topic rather than repeating it.
- Use callouts (\`> [!NOTE]\`, \`> [!TIP]\`, \`> [!WARNING]\`, \`> [!CAUTION]\`) for things readers must not miss, and only for those.
- Samples follow the [best practices](best-practices.md): immutable by default, signals passed to bindings, handlers in props.

## Adding a page

1. Write \`src/docs/content/<section>/<name>.md\`, starting with a \`# Title\`.
2. Import it in \`pages.ts\` and add it to a section.
3. Run \`bun run dev:docs\` to preview, then \`bun run check:docs\` and \`bun run build:docs\`.
`;var Ne=[{title:"Getting started",pages:[{slug:"introduction",source:kn},{slug:"installation",source:Mn}]},{title:"Tutorial",pages:[{slug:"tutorial/1-first-app",source:Tn},{slug:"tutorial/2-signals",source:En},{slug:"tutorial/3-stores",source:Cn},{slug:"tutorial/4-lists-and-conditions",source:An},{slug:"tutorial/5-components",source:Vn},{slug:"tutorial/6-effects",source:Gn}]},{title:"Guides",pages:[{slug:"guide/elements",source:Pn},{slug:"guide/reactivity",source:Fn},{slug:"guide/stores",source:$n},{slug:"guide/control-flow",source:Ln},{slug:"guide/components",source:In},{slug:"guide/performance",source:Rn},{slug:"guide/type-safety",source:Kn},{slug:"guide/testing",source:Bn},{slug:"guide/svg",source:On}]},{title:"Best practices",pages:[{slug:"best-practices",source:Nn},{slug:"agents",source:Dn},{slug:"examples",source:Hn}]},{title:"Reference",pages:[{slug:"api",source:null},{slug:"errors",source:jn},{slug:"contributing",source:Wn}]}];var bt=(e,t="")=>`#/${e}${t?`#${t}`:""}`;function Un(e,t){if(/^[a-z][a-z0-9+.-]*:/i.test(e))return{kind:"external",href:e};if(e.startsWith("#/")){let[s,i=""]=e.slice(2).split("#");return{kind:"internal",slug:s.replace(/\/$/,""),anchor:i,route:e}}if(e.startsWith("#")){let s=e.slice(1);return{kind:"internal",slug:t,anchor:s,route:bt(t,s)}}let[n,a=""]=e.split("#");if(/(^|\/)docs\/api\.md$/.test(n))return{kind:"internal",slug:"api",anchor:a,route:bt("api",a)};let r=t.split("/").slice(0,-1);for(let s of n.replace(/\.md$/,"").split("/"))if(s==="..")r.pop();else if(s&&s!==".")r.push(s);let o=r.join("/");return{kind:"internal",slug:o,anchor:a,route:bt(o,a)}}function yt(){return g({class:"tasks"},()=>{A("My tasks"),v("Nothing is reactive yet: these are plain elements."),D(()=>{for(let e of["Read the tutorial","Build something small"])N(e)})})}function St(){let e=m(x("")),t=m(()=>e.value.trim().length);return g({class:"tasks"},()=>{A("My tasks"),V({type:"text",placeholder:"What needs doing?",maxLength:80,value:e,oninput:(n)=>e.value=n.currentTarget.value}),v(m(()=>t.value===0?"Type a task above.":`Next up: ${e.value.trim()}`)),v({class:"hint",textContent:m(()=>`${t.value} / 80 characters`)})})}function vt(){let e=m({draft:"",nextId:1,tasks:[]},"draft","nextId","tasks"),t=()=>{let n=e.draft.trim();if(!n)return;X(()=>{e.tasks=[...e.tasks,{id:e.nextId,title:n,done:!1}],e.nextId++,e.draft=""})};return g({class:"tasks"},()=>{A("My tasks"),ne({onsubmit:(n)=>{n.preventDefault(),t()}},()=>{V({type:"text",placeholder:"What needs doing?",value:m(()=>e.draft),oninput:(n)=>e.draft=n.currentTarget.value}),w({type:"submit",textContent:"Add",disabled:m(()=>!e.draft.trim())})}),v(m(()=>`${e.tasks.length} ${e.tasks.length===1?"task":"tasks"}`))})}function xt(){let e=m({draft:"",nextId:3,tasks:[{id:1,title:"Read the tutorial",done:!0},{id:2,title:"Build something small",done:!1}]},"draft","nextId","tasks"),t=m(x("all")),n=m(()=>e.tasks.filter((s)=>t.value==="all"||s.done===(t.value==="done"))),a=()=>{let s=e.draft.trim();if(!s)return;X(()=>{e.tasks=[...e.tasks,{id:e.nextId,title:s,done:!1}],e.nextId++,e.draft=""})},r=(s)=>{e.tasks=e.tasks.map((i)=>i.id===s?{...i,done:!i.done}:i)},o=(s)=>{e.tasks=e.tasks.filter((i)=>i.id!==s)};return g({class:"tasks"},()=>{A("My tasks"),ne({onsubmit:(s)=>(s.preventDefault(),a())},()=>{V({type:"text",placeholder:"What needs doing?",value:m(()=>e.draft),oninput:(s)=>e.draft=s.currentTarget.value}),w({type:"submit",textContent:"Add"})}),g({class:"filters"},()=>{for(let s of["all","active","done"])w({textContent:s,class:m(()=>t.value===s?"active":""),onclick:()=>t.value=s})}),D(()=>{U(n,(s)=>{N({class:s.done?"done":""},()=>{V({type:"checkbox",checked:s.done,onchange:()=>r(s.id)}),y(s.title),w({textContent:"×",ariaLabel:`Delete ${s.title}`,onclick:()=>o(s.id)})})})}),B(()=>n.value.length===0,()=>{v(ce(t,{all:()=>"No tasks yet.",active:()=>"Nothing left to do.",done:()=>"Nothing finished yet."}))})})}function kr(e,t){return Z({class:"card"},()=>{A(e),t()})}function Mr(e){let t=m(x(""));return ne({onsubmit:(n)=>{n.preventDefault();let a=t.value.trim();if(a)e.onAdd(a);t.value=""}},()=>{V({type:"text",placeholder:"What needs doing?",value:t,oninput:(n)=>t.value=n.currentTarget.value}),w({type:"submit",textContent:"Add"})})}function Tr(e){return g({class:"filters"},()=>{for(let t of["all","active","done"])w({textContent:t,class:m(()=>e.filter.value===t?"active":""),onclick:()=>e.filter.value=t})})}function Er(e){let{task:t}=e;return N({class:t.done?"done":""},()=>{V({type:"checkbox",checked:t.done,onchange:e.onToggle}),y(t.title),w({textContent:"×",ariaLabel:`Delete ${t.title}`,onclick:e.onRemove})})}function Cr(e){return v(ce(e.filter,{all:()=>"No tasks yet.",active:()=>"Nothing left to do.",done:()=>"Nothing finished yet."}))}function wt(){let e=m({nextId:1,tasks:[]},"nextId","tasks"),t=m(x("all")),n=m(()=>e.tasks.filter((s)=>t.value==="all"||s.done===(t.value==="done"))),a=(s)=>X(()=>{e.tasks=[...e.tasks,{id:e.nextId,title:s,done:!1}],e.nextId++}),r=(s)=>e.tasks=e.tasks.map((i)=>i.id===s?{...i,done:!i.done}:i),o=(s)=>e.tasks=e.tasks.filter((i)=>i.id!==s);return kr("My tasks",()=>{Mr({onAdd:a}),Tr({filter:t}),D(()=>{U(n,(s)=>{Er({task:s,onToggle:()=>r(s.id),onRemove:()=>o(s.id)})})}),B(()=>n.value.length===0,()=>{Cr({filter:t})})})}var qn="fia-tutorial-tasks";function Ar(){try{let e=JSON.parse(localStorage.getItem(qn)??"[]");return Array.isArray(e)?e:[]}catch{return[]}}function Vr(e,t){return Z({class:"card"},()=>{A(e),t()})}function Gr(e){let t=m(x(""));return ne({onsubmit:(n)=>{n.preventDefault();let a=t.value.trim();if(a)e.onAdd(a);t.value=""}},()=>{V({type:"text",placeholder:"What needs doing?",value:t,oninput:(n)=>t.value=n.currentTarget.value}),w({type:"submit",textContent:"Add"})})}function Pr(e){return g({class:"filters"},()=>{for(let t of["all","active","done"])w({textContent:t,class:m(()=>e.filter.value===t?"active":""),onclick:()=>e.filter.value=t})})}function Fr(e){let{task:t}=e;return N({class:t.done?"done":""},()=>{V({type:"checkbox",checked:t.done,onchange:e.onToggle}),y(t.title),w({textContent:"×",ariaLabel:`Delete ${t.title}`,onclick:e.onRemove})})}function $r(e){return v(ce(e.filter,{all:()=>"No tasks yet.",active:()=>"Nothing left to do.",done:()=>"Nothing finished yet."}))}function kt(){let e=Ar(),t=m({nextId:Math.max(0,...e.map((l)=>l.id))+1,tasks:e},"nextId","tasks"),n=m(x("all")),a=m(x(!1)),r=m(()=>t.tasks.filter((l)=>n.value==="all"||l.done===(n.value==="done"))),o=m(()=>t.tasks.filter((l)=>!l.done).length);T(()=>{localStorage.setItem(qn,JSON.stringify(t.tasks)),a.value=!0;let l=setTimeout(()=>a.value=!1,1200);P(()=>clearTimeout(l))});let s=(l)=>X(()=>{t.tasks=[...t.tasks,{id:t.nextId,title:l,done:!1}],t.nextId++}),i=(l)=>t.tasks=t.tasks.map((p)=>p.id===l?{...p,done:!p.done}:p),h=(l)=>t.tasks=t.tasks.filter((p)=>p.id!==l),c=()=>t.tasks=t.tasks.filter((l)=>!l.done);return Vr("My tasks",()=>{Gr({onAdd:s}),Pr({filter:n}),D(()=>{U(r,(l)=>{Fr({task:l,onToggle:()=>i(l.id),onRemove:()=>h(l.id)})})}),B(()=>r.value.length===0,()=>{$r({filter:n})}),g({class:"row hint"},()=>{y(m(()=>`${o.value} left`)),y({textContent:"Saved",style:{visibility:m(()=>a.value?"visible":"hidden")}}),w({textContent:"Clear done",onclick:c})})})}var _n={counter:Me,"tutorial-1":yt,"tutorial-2":St,"tutorial-3":vt,"tutorial-4":xt,"tutorial-5":wt,"tutorial-6":kt};var zn=["Mounting","Reactivity","Control flow","Execution context","Element utilities","Testing","Types","HTML elements","SVG elements"];var Yn=(e,t="nocheck")=>{let n=e.includes("```")?"````":"```";return`${n}ts ${t}
${e}
${n}`};function Jn(e,t){let n=[`### \`${e.name}\` {#${e.name}}`,""];if(e.deprecated)n.push(`> [!WARNING]
> **Deprecated.** ${e.deprecated}`,"");if(n.push(Yn(e.signature),""),e.doc)n.push(e.doc,"");if(e.params.length)n.push("**Parameters**","",...e.params.map((o)=>`- \`${o.name}\`${o.doc?`: ${o.doc.replace(/\n+/g," ")}`:""}`),"");if(e.returns)n.push(`**Returns** ${e.returns.replace(/\n+/g," ")}`,"");for(let o of e.examples)n.push(Yn(o),"");let[a,r]=e.source.split("#");return n.push(`Exported from ${e.from.map((o)=>`\`${o}\``).join(", ")} · [Source](${t}/blob/main/${a}#${r})`,""),n.join(`
`)}function Xn(e,t){let n=new Map;for(let r of e){let o=n.get(r.category)??[];o.push(r),n.set(r.category,o)}let a=["# API reference\n\nEverything the public entry points export, generated from the JSDoc in `src/core` on every docs build. To change an entry, edit the comment on its declaration.\n\n| Entry point | Contents |\n|---|---|\n| `fia` | Everything below |\n| `fia/signals` | Reactivity only, no DOM |\n| `fia/elements` | Reactivity, HTML elements and `mount` |\n| `fia/control` | Reactivity and `Show`, `Each`, `Match` |\n| `fia/svg` | SVG elements and their types |\n\nAll entry points tree-shake the same way, so pick the one that reads best. See [Installation](installation.md#entry-points)."];for(let r of[...zn,...[...n.keys()].filter((o)=>!zn.includes(o))]){let o=n.get(r);if(!o?.length)continue;let s=r.toLowerCase().replace(/\s+/g,"-");if(a.push(`## ${r} {#${s}}`),r==="HTML elements")a.push("One factory per HTML tag, all with the call shapes described in [Elements](guide/elements.md). Exported from `fia` and `fia/elements`.",o.map((i)=>`\`${i.name}\``).join(" "));else if(r==="SVG elements"){let i=o.filter((c)=>c.from.includes("fia/svg")),h=o.filter((c)=>!c.from.includes("fia/svg"));a.push("Exported from `fia/svg` under their tag names. See [SVG](guide/svg.md).",i.map((c)=>`\`${c.name}\``).join(" "),"The main `fia` entry re-exports common ones with an `svg` prefix, so they don't clash with HTML names:",h.map((c)=>`\`${c.name}\``).join(" "))}else if(r==="Types"){let i=o.filter((c)=>/^SVG\w+Attributes$/.test(c.name)),h=o.filter((c)=>!i.includes(c));if(a.push(...h.map((c)=>Jn(c,t))),i.length)a.push("### SVG attribute types {#svg-attribute-types}","Props accepted by each SVG element factory, exported from `fia/svg`:",i.map((c)=>`\`${c.name}\``).join(" "))}else a.push(...o.map((i)=>Jn(i,t)))}return a.join(`

`)+`
`}function Mt(e){let t=[];for(let n of e)if(n.type==="paragraph")t.push(ae(n.text));else if(n.type==="code")t.push(n.code);else if(n.type==="list")t.push(...n.items.map(Mt));else if(n.type==="quote")t.push(Mt(n.blocks));else if(n.type==="table")t.push([n.head,...n.rows].map((a)=>a.map(ae).join(" ")).join(" "));return t.join(" ").replace(/\s+/g," ").trim()}function Zn(e,t,n){let a=[],r={href:`#/${e}`,pageTitle:t,heading:t,text:"",kind:"page"},o=[],s=()=>{r.text=Mt(o),a.push(r)};for(let i of n)if(i.type==="heading"&&(i.level===2||i.level===3))s(),r={href:`#/${e}#${i.id}`,pageTitle:t,heading:ae(i.text),text:"",kind:"section"},o=[];else if(i.type!=="heading"||i.level>3)o.push(i);return s(),a}var Lr=(e)=>e.toLowerCase().split(/[\s,;:()"'`]+/).filter(Boolean);function Qn(e,t,n=12){let a=Lr(t);if(!a.length)return[];let r=[];for(let o of e){let s=o.heading.toLowerCase(),i=s.split(/[^\w$]+/),h=o.pageTitle.toLowerCase(),c=o.text.toLowerCase(),l=0,p=!0;for(let f of a){let u=0;if(i.includes(f))u+=16;else if(i.some((b)=>b.startsWith(f)))u+=10;else if(s.includes(f))u+=6;if(h.includes(f))u+=3;let d=c.indexOf(f);if(d>=0){let b=0;for(let S=d;S>=0&&b<5;S=c.indexOf(f,S+f.length))b++;u+=1+b*0.4}if(u===0){p=!1;break}l+=u}if(!p)continue;if(o.kind==="api"&&s===a.join(" "))l+=40;if(o.kind==="page")l+=2;r.push({doc:o,score:l,snippet:Ir(o.text,a)})}return r.sort((o,s)=>s.score-o.score).slice(0,n)}function Ir(e,t){let n=e.toLowerCase();for(let a of t){let r=n.indexOf(a);if(r<0)continue;let o=Math.max(0,r-50),s=Math.min(e.length,r+a.length+70);return[(o>0?"…":"")+e.slice(o,r),e.slice(r,r+a.length),e.slice(r+a.length,s)+(s<e.length?"…":"")]}return e?["","",e.slice(0,120)+(e.length>120?"…":"")]:null}function ea(e,t){let n=[];for(let a of e)for(let r of a.pages){let o=r.source??t[r.slug];if(o===void 0)throw Error(`[docs] no source for page "${r.slug}"`);let s=xn(o),i=s.find((c)=>c.type==="heading"&&c.level===1),h=[];for(let c of s)if(c.type==="heading"&&c.level>1)h.push({level:c.level,text:ae(c.text),id:c.id});n.push({slug:r.slug,title:i&&i.type==="heading"?ae(i.text):r.slug,section:a.title,file:r.source===null?null:`src/docs/content/${r.slug}.md`,source:o,blocks:s,headings:h,prev:null,next:null})}return n.forEach((a,r)=>{a.prev=n[r-1]??null,a.next=n[r+1]??null}),n}var re={version:"0.3.16",repo:"https://github.com/o-sofos/fia",sizes:[{name:"full",gzip:11765},{name:"signals-only",gzip:2568},{name:"elements-only",gzip:5792},{name:"hello-world",gzip:5772}],api:[{name:"$",kind:"function",signature:`function $<T>(compute: () => T): Signal<T>;
function $<const T extends string | number | boolean | null | undefined>(initial: Mutable<T>): WritableSignal<Widen<T>>;
function $<const T extends readonly unknown[]>(initial: Mutable<T>): ReactiveStore<T extends readonly (infer U)[] ? U[] : T, AllKeys<T extends readonly (infer U)[] ? U[] : T>>;
function $<const T extends Record<string, unknown>>(initial: Mutable<T>): ReactiveStore<T, AllKeys<T>>;
function $<const T extends object>(initial: T): ReactiveStore<T>;
function $<const T extends object, M extends AllKeys<T>>(initial: T, ...mutable: M[]): ReactiveStore<T, M>;
function $<const T extends string | number | boolean | null | undefined>(initial: T): Signal<Widen<T>>;
function $<const T extends readonly unknown[]>(initial: T): ReactiveStore<Readonly<T extends readonly (infer U)[] ? U[] : T>>;`,doc:'Create a signal, a computed value, or a reactive store. Everything is\nread-only unless you opt in.\n\n- `$(primitive)` → a read-only `Signal<T>`\n- `$(Mut(primitive))` → a `WritableSignal<T>`\n- `$(() => expr)` → a computed `Signal<T>`, cached and recomputed lazily\n- `$(object)` → a frozen `ReactiveStore`; each property is reactive\n- `$(object, "key", …)` → a store whose listed keys are writable\n- `$(Mut(object))` → a store whose top-level keys are all writable\n\n```ts\nconst count = $(Mut(0));\ncount.value++;\n\nconst double = $(() => count.value * 2);\n\nconst state = $({ name: "Ada", age: 36 }, "age");\nstate.age++;         // ✅ listed as writable\nstate.name = "Grace"; // ❌ compile error; throws at runtime\n```',params:[{name:"initial",doc:"The initial value, object, or computation function"}],returns:"A signal for primitives and functions, a store for objects",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1426",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"$e",kind:"function",signature:"function $e(fn: EffectFn): () => void;",doc:"Create a reactive effect: runs `fn` now, and again (synchronously)\nwhenever a signal it read changes.\n\n```ts\nconst stop = $e(() => {\n  document.title = `Count: ${count.value}`;\n});\nstop(); // never runs again\n```\n\nEffects created inside another effect (or inside a Show/Each/Match branch)\nare owned by it and disposed automatically when it re-runs or is disposed.",params:[{name:"fn",doc:"The effect function to run"}],returns:"A dispose function to stop the effect",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L535",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"a",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"a",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"abbr",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"address",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"AnchorElementFactory",kind:"interface",signature:`interface AnchorElementFactory {
  /** Create an empty anchor */
  (): HTMLAnchorElement;


  /** Create anchor with children callback only */
  (children: ChildrenCallback<HTMLAnchorElement>): HTMLAnchorElement;


  /** Create anchor with href shorthand */
  (href: string): HTMLAnchorElement;

  /** Create anchor with href and text shorthand */
  (href: string, text: TextContent): HTMLAnchorElement;

  /** Create anchor with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<"a">>(
    props: P & ContextualValidateProps<P, LooseElementProps<"a">, "a">,
  ): SmartElement<"a", P>;

  /** Create anchor with props and children (generic) */
  <const P extends LooseElementProps<"a">>(
    props: P & ContextualValidateProps<P, LooseElementProps<"a">, "a">,
    children: ChildrenCallback<SmartElement<"a", P>>,
  ): SmartElement<"a", P>;

  /** Create anchor with href, text, and additional props */
  <const P extends Omit<LooseElementProps<"a">, "href">>(
    href: string,
    text: TextContent,
    props: P &
      ContextualValidateProps<P, Omit<LooseElementProps<"a">, "href">, "a">,
  ): SmartElement<"a", P & { href: string }>;
}`,doc:`Factory for anchor elements with href/text shorthand.
Overloads: a(), a(href), a(href, text), a(href, text, props), plus existing patterns`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/AnchorElementFactory.ts#L26",from:["fia","fia/elements"],category:"Types"},{name:"animate",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"animateMotion",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"animateTransform",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"area",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"article",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"aside",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"assertRuntimeIdle",kind:"function",signature:"function assertRuntimeIdle(): void;",doc:`Throw if the runtime isn't idle: an unbalanced push/pop of the execution
context, an unclosed batch, queued effects, or a leaked tracking/owner
scope. Always leaves the context stack drained so one failure doesn't
cascade into the following tests.`,params:[],returns:"",examples:[],deprecated:null,source:"src/testing/runtime.ts#L25",from:["fia/testing"],category:"Testing"},{name:"AssignableString",kind:"type",signature:`type AssignableString = string & {
  readonly __assignable?: unique symbol;
};`,doc:'Branded string type that prevents union simplification.\nThis allows `"1rem" | AssignableString` to remain as-is instead of\nbeing simplified to just `string` or `CSSLength`.',params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L222",from:["fia","fia/elements"],category:"Types"},{name:"audio",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"b",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"base",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"batch",kind:"function",signature:"function batch(fn: () => void): void;",doc:`Batch multiple signal updates into a single effect run: effects that
depend on the written signals run once, after \`fn\` returns.

\`\`\`ts
batch(() => {
  count.value = 1;
  name.value = "John";
});
// Effects run only once here
\`\`\``,params:[{name:"fn",doc:"The function containing state updates to batch"}],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L509",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"bdi",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"bdo",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"Bindable",kind:"type",signature:"type Bindable<T> = T | Signal<T | null | undefined>;",doc:"An attribute/property value: a static value, or a signal that may also be\n`null`/`undefined` — which removes the attribute (or resets the property).",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1481",from:["fia","fia/elements"],category:"Types"},{name:"blockquote",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"body",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"br",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"button",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"canvas",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"caption",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"Catch",kind:"function",signature:"function Catch(render: () => void, fallback: (error: unknown, reset: () => void) => void): void;",doc:"Error boundary: renders `render`, and if it throws, or an effect, binding\nor control-flow block inside it throws later, replaces it with\n`fallback(error, reset)`. `reset()` renders the content again.\n\nErrors in event handlers, timers and promises happen outside the render\ntree and aren't caught (handle them where they occur; `resource` turns\nrequest failures into its `error` state). An error in the fallback goes to\nthe next `Catch` up; with none, it's thrown as usual.",params:[],returns:"",examples:[`Catch(
  () => Chart(data),
  (error, reset) => div(() => {
    p(\`The chart failed: \${String(error)}\`);
    button("Try again", reset);
  }),
);`],deprecated:null,source:"src/core/control/control.ts#L222",from:["fia","fia/control"],category:"Control flow"},{name:"checkProperty",kind:"function",signature:"function checkProperty<C>(name: string, spec: PropertySpec<C>): void;",doc:`Check a property over many generated cases. On failure the case is shrunk
and an error is thrown carrying the replay seed and the minimal case.`,params:[],returns:"",examples:[],deprecated:null,source:"src/testing/fuzz.ts#L176",from:["fia/testing"],category:"Testing"},{name:"Child",kind:"type",signature:`type Child =
  | string
  | number
  | boolean
  | Signal<Renderable>
  | (() => void)
  | HTMLElement
  | Child[]
  | null
  | undefined;`,doc:`Valid child types for element content.
Can be text, numbers, booleans, reactive signals, elements, or render callbacks.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L202",from:["fia","fia/elements"],category:"Types"},{name:"ChildrenCallback",kind:"type",signature:"type ChildrenCallback<E> = (el: E, onMount: OnMountCallback) => void;",doc:`Callback for creating child elements within a parent.
Receives the parent element reference and an onMount helper.`,params:[],returns:"",examples:[`div((el, onMount) => {
  p({ textContent: "Child element" });
  onMount(() => console.log("Mounted!"));
});`],deprecated:null,source:"src/core/elements/elements.ts#L196",from:["fia","fia/elements"],category:"Types"},{name:"circle",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"cite",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"clipPath",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"code",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"col",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"colgroup",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"Context",kind:"interface",signature:`// exported as Context
interface ExecutionContext {
  appendChild(node: Node): Node;
}`,doc:`Interface for any object that can act as a parent context.
Usually an HTMLElement, but can be a proxy for reactive blocks.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/context/context.ts#L14",from:["fia","fia/elements","fia/control"],category:"Types"},{name:"ContextKey",kind:"interface",signature:`interface ContextKey<T> {
  readonly id: symbol;
  /** Shown in errors */
  readonly name: string;
  /** Whether \`useContext\` falls back to \`defaultValue\` when nothing provides the context */
  readonly hasDefault: boolean;
  readonly defaultValue: T | undefined;
}`,doc:"A value passed down the component tree without threading it through every\ncall: `provide` it around a subtree, read it anywhere inside with\n`useContext`. Create one with `createContext`.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L246",from:["fia","fia/signals"],category:"Types"},{name:"ContextualValidateProps",kind:"type",signature:`type ContextualValidateProps<P, Target, K = never> = {
  [Key in keyof P]: Key extends keyof Target
  ? Key extends "style"
    ? ValidateStyle<P[Key], Target[Key]>
    : Target[Key]
  : Key extends \`data-\${string}\`
  ? P[Key]
  : never;
} & AriaRoleRequirements<K, P>;`,doc:`Validates that all properties in P are present in Target or match allowable
patterns (data-*). Non-matching keys map to \`never\`, poisoning the
intersection so excess props are rejected.

Event handlers deliberately pass through the Target type untouched: the
generic constraint is then the single contextual source for handler
parameters, which keeps editor hovers clean — re-typing handlers here
would union a second, near-identical event type onto the parameter.

K (the tag) enables role checks: a literal \`role\` must come with the ARIA
attributes WAI-ARIA requires for it, unless the element supplies them
natively — see AriaRoleRequirements.

Style objects are validated one level deeper: \`const P\` inference means the
object is checked by assignability, not as a fresh literal, so without this
misspelled CSS properties (\`colr\`, \`widht\`) would slip through silently.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L76",from:["fia","fia/elements"],category:"Types"},{name:"createContext",kind:"function",signature:`function createContext<T>(name: string): ContextKey<T>;
function createContext<T>(name: string, defaultValue: T): ContextKey<T>;`,doc:`Create a context: a typed value that components read with \`useContext\`
from whatever \`provide\` call encloses them.

Without a default, reading a context nothing provides throws (E005), so a
missing provider is never a silent \`undefined\`. With a default, that value
is returned instead.

\`\`\`ts
type Theme = "light" | "dark";
const ThemeContext = createContext<Theme>("Theme", "light");
const UserContext = createContext<User>("User"); // must be provided

provide(UserContext, currentUser, () => {
  const user = useContext(UserContext);   // User
  const theme = useContext(ThemeContext); // "light": the default
});
\`\`\``,params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L274",from:["fia","fia/signals"],category:"Reactivity"},{name:"data",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"datalist",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"dd",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"debugContext",kind:"function",signature:"function debugContext(): void;",doc:`Debug the current execution context stack
Logs the current stack state to the console`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/context/context.ts#L60",from:["fia","fia/elements","fia/control"],category:"Execution context"},{name:"defs",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"del",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"desc",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"details",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"dfn",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"dialog",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"DistributiveOmit",kind:"type",signature:`type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;`,doc:`Helper to make Omit distributive over unions.
This ensures that keys unique to specific union members (like 'capture' on file input)
are preserved, and discriminated unions stay discriminated.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L48",from:["fia","fia/elements"],category:"Types"},{name:"div",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"dl",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"DOMPropertyKey",kind:"type",signature:`type DOMPropertyKey =
  | "value"
  | "checked"
  | "selected"
  | "muted"
  | "currentTime"
  | "volume"
  | "indeterminate"
  | "defaultValue"
  | "defaultChecked"
  | "textContent"
  | "innerText";`,doc:`Properties that should be set as DOM properties rather than attributes.
These properties have special behavior and must be set directly on the element.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L304",from:["fia","fia/elements"],category:"Types"},{name:"dt",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"Each",kind:"function",signature:"function Each<T>(items: readonly T[] | (() => readonly T[]), render: (item: T, index: number) => void, keyFn?: (item: T, index: number) => string | number): void;",doc:`High-performance keyed list rendering with efficient reconciliation.
Minimizes DOM operations by reusing existing nodes when possible.`,params:[{name:"items",doc:"Reactive list or static array"},{name:"render",doc:"Render function for each item"},{name:"keyFn",doc:`Optional function to extract unique key from item

**Automatic Key Assignment:**
The key function is **optional**. When not provided, Each automatically assigns stable keys:
- **Objects/Arrays**: Each reference gets a unique stable internal ID via WeakMap (no memory leaks)
- **Primitives**: Keyed by \`type:value\` (e.g., "number:42", "string:hello")
- **Custom**: Provide keyFn for explicit control (e.g., database IDs)

**When Automatic Keying Works:**
- ✅ Object arrays (each object gets unique ID)
- ✅ Unique primitive values ([1, 2, 3])
- ✅ Arrays of arrays (each array reference gets unique ID)

**When to Provide Custom keyFn:**
- ⚠️ Duplicate primitive values ([1, 2, 1] - both 1's share key "number:1")
- ⚠️ Same object reference multiple times ([obj, obj] - duplicate keys)
- 🎯 Explicit control needed (database IDs, debugging)

Performance:
- Add 1 item to 1000: O(1) - creates 1 node (~0.5ms)
- Remove 1 item from 1000: O(1) - removes 1 node (~0.3ms)
- Move 1 item in 1000: O(1) - moves 1 node (~0.2ms)
- Preserves component state, focus, scroll position`}],returns:"",examples:[`// ✅ Automatic keying - objects get unique stable IDs
Each(() => todos.items, (todo) => {
  li({ textContent: todo.text });
});`,`// ✅ Automatic keying - unique primitives work great
Each(() => [1, 2, 3], (num) => {
  div({ textContent: num });
});`,'// ⚠️ Duplicate primitives - provide keyFn to distinguish them\nconst tags = ["react", "vue", "react"];  // Duplicate "react"\nEach(() => tags, (tag) => {\n  span({ textContent: tag });\n}, (tag, index) => `${tag}-${index}`);  // Make keys unique',`// 🎯 Explicit key function (optional, useful for DB objects)
Each(() => todos.items, (todo) => {
  li({ textContent: todo.text });
}, (todo) => todo.id);`],deprecated:null,source:"src/core/control/control.ts#L397",from:["fia","fia/control"],category:"Control flow"},{name:"ElementFactory",kind:"interface",signature:`interface ElementFactory<K extends keyof HTMLElementTagNameMap> {
  /**
   * Create an empty element.
   * @example div()
   */
  (): E<K>;

  /**
   * Create element with props only.
   * @param props - Element attributes, styles, and event handlers
   * @example div({ style: { color: "red" } })
   * @example input({ type: "email", placeholder: "Enter email" })
   */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;

  /**
   * Create element with children callback only.
   * @param children - Function that creates child elements (runs in parent context)
   * @example div(() => { h2("Title"); p("Content"); })
   */
  (children: ChildrenCallback<E<K>>): E<K>;

  /**
   * Create element with props and children (most common pattern).
   * @param props - Element attributes, styles, and event handlers
   * @param children - Function that creates child elements
   * @example div({ class: "card" }, () => { h3("Title"); p("Body"); })
   */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;
}`,doc:`Factory function for creating HTML elements with auto-mounting to parent context.

Provides 8 flexible overloads covering all common element creation patterns.
Supports reactive content, type-safe props, and nested children.`,params:[],returns:"",examples:[`// 1. Empty element
div();`,'// 2. Text content (static or reactive)\nh1("Hello World");\nh1($(() => `Count: ${count.value}`));',`// 3. Props only (with full type safety and IntelliSense)
div({
  id: "main",
  class: "container",
  style: { color: "red", padding: "1rem" }
});`,`// 4. Children callback (automatic parent context)
div(() => {
  h2("Nested heading");
  p("Nested paragraph");
});`,`// 5. Props + children (most common pattern)
div({ class: "card" }, () => {
  h3("Card Title");
  p("Card content");
});

// 6. Content + props - Use textContent prop
button({
  textContent: "Click me",
  onclick: () => alert("Clicked!"),
  class: "btn-primary"
});`,`// 7. Content + children - Use textContent prop
section({ textContent: "Header" }, () => {
  p({ textContent: "Additional content" });
});`,`// 8. All three: content + props + children - Use textContent prop
article({ textContent: "Title", class: "post" }, () => {
  p({ textContent: "Post body" });
  span({ textContent: "Footer" });
});`],deprecated:null,source:"src/core/elements/ElementFactory.ts#L79",from:["fia","fia/elements"],category:"Types"},{name:"ElementProps",kind:"type",signature:`type ElementProps<K extends keyof HTMLElementTagNameMap> =
    & (K extends keyof ElementPropsMap ? ElementPropsMap[K] : GlobalAttributes)
    & EventHandlers<HTMLElementTagNameMap[K]>
    & DataAttributes
    & AriaAttributes;`,doc:"Union of all attributes and event handlers for a given element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/attributes/html-attributes.ts#L529",from:["fia","fia/elements"],category:"Types"},{name:"ellipse",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"em",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"embed",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"expectNoLeaks",kind:"function",signature:`function expectNoLeaks(fn: () => Promise<void>): Promise<void>;
function expectNoLeaks(fn: () => void): void;`,doc:"Run `fn` with leak tracking, then assert nothing leaked. `fn` must tear\ndown what it created (e.g. call `view.dispose()`). An async `fn` is\nawaited before the check: `await expectNoLeaks(async () => { ... })`.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/leaks.ts#L109",from:["fia/testing"],category:"Testing"},{name:"feBlend",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feColorMatrix",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feComponentTransfer",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feComposite",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feConvolveMatrix",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feDiffuseLighting",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feDisplacementMap",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feDistantLight",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feDropShadow",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feFlood",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feFuncA",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feFuncB",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feFuncG",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feFuncR",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feGaussianBlur",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feImage",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feMerge",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feMergeNode",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feMorphology",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feOffset",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"fePointLight",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feSpecularLighting",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feSpotLight",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feTile",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feTurbulence",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"fieldset",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"figcaption",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"figure",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"fire",kind:"function",signature:"function fire(target: Target, type: string, init: EventInit = {}): Event;",doc:"Dispatch an arbitrary bubbling event.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/fire.ts#L20",from:["fia/testing"],category:"Testing"},{name:"footer",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"foreignObject",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"form",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"fragment",kind:"function",signature:"function fragment(children: () => void): DocumentFragment;",doc:`Execute a callback with a DocumentFragment as the context.
All elements created inside the callback are batched into the fragment,
then appended to the current parent context in a single DOM operation.

This avoids layout thrashing when creating many sibling elements.`,params:[],returns:"",examples:[`ul(() => {
  fragment(() => {
    // These 100 items are batched into one DOM insertion
    items.forEach(item => li(item.name));
  });
});`],deprecated:null,source:"src/core/context/context.ts#L90",from:["fia","fia/elements","fia/control"],category:"Execution context"},{name:"g",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"h1",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"h2",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"h3",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"h4",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"h5",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"h6",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"head",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"header",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"hgroup",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"hr",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"html",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"i",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"iframe",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"image",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"img",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"ImgElementFactory",kind:"interface",signature:`interface ImgElementFactory {
  /** Create empty img */
  (): HTMLImageElement;


  /** Create img with src shorthand */
  (src: string): HTMLImageElement;

  /** Create img with src and alt shorthand */
  (src: string, alt: string): HTMLImageElement;

  /** Create img with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<"img">>(
    props: P & ContextualValidateProps<P, LooseElementProps<"img">, "img">,
  ): SmartElement<"img", P>;

  /** Create img with src, alt, and additional props */
  <const P extends Omit<LooseElementProps<"img">, "src" | "alt">>(
    src: string,
    alt: string,
    props: P &
      ContextualValidateProps<
        P,
        Omit<LooseElementProps<"img">, "src" | "alt">,
        "img"
      >,
  ): SmartElement<"img", P & { src: string; alt: string }>;
}`,doc:`Factory for img elements with src/alt shorthand.
Overloads: img(), img(props), img(src), img(src, alt), img(src, alt, props)`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/ImgElementFactory.ts#L15",from:["fia","fia/elements"],category:"Types"},{name:"input",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"ins",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"InteractiveElementFactory",kind:"interface",signature:`interface InteractiveElementFactory<
  K extends keyof HTMLElementTagNameMap,
> {
  /** Create an empty element */
  (): E<K>;


  /** Create element with children callback only */
  (children: ChildrenCallback<E<K>>): E<K>;


  /** Create element with text content */
  (text: TextContent): E<K>;

  /** Create element with text and click handler shorthand */
  (text: TextContent, onclick: (e: TypedEvent<E<K>, PointerEvent>) => void): E<K>;

  /** Create element with text content and children */
  (text: TextContent, children: ChildrenCallback<E<K>>): E<K>;

  /** Create element with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with props and children (generic) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create element with text content and props */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with text content, props and click handler shorthand */
  // … see source
}`,doc:`Factory for interactive elements with text + handler shorthand.
Adds: el(text), el(text, onclick), el(text, props), el(text, props, onclick)

After text, a function with 0 or 1 parameter is a click handler; a children
callback takes both parameters, \`(el, onMount)\`.

Elements: button, summary, option, optgroup`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/InteractiveElementFactory.ts#L35",from:["fia","fia/elements"],category:"Types"},{name:"isSignal",kind:"function",signature:"function isSignal(value: unknown): value is Signal<unknown>;",doc:"Checks if a value is a Signal.",params:[{name:"value",doc:"The value to check"}],returns:"True if the value is a Signal",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1498",from:["fia","fia/elements"],category:"Reactivity"},{name:"kbd",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"label",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"LeakedNode",kind:"interface",signature:`interface LeakedNode {
    kind: "effect" | "computed";
    /** Remaining subscription count */
    deps: number;
    /** Creation stack, harness/runtime frames removed */
    stack: string;
}`,doc:"An effect or computed still subscribed after its scope was disposed.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/leaks.ts#L25",from:["fia/testing"],category:"Testing"},{name:"LeakTracker",kind:"interface",signature:`interface LeakTracker {
    /** Nodes created since tracking started that are still subscribed. */
    leaked(): LeakedNode[];
    /** Total nodes recorded. */
    readonly created: number;
    /** Stop recording (idempotent). Already-recorded nodes are kept. */
    stop(): void;
    /** Stop, then throw a descriptive error if anything leaked. */
    expectNone(): void;
}`,doc:"Records the reactive nodes created while active; see `trackLeaks`.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/leaks.ts#L34",from:["fia/testing"],category:"Testing"},{name:"legend",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"li",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"line",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"linearGradient",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"link",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"main",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"map",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"mark",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"marker",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"Match",kind:"function",signature:`function Match<T extends object, D extends MatchDiscriminant<T>, Rs>(when: Signal<T> | (() => T), discriminant: D, cases: MatchCases<T, D, Rs>): Signal<Rs[keyof Rs]>;
function Match<T, Rs>(when: Signal<T> | (() => T), cases: MatchCases<T, null, Rs>): Signal<Rs[keyof Rs]>;`,doc:'Reactive pattern matching: renders the case that matches the current value\nand returns a signal of that case\'s result.\n\nType-checked like a `switch` over a union:\n- case names must be values of the matched type (a misspelled case is an error);\n- a finite union (`"a" | "b"`, `boolean`, `0 | 1`) must list every value unless\n  `_` handles the rest; an open type (`string`, `number`) always needs `_`;\n- the result type is the union of what the cases return.\n\nEach case receives a signal of the matched value, narrowed to that case\n(`_` receives the full type). A case re-renders only when the matched case\nchanges; read the signal inside a binding to follow changes within a case.\n\nFor numbers, besides exact values, case names can be comparisons\n(`"<18"`, `">=65"`) or ranges (`"18..64"` inclusive; `"[18..65)"` with\n`[`/`]` inclusive and `(`/`)` exclusive ends). Exact names are tried first,\nthen patterns in the order they are written.\n\nPass a field name to match a discriminated union by its tag; each case then\nreceives a signal of that union member. Replace the union value to change\nits tag rather than assigning the tag in place on a mutable store object:\na case\'s signal holds the object itself, so an in-place change is visible\nthrough it before the case is replaced.',params:[],returns:"",examples:[`// Every status must be handled: leaving one out is a compile error
Match(() => status.value, {
  idle: () => p("Ready"),
  loading: () => p("Loading..."),
  error: () => p("Something went wrong"),
});`,`// Open types need a default; the result type is inferred
const label = Match(age, {             // Signal<string>
  "<18": () => "Minor",
  "[18..65)": () => "Adult",
  _: () => "Senior",
});`,`// Discriminated union: each case sees its own member
type Load =
  | { status: "loading" }
  | { status: "ready"; items: string[] }
  | { status: "error"; message: string };

Match(load, "status", {
  loading: () => p("Loading..."),
  ready: (s) => p($(() => \`\${s.value.items.length} items\`)),
  error: (s) => p(s.value.message),
});`],deprecated:null,source:"src/core/control/control.ts#L743",from:["fia","fia/control"],category:"Control flow"},{name:"MaybeSignal",kind:"type",signature:"type MaybeSignal<T> = T | Signal<T>;",doc:"A value that can be either a static value `T` or a `Signal<T>`.\nUsed for reactive properties and content.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1475",from:["fia","fia/elements"],category:"Types"},{name:"menu",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"meta",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"metadata",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"meter",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"mount",kind:"function",signature:"function mount(component: () => HTMLElement, target: HTMLElement | string = document.body): () => void;",doc:`Mount a Fia application to a DOM element.

Clears the target element's contents, renders the component inside its own
root scope and appends it. Returns a function that unmounts: it disposes
every effect, computed, control-flow block and cleanup the app created,
and removes the app's element.`,params:[{name:"component",doc:"A function that returns the root element"},{name:"target",doc:"CSS selector string or HTMLElement to mount into"}],returns:"A function that unmounts the app",examples:[`import { mount, div, h1 } from "@fia/core";

const App = () => div(() => {
  h1("Hello, Fia!");
});

const unmount = mount(App, "#app");
// later
unmount();`],deprecated:null,source:"src/core/mount.ts#L30",from:["fia","fia/elements"],category:"Mounting"},{name:"mpath",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"Mut",kind:"function",signature:"function Mut<T>(value: T): Mutable<T>;",doc:"Opt in to mutability: `$(Mut(primitive))` creates a writable signal, and\n`$(Mut(object))` a store whose top-level keys are writable.",params:[],returns:"",examples:[`const count = $(Mut(0));
count.value++; // ✅

const fixed = $(0);
fixed.value++; // ❌ compile error; throws at runtime`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L948",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"Mutable",kind:"type",signature:"type Mutable<T> = { value: T;[MUTABLE]: true };",doc:"Wrapper for mutable primitive values",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L933",from:["fia","fia/signals","fia/elements","fia/control"],category:"Types"},{name:"nav",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"nextFrame",kind:"function",signature:"function nextFrame(): Promise<void>;",doc:"Resolve after the next animation frame (for `onMount` callbacks).",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/render.ts#L75",from:["fia/testing"],category:"Testing"},{name:"noscript",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"object",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"ol",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"onCleanup",kind:"function",signature:"function onCleanup(fn: () => void): void;",doc:"Run `fn` when the current scope is torn down: before an effect re-runs or\nwhen it's disposed, when a Show/Match branch is swapped out, when an Each\nitem leaves the list, or when a `root`/`mount` is disposed. Use it to\nrelease timers, subscriptions and listeners a component set up.\n\n```ts\n$e(() => {\n  const id = setInterval(tick, delay.value);\n  onCleanup(() => clearInterval(id));\n});\n```\n\nOutside any scope there is nothing to attach to and `fn` never runs.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L176",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"OnMountCallback",kind:"type",signature:"type OnMountCallback = (cb: () => void | (() => void)) => void;",doc:"Callback that executes after an element is mounted to the DOM.\nUse this to access layout properties like `offsetHeight`.",params:[],returns:"",examples:[`div((el, onMount) => {
  onMount(() => console.log(el.offsetHeight));
});`],deprecated:null,source:"src/core/elements/elements.ts#L182",from:["fia","fia/elements"],category:"Types"},{name:"optgroup",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"option",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"output",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"p",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"path",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"pattern",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"picture",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"polygon",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"polyline",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"Portal",kind:"function",signature:"function Portal(target: Element | string, render: () => void): void;",doc:"Render `render`'s content into another element, such as `document.body`\nfor a modal or a toast, while it stays part of the component that called\n`Portal`: it sees that component's context, and it's removed when that\ncomponent is (a Show branch swapped out, a list item removed, the app\nunmounted).",params:[],returns:"",examples:[`Show(() => state.open, () => {
  Portal(document.body, () => div({ class: "modal" }, () => p("Hello")));
});`],deprecated:null,source:"src/core/control/control.ts#L282",from:["fia","fia/control"],category:"Control flow"},{name:"pre",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"progress",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"PropertySpec",kind:"interface",signature:`interface PropertySpec<C> {
    /** Build a case from a seeded generator. */
    generate(rng: Rng): C;
    /** Throw (e.g. via \`expect\`) if the case violates the property. */
    check(c: C): void;
    /** Smaller variants of a failing case, tried greedily. */
    shrink?(c: C): Iterable<C>;
    /** Pretty-print a case for the failure message. */
    show?(c: C): string;
    /** Cases to run (scaled by FIA_FUZZ_SCALE, overridden by FIA_FUZZ_RUNS). */
    runs?: number;
    /** Base seed (overridden by FIA_FUZZ_SEED). */
    seed?: number;
    /** Run before every attempt, including shrink attempts. Default: \`resetDom\`. */
    reset?(): void;
    /** Max shrink attempts. */
    shrinkBudget?: number;
}`,doc:"How `checkProperty` builds, checks, shrinks and prints cases of type `C`.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/fuzz.ts#L126",from:["fia/testing"],category:"Testing"},{name:"provide",kind:"function",signature:"function provide<T, R>(context: ContextKey<T>, value: NoInfer<T>, fn: () => R): R;",doc:'Run `fn` with `context` set to `value` for everything created inside it,\nhowever deeply nested (components, control-flow branches, list items,\neffects). Returns what `fn` returns. An inner `provide` of the same\ncontext overrides it for its own subtree.\n\n```ts\nconst ThemeContext = createContext<"light" | "dark">("Theme", "light");\n\nprovide(ThemeContext, "dark", () => {\n  Toolbar(); // useContext(ThemeContext) is "dark" in here\n});\n```\n\nTo change the value over time, provide a signal or a store and read it\ninside bindings.',params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L297",from:["fia","fia/signals"],category:"Reactivity"},{name:"q",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"radialGradient",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"rect",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"render",kind:"function",signature:"function render(ui: () => unknown, options: { container?: HTMLElement } = {}): RenderResult;",doc:'Render `ui` into a fresh container attached to `document.body`, under its\nown scope. `dispose()` tears down every effect, binding and control-flow\nblock the UI created, and removes the container.\n\n```ts\nconst view = render(() => Counter());\nfire.click(view.get("button"));\nexpect(view.text()).toContain("1");\nview.dispose();\n```',params:[],returns:"",examples:[],deprecated:null,source:"src/testing/render.ts#L40",from:["fia/testing"],category:"Testing"},{name:"Renderable",kind:"type",signature:"type Renderable = string | number | boolean | null | undefined;",doc:`Types that can be rendered as text content in an element.
Includes primitives that will be converted to strings.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L110",from:["fia","fia/elements"],category:"Types"},{name:"RenderResult",kind:"interface",signature:`interface RenderResult {
    /** The \`<div data-testid="root">\` the UI was rendered into. */
    readonly container: HTMLElement;
    /** Dispose all owned effects/computeds and detach the container. */
    dispose(): void;
    /** \`container.textContent\` */
    text(): string;
    /** \`container.innerHTML\` */
    html(): string;
    /** First match or throw — keeps tests from silently asserting on \`null\`. */
    get<E extends Element = HTMLElement>(selector: string): E;
    /** First match or \`null\`. */
    query<E extends Element = HTMLElement>(selector: string): E | null;
    /** All matches. */
    all<E extends Element = HTMLElement>(selector: string): E[];
}`,doc:"What `render` returns: the container, queries over it, and `dispose()`.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/render.ts#L11",from:["fia/testing"],category:"Testing"},{name:"resetDom",kind:"function",signature:"function resetDom(): void;",doc:"Drain the execution-context stack and empty the document.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/runtime.ts#L13",from:["fia/testing"],category:"Testing"},{name:"resource",kind:"function",signature:`function resource<T>(fetcher: (signal: AbortSignal) => Promise<T> | T): Resource<T>;
function resource<S, T>(source: Signal<S> | (() => S), fetcher: (source: S, signal: AbortSignal) => Promise<T> | T): Resource<T>;`,doc:`Load async data into a signal of \`loading | ready | error\`.

- With a source, the fetcher runs again whenever the source changes. Only
  the latest request counts: the previous one is aborted through the
  \`AbortSignal\` passed to the fetcher, and its result is ignored if it
  still arrives.
- When the enclosing scope is disposed (a component removed, a root
  disposed), the request in flight is aborted and its result ignored.
- While a new request loads, \`previous\` holds the last data, for showing
  stale content during a refresh.

The fetcher's own reads aren't tracked: only the source is.

\`\`\`ts
const userId = $(Mut(1));
const user = resource(userId, (id, signal) =>
  fetch(\`/api/users/\${id}\`, { signal }).then((r) => r.json() as Promise<User>),
);

Match(user, "status", {
  loading: () => p("Loading…"),
  ready: (u) => p($(() => u.value.data.name)),
  error: (u) => p($(() => \`Failed: \${String(u.value.error)}\`)),
});

userId.value = 2; // aborts request 1, loads user 2
\`\`\``,params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/resource.ts#L54",from:["fia","fia/signals"],category:"Reactivity"},{name:"Resource",kind:"interface",signature:`interface Resource<T> extends Signal<ResourceState<T>> {
  /** Run the fetcher again with the current source; the request in flight is aborted. */
  refetch(): void;
}`,doc:'A signal of a request\'s state, plus `refetch()` to run the fetcher again.\nRead it like any signal; `Match(users, "status", { ... })` renders each state.',params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/resource.ts#L20",from:["fia","fia/signals"],category:"Types"},{name:"ResourceState",kind:"type",signature:`type ResourceState<T> =
  | { readonly status: "loading"; readonly previous: T | undefined }
  | { readonly status: "ready"; readonly data: T }
  | { readonly status: "error"; readonly error: unknown };`,doc:"The state of a `resource`: loading (with the last data, if any), ready\nwith its data, or failed with the error. Match it by `status`.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/resource.ts#L11",from:["fia","fia/signals"],category:"Types"},{name:"rng",kind:"function",signature:"function rng(seed: number): Rng;",doc:"mulberry32 — fast, decent distribution, 32-bit state.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/fuzz.ts#L40",from:["fia/testing"],category:"Testing"},{name:"Rng",kind:"interface",signature:`interface Rng {
    readonly seed: number;
    /** Float in [0, 1) */
    next(): number;
    /** Integer in [0, n) */
    int(n: number): number;
    /** Integer in [min, max] */
    range(min: number, max: number): number;
    bool(probability?: number): boolean;
    pick<T>(items: readonly T[]): T;
    /** Pick by relative weight: \`weighted([[3, "a"], [1, "b"]])\` */
    weighted<T>(choices: readonly (readonly [number, T])[]): T;
    /** Fisher–Yates copy */
    shuffle<T>(items: readonly T[]): T[];
    /** A random subset (order preserved) */
    subset<T>(items: readonly T[], probability?: number): T[];
}`,doc:"A seeded random generator, so a failing case can be replayed from its seed.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/fuzz.ts#L21",from:["fia/testing"],category:"Testing"},{name:"root",kind:"function",signature:"function root<T>(fn: (dispose: () => void) => T): T;",doc:"Create an independent scope. Everything created inside `fn` (effects,\ncomputeds, control flow, cleanups) is disposed by the `dispose` function\npassed to `fn`, and not by any enclosing scope. Reads inside `fn` are not\ntracked.\n\n```ts\nconst stop = root((dispose) => {\n  $e(() => console.log(count.value));\n  return dispose;\n});\nstop(); // the effect stops\n```",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L204",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"rp",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"rt",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"ruby",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"s",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"samp",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"script",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"search",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"section",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"select",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"Show",kind:"function",signature:`function Show<T, U extends T>(when: Signal<T> | (() => T), is: (value: T) => value is U, branches: ShowBranches<U>): void;
function Show<T>(when: Signal<T> | (() => T), branches: ShowBranches<Truthy<T>>): void;`,doc:'Reactive conditional rendering.\nSwaps branches only when the condition flips between shown and hidden;\nreads inside a branch update through their own bindings, not a re-render.\n\nThe `then` branch receives a signal of the value, narrowed: without its\nfalsy members (`null`, `undefined`, `false`, `0`, `""`), or to the type a\npredicate guards. Read it inside a binding to follow changes while the\nbranch stays shown. After the branch is removed it keeps its last value.',params:[],returns:"",examples:["// A nullable value: `u` is a Signal<User>, never null\nShow(() => state.user, (u) => p($(() => `Hello, ${u.value.name}`)));",`// A type predicate narrows to what it guards
const isAdmin = (u: User | null): u is Admin => u?.role === "admin";
Show(() => state.user, isAdmin, (admin) => p(admin.value.permissions.join(", ")));`,`Show(() => data.loading, {
  then: () => p("Loading..."),
  else: () => ul(() => items.forEach((i) => li(i))),
});`],deprecated:null,source:"src/core/control/control.ts#L149",from:["fia","fia/control"],category:"Control flow"},{name:"shrinkArray",kind:"function",signature:"function* shrinkArray<T>(items: readonly T[], shrinkItem?: (item: T) => Iterable<T>): Generator<T[]>;",doc:`Smaller variants of an array: big chunks removed first (so a 200-op case
collapses fast), then single elements, then per-element shrinks.`,params:[],returns:"",examples:[],deprecated:null,source:"src/testing/fuzz.ts#L91",from:["fia/testing"],category:"Testing"},{name:"shrinkInt",kind:"function",signature:"function* shrinkInt(n: number, toward = 0): Generator<number>;",doc:"Candidate smaller integers, closest-to-zero first.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/fuzz.ts#L111",from:["fia/testing"],category:"Testing"},{name:"signal",kind:"function",signature:`// exported as signal
function $<T>(compute: () => T): Signal<T>;
function $<const T extends string | number | boolean | null | undefined>(initial: Mutable<T>): WritableSignal<Widen<T>>;
function $<const T extends readonly unknown[]>(initial: Mutable<T>): ReactiveStore<T extends readonly (infer U)[] ? U[] : T, AllKeys<T extends readonly (infer U)[] ? U[] : T>>;
function $<const T extends Record<string, unknown>>(initial: Mutable<T>): ReactiveStore<T, AllKeys<T>>;
function $<const T extends object>(initial: T): ReactiveStore<T>;
function $<const T extends object, M extends AllKeys<T>>(initial: T, ...mutable: M[]): ReactiveStore<T, M>;
function $<const T extends string | number | boolean | null | undefined>(initial: T): Signal<Widen<T>>;
function $<const T extends readonly unknown[]>(initial: T): ReactiveStore<Readonly<T extends readonly (infer U)[] ? U[] : T>>;`,doc:'Create a signal, a computed value, or a reactive store. Everything is\nread-only unless you opt in.\n\n- `$(primitive)` → a read-only `Signal<T>`\n- `$(Mut(primitive))` → a `WritableSignal<T>`\n- `$(() => expr)` → a computed `Signal<T>`, cached and recomputed lazily\n- `$(object)` → a frozen `ReactiveStore`; each property is reactive\n- `$(object, "key", …)` → a store whose listed keys are writable\n- `$(Mut(object))` → a store whose top-level keys are all writable\n\n```ts\nconst count = $(Mut(0));\ncount.value++;\n\nconst double = $(() => count.value * 2);\n\nconst state = $({ name: "Ada", age: 36 }, "age");\nstate.age++;         // ✅ listed as writable\nstate.name = "Grace"; // ❌ compile error; throws at runtime\n```',params:[{name:"initial",doc:"The initial value, object, or computation function"}],returns:"A signal for primitives and functions, a store for objects",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1426",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"Signal",kind:"interface",signature:`interface Signal<T> {
  /** Call the signal as a function to read its value (tracks dependencies). */
  (): Readable<T>;
  /** Read the current value (tracks dependencies). */
  readonly value: Readable<T>;
  /** Read the current value without tracking dependencies. */
  peek(): Readable<T>;
}`,doc:`A read-only reactive signal.

Signals track their dependencies automatically and update when dependencies change.
Read the value by calling the signal or accessing \`.value\`.`,params:[],returns:"",examples:[`const count = $(Mut(0));
const double = $(() => count.value * 2); // Signal<number>

double.value; // 0
count.value = 5;
double.value; // 10`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L696",from:["fia","fia/signals","fia/elements","fia/control"],category:"Types"},{name:"slot",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"small",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"source",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"span",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"stop",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"strong",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"style",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"sub",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"summary",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"sup",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"svg",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/svg"],category:"SVG elements"},{name:"SVGAAttributes",kind:"interface",signature:`interface SVGAAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    target?: MaybeSignal<"_self" | "_parent" | "_top" | "_blank" | string>;
    download?: MaybeSignal<string>;
    rel?: MaybeSignal<string>;
    hreflang?: MaybeSignal<string>;
    type?: MaybeSignal<string>;
    ping?: MaybeSignal<string>;
    referrerpolicy?: MaybeSignal<"no-referrer" | "no-referrer-when-downgrade" | "same-origin" | "origin" | "strict-origin" | "origin-when-cross-origin" | "strict-origin-when-cross-origin" | "unsafe-url">;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L268",from:["fia/svg"],category:"Types"},{name:"svgAnimate",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGAnimateAttributes",kind:"interface",signature:`interface SVGAnimateAttributes extends SVGCoreAttributes, SVGAnimationTimingAttributes, SVGAnimationValueAttributes, SVGAnimationAdditionAttributes, SVGAnimationTargetAttributes, SVGAnimationTarget {
    attributeName?: MaybeSignal<string>;
    attributeType?: MaybeSignal<"CSS" | "XML" | "auto">;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L710",from:["fia/svg"],category:"Types"},{name:"svgAnimateMotion",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGAnimateMotionAttributes",kind:"interface",signature:`interface SVGAnimateMotionAttributes extends SVGCoreAttributes, SVGAnimationTimingAttributes, SVGAnimationValueAttributes, SVGAnimationAdditionAttributes, SVGAnimationTargetAttributes, SVGAnimationTarget {
    path?: MaybeSignal<string>;
    keyPoints?: MaybeSignal<string>;
    rotate?: MaybeSignal<"auto" | "auto-reverse" | number | string>;
    origin?: MaybeSignal<string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L715",from:["fia/svg"],category:"Types"},{name:"svgAnimateTransform",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGAnimateTransformAttributes",kind:"interface",signature:`interface SVGAnimateTransformAttributes extends SVGCoreAttributes, SVGAnimationTimingAttributes, SVGAnimationValueAttributes, SVGAnimationAdditionAttributes, SVGAnimationTargetAttributes, SVGAnimationTarget {
    attributeName?: MaybeSignal<string>;
    type?: MaybeSignal<"translate" | "scale" | "rotate" | "skewX" | "skewY">;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L722",from:["fia/svg"],category:"Types"},{name:"SVGAnimationEventHandlers",kind:"interface",signature:`interface SVGAnimationEventHandlers<E extends Element = SVGElement> {
    onbegin?: (event: TypedEvent<E, Event>) => void;
    onend?: (event: TypedEvent<E, Event>) => void;
    onrepeat?: (event: TypedEvent<E, Event>) => void;
}`,doc:"SMIL timing events on animate/animateMotion/animateTransform/set",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L218",from:["fia/svg"],category:"Types"},{name:"svgCircle",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGCircleAttributes",kind:"interface",signature:`interface SVGCircleAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    cx?: MaybeSignal<number | string>;
    cy?: MaybeSignal<number | string>;
    r?: MaybeSignal<number | string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L298",from:["fia/svg"],category:"Types"},{name:"svgClipPath",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGClipPathAttributes",kind:"interface",signature:`interface SVGClipPathAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes {
    clipPathUnits?: MaybeSignal<Units>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L466",from:["fia/svg"],category:"Types"},{name:"SVGConditionalProcessingAttributes",kind:"interface",signature:`interface SVGConditionalProcessingAttributes {
    requiredFeatures?: MaybeSignal<string>;
    requiredExtensions?: MaybeSignal<string>;
    systemLanguage?: MaybeSignal<string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L184",from:["fia/svg"],category:"Types"},{name:"SVGCoreAttributes",kind:"interface",signature:`interface SVGCoreAttributes {
    id?: MaybeSignal<string>;
    class?: MaybeSignal<string>;
    style?: MaybeSignal<string>;
    tabindex?: MaybeSignal<number>;
    lang?: MaybeSignal<string>;
    "xml:lang"?: MaybeSignal<string>;
    "xml:space"?: MaybeSignal<"default" | "preserve">;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L170",from:["fia/svg"],category:"Types"},{name:"svgDefs",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGDefsAttributes",kind:"interface",signature:"interface SVGDefsAttributes extends SVGCoreAttributes, SVGPresentationAttributes { }",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L372",from:["fia/svg"],category:"Types"},{name:"svgDesc",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGElementFactory",kind:"interface",signature:`interface SVGElementFactory<K extends keyof SVGElementPropsMap> {
    (props: SVGProps<K>, children: () => void): SVGElementOf<K>;
    (children: () => void): SVGElementOf<K>;
    (props: SVGProps<K>): SVGElementOf<K>;
    (): SVGElementOf<K>;
}`,doc:"An SVG container element factory (`svg`, `g`, `defs`, …): call it with\nprops, a children callback, both, or nothing. Creates the element in the\nSVG namespace and appends it to the current parent.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L849",from:["fia/svg"],category:"Types"},{name:"SVGElementOf",kind:"type",signature:`type SVGElementOf<K extends keyof SVGElementPropsMap> = K extends keyof SVGElementTagNameMap
    ? SVGElementTagNameMap[K]
    : SVGElement;`,doc:'The DOM element type for an SVG tag (SVGCircleElement for "circle", ...)',params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L835",from:["fia/svg"],category:"Types"},{name:"svgEllipse",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGEllipseAttributes",kind:"interface",signature:`interface SVGEllipseAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    cx?: MaybeSignal<number | string>;
    cy?: MaybeSignal<number | string>;
    rx?: MaybeSignal<number | string>;
    ry?: MaybeSignal<number | string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L305",from:["fia/svg"],category:"Types"},{name:"SVGEventHandlers",kind:"type",signature:"type SVGEventHandlers<E extends Element = SVGElement> = PreciseEventHandlers<E>;",doc:`UI event handlers for an SVG element: the same map as HTML elements
(SVGElementEventMap = element + global event maps), element-typed.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L215",from:["fia/svg"],category:"Types"},{name:"svgFeBlend",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGFeBlendAttributes",kind:"interface",signature:`interface SVGFeBlendAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    in2?: MaybeSignal<FilterIn>;
    mode?: MaybeSignal<"normal" | "multiply" | "screen" | "overlay" | "darken" | "lighten" | "color-dodge" | "color-burn" | "hard-light" | "soft-light" | "difference" | "exclusion" | "hue" | "saturation" | "color" | "luminosity">;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L517",from:["fia/svg"],category:"Types"},{name:"svgFeColorMatrix",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGFeColorMatrixAttributes",kind:"interface",signature:`interface SVGFeColorMatrixAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    type?: MaybeSignal<"matrix" | "saturate" | "hueRotate" | "luminanceToAlpha">;
    values?: MaybeSignal<string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L523",from:["fia/svg"],category:"Types"},{name:"SVGFeCompositeAttributes",kind:"interface",signature:`interface SVGFeCompositeAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    in2?: MaybeSignal<FilterIn>;
    operator?: MaybeSignal<"over" | "in" | "out" | "atop" | "xor" | "lighter" | "arithmetic">;
    k1?: MaybeSignal<number | string>;
    k2?: MaybeSignal<number | string>;
    k3?: MaybeSignal<number | string>;
    k4?: MaybeSignal<number | string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L543",from:["fia/svg"],category:"Types"},{name:"svgFeDropShadow",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGFeDropShadowAttributes",kind:"interface",signature:`interface SVGFeDropShadowAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    dx?: MaybeSignal<number | string>;
    dy?: MaybeSignal<number | string>;
    stdDeviation?: MaybeSignal<number | string>;
    "flood-color"?: MaybeSignal<SVGColor>;
    floodColor?: MaybeSignal<SVGColor>;
    "flood-opacity"?: MaybeSignal<number | string>;
    floodOpacity?: MaybeSignal<number | string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L581",from:["fia/svg"],category:"Types"},{name:"svgFeGaussianBlur",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGFeGaussianBlurAttributes",kind:"interface",signature:`interface SVGFeGaussianBlurAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    stdDeviation?: MaybeSignal<number | string>;
    edgeMode?: MaybeSignal<"duplicate" | "wrap" | "none">;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L599",from:["fia/svg"],category:"Types"},{name:"svgFeMerge",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"svgFeMergeNode",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"svgFeOffset",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGFeOffsetAttributes",kind:"interface",signature:`interface SVGFeOffsetAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    dx?: MaybeSignal<number | string>;
    dy?: MaybeSignal<number | string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L624",from:["fia/svg"],category:"Types"},{name:"svgFilter",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/svg"],category:"SVG elements"},{name:"SVGFilterAttributes",kind:"interface",signature:`interface SVGFilterAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    filterUnits?: MaybeSignal<Units>;
    primitiveUnits?: MaybeSignal<Units>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L508",from:["fia/svg"],category:"Types"},{name:"SVGFilterPrimitiveAttributes",kind:"interface",signature:`interface SVGFilterPrimitiveAttributes extends SVGCoreAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    result?: MaybeSignal<string>;
}`,doc:"Common filter primitive attributes",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L500",from:["fia/svg"],category:"Types"},{name:"svgForeignObject",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGForeignObjectAttributes",kind:"interface",signature:`interface SVGForeignObjectAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L408",from:["fia/svg"],category:"Types"},{name:"svgG",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGGAttributes",kind:"interface",signature:"interface SVGGAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget { }",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L370",from:["fia/svg"],category:"Types"},{name:"svgImage",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGImageAttributes",kind:"interface",signature:`interface SVGImageAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    crossorigin?: MaybeSignal<CrossOrigin>;
    decoding?: MaybeSignal<Decoding>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L394",from:["fia/svg"],category:"Types"},{name:"svgLine",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"svgLinearGradient",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGLinearGradientAttributes",kind:"interface",signature:`interface SVGLinearGradientAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    x1?: MaybeSignal<number | string>;
    y1?: MaybeSignal<number | string>;
    x2?: MaybeSignal<number | string>;
    y2?: MaybeSignal<number | string>;
    gradientUnits?: MaybeSignal<Units>;
    gradientTransform?: MaybeSignal<string>;
    spreadMethod?: MaybeSignal<SpreadMethod>;
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L416",from:["fia/svg"],category:"Types"},{name:"SVGLineAttributes",kind:"interface",signature:`interface SVGLineAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x1?: MaybeSignal<number | string>;
    y1?: MaybeSignal<number | string>;
    x2?: MaybeSignal<number | string>;
    y2?: MaybeSignal<number | string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L313",from:["fia/svg"],category:"Types"},{name:"svgMarker",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGMarkerAttributes",kind:"interface",signature:`interface SVGMarkerAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    refX?: MaybeSignal<number | string>;
    refY?: MaybeSignal<number | string>;
    markerUnits?: MaybeSignal<"strokeWidth" | "userSpaceOnUse">;
    markerWidth?: MaybeSignal<number | string>;
    markerHeight?: MaybeSignal<number | string>;
    orient?: MaybeSignal<"auto" | "auto-start-reverse" | number | string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L480",from:["fia/svg"],category:"Types"},{name:"svgMask",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/svg"],category:"SVG elements"},{name:"SVGMaskAttributes",kind:"interface",signature:`interface SVGMaskAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    maskUnits?: MaybeSignal<Units>;
    maskContentUnits?: MaybeSignal<Units>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L470",from:["fia/svg"],category:"Types"},{name:"svgMetadata",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"svgPath",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGPathAttributes",kind:"interface",signature:`interface SVGPathAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    d?: MaybeSignal<string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L331",from:["fia/svg"],category:"Types"},{name:"svgPattern",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGPatternAttributes",kind:"interface",signature:`interface SVGPatternAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    patternUnits?: MaybeSignal<Units>;
    patternContentUnits?: MaybeSignal<Units>;
    patternTransform?: MaybeSignal<string>;
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L451",from:["fia/svg"],category:"Types"},{name:"svgPolygon",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGPolygonAttributes",kind:"interface",signature:`interface SVGPolygonAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    points?: MaybeSignal<string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L326",from:["fia/svg"],category:"Types"},{name:"svgPolyline",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGPolylineAttributes",kind:"interface",signature:`interface SVGPolylineAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    points?: MaybeSignal<string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L321",from:["fia/svg"],category:"Types"},{name:"SVGPresentationAttributes",kind:"interface",signature:`interface SVGPresentationAttributes {
    // Fill & Stroke
    fill?: MaybeSignal<SVGPaint>;
    "fill-opacity"?: MaybeSignal<number | string>;
    fillOpacity?: MaybeSignal<number | string>;
    "fill-rule"?: MaybeSignal<FillRule>;
    fillRule?: MaybeSignal<FillRule>;
    stroke?: MaybeSignal<SVGPaint>;
    "stroke-opacity"?: MaybeSignal<number | string>;
    strokeOpacity?: MaybeSignal<number | string>;
    "stroke-width"?: MaybeSignal<number | string>;
    strokeWidth?: MaybeSignal<number | string>;
    "stroke-linecap"?: MaybeSignal<StrokeLinecap>;
    strokeLinecap?: MaybeSignal<StrokeLinecap>;
    "stroke-linejoin"?: MaybeSignal<StrokeLinejoin>;
    strokeLinejoin?: MaybeSignal<StrokeLinejoin>;
    "stroke-dasharray"?: MaybeSignal<string>;
    strokeDasharray?: MaybeSignal<string>;
    "stroke-dashoffset"?: MaybeSignal<number | string>;
    strokeDashoffset?: MaybeSignal<number | string>;
    "stroke-miterlimit"?: MaybeSignal<number | string>;
    strokeMiterlimit?: MaybeSignal<number | string>;

    // Opacity & Visibility
    opacity?: MaybeSignal<number | string>;
    visibility?: MaybeSignal<Visibility>;
    display?: MaybeSignal<Display>;

    // Clipping & Masking
    "clip-path"?: MaybeSignal<string>;
    clipPath?: MaybeSignal<string>;
    "clip-rule"?: MaybeSignal<ClipRule>;
    clipRule?: MaybeSignal<ClipRule>;
    mask?: MaybeSignal<string>;

    // Filters & Effects
    filter?: MaybeSignal<string>;

  // … see source
}`,doc:"Common presentation attributes for SVG elements",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L67",from:["fia/svg"],category:"Types"},{name:"SVGProps",kind:"type",signature:`type SVGProps<K extends keyof SVGElementPropsMap> = SVGElementPropsMap[K] &
    (SVGElementPropsMap[K] extends SVGEventTarget ? SVGEventHandlers<SVGElementOf<K>> : unknown) &
    (SVGElementPropsMap[K] extends SVGAnimationTarget ? SVGAnimationEventHandlers<SVGElementOf<K>> : unknown);`,doc:"Props for an SVG tag: its attributes plus element-typed event handlers",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L840",from:["fia/svg"],category:"Types"},{name:"svgRadialGradient",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGRadialGradientAttributes",kind:"interface",signature:`interface SVGRadialGradientAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    cx?: MaybeSignal<number | string>;
    cy?: MaybeSignal<number | string>;
    r?: MaybeSignal<number | string>;
    fx?: MaybeSignal<number | string>;
    fy?: MaybeSignal<number | string>;
    fr?: MaybeSignal<number | string>;
    gradientUnits?: MaybeSignal<Units>;
    gradientTransform?: MaybeSignal<string>;
    spreadMethod?: MaybeSignal<SpreadMethod>;
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L428",from:["fia/svg"],category:"Types"},{name:"svgRect",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGRectAttributes",kind:"interface",signature:`interface SVGRectAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    rx?: MaybeSignal<number | string>;
    ry?: MaybeSignal<number | string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L288",from:["fia/svg"],category:"Types"},{name:"svgSet",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"SVGSetAttributes",kind:"interface",signature:`interface SVGSetAttributes extends SVGCoreAttributes, SVGAnimationTimingAttributes, SVGAnimationTargetAttributes, SVGAnimationTarget {
    attributeName?: MaybeSignal<string>;
    to?: MaybeSignal<string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L732",from:["fia/svg"],category:"Types"},{name:"svgStop",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGStopAttributes",kind:"interface",signature:`interface SVGStopAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    offset?: MaybeSignal<number | string>;
    "stop-color"?: MaybeSignal<SVGColor>;
    stopColor?: MaybeSignal<SVGColor>;
    "stop-opacity"?: MaybeSignal<number | string>;
    stopOpacity?: MaybeSignal<number | string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L442",from:["fia/svg"],category:"Types"},{name:"SVGSvgAttributes",kind:"interface",signature:`interface SVGSvgAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGEventTarget {
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    xmlns?: string;
    "xmlns:xlink"?: string;
    version?: string;
    baseProfile?: MaybeSignal<string>;
    contentScriptType?: MaybeSignal<string>;
    contentStyleType?: MaybeSignal<string>;
    zoomAndPan?: MaybeSignal<"disable" | "magnify">;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L251",from:["fia/svg"],category:"Types"},{name:"svgSwitch",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"svgSymbol",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGSymbolAttributes",kind:"interface",signature:`interface SVGSymbolAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    refX?: MaybeSignal<number | string>;
    refY?: MaybeSignal<number | string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L374",from:["fia/svg"],category:"Types"},{name:"svgText",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGTextAttributes",kind:"interface",signature:`interface SVGTextAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    dx?: MaybeSignal<number | string>;
    dy?: MaybeSignal<number | string>;
    rotate?: MaybeSignal<string>;
    lengthAdjust?: MaybeSignal<LengthAdjust>;
    textLength?: MaybeSignal<number | string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L337",from:["fia/svg"],category:"Types"},{name:"SVGTextElementFactory",kind:"interface",signature:`interface SVGTextElementFactory<K extends keyof SVGElementPropsMap> {
    (props: SVGProps<K>, text: string | number | Signal<unknown>): SVGElementOf<K>;
    (props: SVGProps<K>, children: () => void): SVGElementOf<K>;
    (props: SVGProps<K>): SVGElementOf<K>;
    (text: string | number | Signal<unknown>): SVGElementOf<K>;
    (): SVGElementOf<K>;
}`,doc:"An SVG element factory for elements that hold text (`text`, `tspan`,\n`title`, …): pass the text (or a signal of it) with or without props.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L865",from:["fia/svg"],category:"Types"},{name:"svgTextPath",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGTextPathAttributes",kind:"interface",signature:`interface SVGTextPathAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    startOffset?: MaybeSignal<number | string>;
    method?: MaybeSignal<"align" | "stretch">;
    spacing?: MaybeSignal<"auto" | "exact">;
    side?: MaybeSignal<"left" | "right">;
    lengthAdjust?: MaybeSignal<LengthAdjust>;
    textLength?: MaybeSignal<number | string>;
    path?: MaybeSignal<string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L357",from:["fia/svg"],category:"Types"},{name:"svgTitle",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/svg"],category:"SVG elements"},{name:"svgTspan",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGTspanAttributes",kind:"interface",signature:`interface SVGTspanAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    dx?: MaybeSignal<number | string>;
    dy?: MaybeSignal<number | string>;
    rotate?: MaybeSignal<string>;
    lengthAdjust?: MaybeSignal<LengthAdjust>;
    textLength?: MaybeSignal<number | string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L347",from:["fia/svg"],category:"Types"},{name:"svgUse",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGUseAttributes",kind:"interface",signature:`interface SVGUseAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L385",from:["fia/svg"],category:"Types"},{name:"SVGViewAttributes",kind:"interface",signature:`interface SVGViewAttributes extends SVGCoreAttributes {
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    zoomAndPan?: MaybeSignal<"disable" | "magnify">;
}`,doc:"",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L281",from:["fia/svg"],category:"Types"},{name:"SVGVoidElementFactory",kind:"interface",signature:`interface SVGVoidElementFactory<K extends keyof SVGElementPropsMap> {
    (props?: SVGProps<K>): SVGElementOf<K>;
}`,doc:"An SVG element factory that takes props only (`circle`, `rect`, `path`, …).",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L857",from:["fia/svg"],category:"Types"},{name:"symbol",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"table",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"tbody",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"td",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"template",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"text",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"textarea",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"TextContent",kind:"type",signature:"type TextContent = string | number | Signal<string | number>;",doc:`Text content that can be passed as a shorthand first argument.
Supports static strings, numbers, or reactive signals.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L116",from:["fia","fia/elements"],category:"Types"},{name:"TextElementFactory",kind:"interface",signature:`interface TextElementFactory<K extends keyof HTMLElementTagNameMap> {
  /** Create an empty element */
  (): E<K>;


  /** Create element with children callback only */
  (children: ChildrenCallback<E<K>>): E<K>;


  /** Create element with text content */
  (text: TextContent): E<K>;

  /** Create element with text content and children */
  (text: TextContent, children: ChildrenCallback<E<K>>): E<K>;

  /** Create element with props only (generic, for SmartElement inference) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with props and children (generic) */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;

  /** Create element with text content and props */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;

  /** Create element with text content, props, and children */
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    children: ChildrenCallback<SmartElement<K, P>>,
  ): SmartElement<K, P>;
}`,doc:`Factory for elements that commonly hold text content.
Adds text shorthand overloads: el(text), el(text, props), el(text, children), el(text, props, children)

Elements: h1-h6, p, div, span, article, section, aside, header, footer,
          main, blockquote, figcaption, label, legend, caption, strong,
          em, small, mark, code, pre, samp, kbd, var_, i, b, u, s, del,
          ins, sub, sup, li, td, th, output`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/TextElementFactory.ts#L32",from:["fia","fia/elements"],category:"Types"},{name:"textPath",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"tfoot",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"th",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"thead",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"time",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"title",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"tr",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"track",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"trackLeaks",kind:"function",signature:"function trackLeaks(options: { stacks?: boolean } = {}): LeakTracker;",doc:`Start recording reactive nodes. Trackers nest: an inner tracker forwards to
the outer one, so both see the nodes created while it's active.`,params:[],returns:"",examples:[],deprecated:null,source:"src/testing/leaks.ts#L62",from:["fia/testing"],category:"Testing"},{name:"tspan",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"TypedEvent",kind:"type",signature:"type TypedEvent<E, Ev extends Event = Event> = Ev & {\n    readonly currentTarget: E;\n    /**\n     * On childless elements (input, textarea, img) `target` is the element\n     * itself — `e.target.value` is sound. Everywhere else the target may be\n     * any descendant, so it is `Element`; narrow with `instanceof`.\n     */\n    readonly target: E extends NarrowableTarget ? EventTarget & E : Element;\n};",doc:"The event an element's `on*` handler receives: the DOM event `Ev` with\n`currentTarget` typed as the element `E` itself, so handlers read\n`e.currentTarget.value` without a cast.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/attributes/html-attributes.ts#L344",from:["fia","fia/elements"],category:"Types"},{name:"u",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"ul",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"untrack",kind:"function",signature:"function untrack<T>(fn: () => T): T;",doc:"Run `fn` without tracking any reactive reads: inside an effect or computed,\nsignals read in `fn` don't become dependencies.\n\n```ts\n$e(() => {\n  // Re-runs when `query` changes, not when `settings` does\n  search(query.value, untrack(() => settings.value));\n});\n```",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L364",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"use",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"useContext",kind:"function",signature:"function useContext<T>(context: ContextKey<T>): T;",doc:`Read the nearest value \`provide\`d for \`context\`, or its default. Throws
E005 when nothing provides it and it has no default.

Call it while rendering (in a component's body or a children callback),
not later in an event handler, timer or computed: those run outside the
component tree. Read it once and keep the value.

\`\`\`ts
function Avatar() {
  const user = useContext(UserContext); // User, never undefined
  return img({ src: user.avatarUrl, alt: user.name });
}
\`\`\``,params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L338",from:["fia","fia/signals"],category:"Reactivity"},{name:"var_",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"video",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"view",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"VoidElementFactory",kind:"interface",signature:`interface VoidElementFactory<K extends keyof HTMLElementTagNameMap> {
  /**
   * Create an empty void element.
   * @example br()
   */
  (): E<K>;

  /**
   * Create a void element with props.
   * @param props - Element attributes and event handlers
   * @example input({ type: "email", placeholder: "you@example.com" })
   */
  <const P extends LooseElementProps<K>>(
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
  ): SmartElement<K, P>;
}`,doc:'Factory function for void elements (no children).\n\nUses the same smart-props typing as `ElementFactory`: literal props are\ncaptured (`const P`), excess keys are rejected, event handlers are\ncontextually typed with the concrete element, and the returned element\nreflects the narrowed props.\n\nThe `P extends LooseElementProps<K>` constraint (unlike the rich factories)\nis what enforces discriminated-union checking for elements like `input` —\ne.g. `input({ type: "checkbox", checked: true })` narrows to the checkbox\nvariant, while `input({ type: "email", value: 123 })` is rejected.',params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/VoidElementFactory.ts#L24",from:["fia","fia/elements"],category:"Types"},{name:"wbr",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"WritableSignal",kind:"interface",signature:`interface WritableSignal<T> extends Signal<T> {
  /** Call with a value to update the signal. */
  (newValue: Widen<T>): void;
  /** Get: returns readable type (mutable arrays, literal primitives). Set: accepts widened type. */
  get value(): Readable<T>;
  set value(v: Widen<T>);
}`,doc:"A writable reactive signal for primitives.\n\nCreate with `$(Mut(initialValue))`, where the initial value is a primitive\n(string, number, boolean, null or undefined); `$(value)` alone is read-only.\nWrite by setting `.value` or by calling the signal with a new value.",params:[],returns:"",examples:[`const name = $(Mut("Ada"));
name.value = "Grace"; // update via .value
name("Hedy");         // or call with the new value
name.value;           // "Hedy"`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L722",from:["fia","fia/signals","fia/elements","fia/control"],category:"Types"}],demos:{counter:`import { $, Mut, button, div, p } from "fia";

export default function Counter() {
  const count = $(Mut(0));
  const doubled = $(() => count.value * 2);

  return div({ class: "row" }, () => {
    button("−", () => count.value--);
    p($(() => \`\${count.value} × 2 = \${doubled.value}\`));
    button("+", () => count.value++);
  });
}
`,"tutorial-1":`import { div, h1, li, p, ul } from "fia";

export default function App() {
  return div({ class: "tasks" }, () => {
    h1("My tasks");
    p("Nothing is reactive yet: these are plain elements.");

    ul(() => {
      for (const title of ["Read the tutorial", "Build something small"]) {
        li(title);
      }
    });
  });
}
`,"tutorial-2":`import { $, Mut, div, h1, input, p } from "fia";

export default function App() {
  const draft = $(Mut(""));
  const length = $(() => draft.value.trim().length);

  return div({ class: "tasks" }, () => {
    h1("My tasks");

    input({
      type: "text",
      placeholder: "What needs doing?",
      maxLength: 80,
      value: draft,
      oninput: (e) => (draft.value = e.currentTarget.value),
    });

    p($(() => (length.value === 0 ? "Type a task above." : \`Next up: \${draft.value.trim()}\`)));
    p({ class: "hint", textContent: $(() => \`\${length.value} / 80 characters\`) });
  });
}
`,"tutorial-3":`import { $, batch, button, div, form, h1, input, p } from "fia";

interface Task {
  id: number;
  title: string;
  done: boolean;
}

export default function App() {
  // Only these three keys can be assigned; anything else is read-only
  const state = $({ draft: "", nextId: 1, tasks: [] as Task[] }, "draft", "nextId", "tasks");

  const add = () => {
    const title = state.draft.trim();
    if (!title) return;
    batch(() => {
      state.tasks = [...state.tasks, { id: state.nextId, title, done: false }];
      state.nextId++;
      state.draft = "";
    });
  };

  return div({ class: "tasks" }, () => {
    h1("My tasks");

    form(
      {
        onsubmit: (e) => {
          e.preventDefault();
          add();
        },
      },
      () => {
        input({
          type: "text",
          placeholder: "What needs doing?",
          value: $(() => state.draft),
          oninput: (e) => (state.draft = e.currentTarget.value),
        });
        button({ type: "submit", textContent: "Add", disabled: $(() => !state.draft.trim()) });
      },
    );

    p($(() => \`\${state.tasks.length} \${state.tasks.length === 1 ? "task" : "tasks"}\`));
  });
}
`,"tutorial-4":`import { $, Each, Match, Mut, Show, batch, button, div, form, h1, input, li, p, span, ul } from "fia";

interface Task {
  id: number;
  title: string;
  done: boolean;
}
type Filter = "all" | "active" | "done";

export default function App() {
  const state = $(
    {
      draft: "",
      nextId: 3,
      tasks: [
        { id: 1, title: "Read the tutorial", done: true },
        { id: 2, title: "Build something small", done: false },
      ] as Task[],
    },
    "draft",
    "nextId",
    "tasks",
  );
  const filter = $(Mut<Filter>("all"));

  const visible = $(() =>
    state.tasks.filter((t) => filter.value === "all" || t.done === (filter.value === "done")),
  );

  const add = () => {
    const title = state.draft.trim();
    if (!title) return;
    batch(() => {
      state.tasks = [...state.tasks, { id: state.nextId, title, done: false }];
      state.nextId++;
      state.draft = "";
    });
  };
  const toggle = (id: number) => {
    state.tasks = state.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
  };
  const remove = (id: number) => {
    state.tasks = state.tasks.filter((t) => t.id !== id);
  };

  return div({ class: "tasks" }, () => {
    h1("My tasks");

    form({ onsubmit: (e) => (e.preventDefault(), add()) }, () => {
      input({
        type: "text",
        placeholder: "What needs doing?",
        value: $(() => state.draft),
        oninput: (e) => (state.draft = e.currentTarget.value),
      });
      button({ type: "submit", textContent: "Add" });
    });

    div({ class: "filters" }, () => {
      for (const f of ["all", "active", "done"] as const) {
        button({
          textContent: f,
          class: $(() => (filter.value === f ? "active" : "")),
          onclick: () => (filter.value = f),
        });
      }
    });

    ul(() => {
      Each(visible, (task) => {
        li({ class: task.done ? "done" : "" }, () => {
          input({ type: "checkbox", checked: task.done, onchange: () => toggle(task.id) });
          span(task.title);
          button({ textContent: "×", ariaLabel: \`Delete \${task.title}\`, onclick: () => remove(task.id) });
        });
      });
    });

    Show(() => visible.value.length === 0, () => {
      p(
        Match(filter, {
          all: () => "No tasks yet.",
          active: () => "Nothing left to do.",
          done: () => "Nothing finished yet.",
        }),
      );
    });
  });
}
`,"tutorial-5":`import { $, Each, Match, Mut, Show, batch, button, div, form, h1, input, li, p, section, span, ul } from "fia";
import type { Signal, WritableSignal } from "fia";

interface Task {
  id: number;
  title: string;
  done: boolean;
}
type Filter = "all" | "active" | "done";

// A layout component: the caller's callback renders inside it
function Card(title: string, children: () => void) {
  return section({ class: "card" }, () => {
    h1(title);
    children();
  });
}

// Owns its draft text; tells the parent about new titles
function TaskInput(props: { onAdd: (title: string) => void }) {
  const draft = $(Mut(""));
  return form(
    {
      onsubmit: (e) => {
        e.preventDefault();
        const title = draft.value.trim();
        if (title) props.onAdd(title);
        draft.value = "";
      },
    },
    () => {
      input({
        type: "text",
        placeholder: "What needs doing?",
        value: draft,
        oninput: (e) => (draft.value = e.currentTarget.value),
      });
      button({ type: "submit", textContent: "Add" });
    },
  );
}

function FilterBar(props: { filter: WritableSignal<Filter> }) {
  return div({ class: "filters" }, () => {
    for (const f of ["all", "active", "done"] as const) {
      button({
        textContent: f,
        class: $(() => (props.filter.value === f ? "active" : "")),
        onclick: () => (props.filter.value = f),
      });
    }
  });
}

function TaskItem(props: { task: Task; onToggle: () => void; onRemove: () => void }) {
  const { task } = props;
  return li({ class: task.done ? "done" : "" }, () => {
    input({ type: "checkbox", checked: task.done, onchange: props.onToggle });
    span(task.title);
    button({ textContent: "×", ariaLabel: \`Delete \${task.title}\`, onclick: props.onRemove });
  });
}

function EmptyState(props: { filter: Signal<Filter> }) {
  return p(
    Match(props.filter, {
      all: () => "No tasks yet.",
      active: () => "Nothing left to do.",
      done: () => "Nothing finished yet.",
    }),
  );
}

export default function App() {
  const state = $({ nextId: 1, tasks: [] as Task[] }, "nextId", "tasks");
  const filter = $(Mut<Filter>("all"));
  const visible = $(() =>
    state.tasks.filter((t) => filter.value === "all" || t.done === (filter.value === "done")),
  );

  const add = (title: string) =>
    batch(() => {
      state.tasks = [...state.tasks, { id: state.nextId, title, done: false }];
      state.nextId++;
    });
  const toggle = (id: number) =>
    (state.tasks = state.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  const remove = (id: number) => (state.tasks = state.tasks.filter((t) => t.id !== id));

  return Card("My tasks", () => {
    TaskInput({ onAdd: add });
    FilterBar({ filter });
    ul(() => {
      Each(visible, (task) => {
        TaskItem({ task, onToggle: () => toggle(task.id), onRemove: () => remove(task.id) });
      });
    });
    Show(() => visible.value.length === 0, () => {
      EmptyState({ filter });
    });
  });
}
`,"tutorial-6":`import { $, $e, Each, Match, Mut, Show, batch, button, div, form, h1, input, li, onCleanup, p, section, span, ul } from "fia";
import type { Signal, WritableSignal } from "fia";

interface Task {
  id: number;
  title: string;
  done: boolean;
}
type Filter = "all" | "active" | "done";

const STORAGE_KEY = "fia-tutorial-tasks";

function load(): Task[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? (saved as Task[]) : [];
  } catch {
    return [];
  }
}

function Card(title: string, children: () => void) {
  return section({ class: "card" }, () => {
    h1(title);
    children();
  });
}

function TaskInput(props: { onAdd: (title: string) => void }) {
  const draft = $(Mut(""));
  return form(
    {
      onsubmit: (e) => {
        e.preventDefault();
        const title = draft.value.trim();
        if (title) props.onAdd(title);
        draft.value = "";
      },
    },
    () => {
      input({
        type: "text",
        placeholder: "What needs doing?",
        value: draft,
        oninput: (e) => (draft.value = e.currentTarget.value),
      });
      button({ type: "submit", textContent: "Add" });
    },
  );
}

function FilterBar(props: { filter: WritableSignal<Filter> }) {
  return div({ class: "filters" }, () => {
    for (const f of ["all", "active", "done"] as const) {
      button({
        textContent: f,
        class: $(() => (props.filter.value === f ? "active" : "")),
        onclick: () => (props.filter.value = f),
      });
    }
  });
}

function TaskItem(props: { task: Task; onToggle: () => void; onRemove: () => void }) {
  const { task } = props;
  return li({ class: task.done ? "done" : "" }, () => {
    input({ type: "checkbox", checked: task.done, onchange: props.onToggle });
    span(task.title);
    button({ textContent: "×", ariaLabel: \`Delete \${task.title}\`, onclick: props.onRemove });
  });
}

function EmptyState(props: { filter: Signal<Filter> }) {
  return p(
    Match(props.filter, {
      all: () => "No tasks yet.",
      active: () => "Nothing left to do.",
      done: () => "Nothing finished yet.",
    }),
  );
}

export default function App() {
  const initial = load();
  const state = $(
    { nextId: Math.max(0, ...initial.map((t) => t.id)) + 1, tasks: initial },
    "nextId",
    "tasks",
  );
  const filter = $(Mut<Filter>("all"));
  const saved = $(Mut(false));

  const visible = $(() =>
    state.tasks.filter((t) => filter.value === "all" || t.done === (filter.value === "done")),
  );
  const remaining = $(() => state.tasks.filter((t) => !t.done).length);

  // Save whenever the tasks change, and flash "Saved" for a moment
  $e(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
    saved.value = true;
    const timer = setTimeout(() => (saved.value = false), 1200);
    onCleanup(() => clearTimeout(timer));
  });

  const add = (title: string) =>
    batch(() => {
      state.tasks = [...state.tasks, { id: state.nextId, title, done: false }];
      state.nextId++;
    });
  const toggle = (id: number) =>
    (state.tasks = state.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  const remove = (id: number) => (state.tasks = state.tasks.filter((t) => t.id !== id));
  const clearDone = () => (state.tasks = state.tasks.filter((t) => !t.done));

  return Card("My tasks", () => {
    TaskInput({ onAdd: add });
    FilterBar({ filter });
    ul(() => {
      Each(visible, (task) => {
        TaskItem({ task, onToggle: () => toggle(task.id), onRemove: () => remove(task.id) });
      });
    });
    Show(() => visible.value.length === 0, () => {
      EmptyState({ filter });
    });
    div({ class: "row hint" }, () => {
      span($(() => \`\${remaining.value} left\`));
      span({ textContent: "Saved", style: { visibility: $(() => (saved.value ? "visible" : "hidden")) } });
      button({ textContent: "Clear done", onclick: clearDone });
    });
  });
}
`}},{repo:be,version:Ee}=re,De=ea(Ne,{api:Xn(re.api,be)}),je=new Map(De.map((e)=>[e.slug,e])),ta=De.flatMap((e)=>{let t=Zn(e.slug,e.title,e.blocks);return e.slug==="api"?t.map((n)=>n.kind==="section"?{...n,kind:"api"}:n):t});function na(e){if(!e||e==="docs")return"#/introduction";for(let n of De)if(n.headings.some((a)=>a.id===e))return`#/${n.slug}#${e}`;let t=e.replace(/^(control-flow|match)-/,"");for(let n of De)if(n.headings.some((a)=>a.id===t))return`#/${n.slug}#${t}`;return null}function aa(e){let t=_n[e],n=re.demos[e];return g({class:"demo"},()=>{if(g({class:"demo-head"},()=>{y({class:"demo-dot"}),y("Live result")}),g({class:"demo-preview"},()=>{if(t)t();else v(`Unknown demo "${e}".`)}),n)ge(n,"ts",`demos/${e}.ts`)})}var Rr={note:"Note",tip:"Tip",important:"Important",warning:"Warning",caution:"Caution"};function Tt(e,t){return e.map((n)=>{switch(n.type){case"text":return document.createTextNode(n.text);case"code":{let a=document.createElement("code");return a.textContent=n.text,a}case"strong":case"em":{let a=document.createElement(n.type);return a.append(...Tt(n.children,t)),a}case"link":{let a=document.createElement("a"),r=Un(n.href,t);if(r.kind==="external")a.href=r.href,a.target="_blank",a.rel="noopener noreferrer",a.className="external";else a.href=r.route;return a.append(...Tt(n.children,t)),a}}})}function Ce(e,t,n){e.append(...Tt(Te(t),n))}function Kr(e,t,n,a){let r=(o)=>{if(Ce(o,t,a),e>1)M({class:"anchor",href:`#/${a}#${n}`,ariaLabel:"Link to this section",textContent:"#"})};if(e===1)A({id:n,class:"page-title"},r);else if(e===2)we({id:n},r);else if(e===3)ke({id:n},r);else qt({id:n},r)}function ye(e,t,n=!1){for(let a of e)switch(a.type){case"heading":Kr(a.level,a.text,a.id,t);break;case"paragraph":if(n)g({class:"tight"},(r)=>Ce(r,a.text,t));else v((r)=>Ce(r,a.text,t));break;case"code":ge(a.code,a.lang,/title="([^"]+)"/.exec(a.meta)?.[1]);break;case"list":{let r=()=>{for(let o of a.items)N(()=>ye(o,t,o.length===1||o.every((s)=>s.type!=="paragraph"||s===o[0])))};if(a.ordered)nn({start:a.start},r);else D(r);break}case"quote":if(a.callout){let r=a.callout;g({class:`callout callout-${r}`,role:"note"},()=>{v({class:"callout-title",textContent:Rr[r]}),ye(a.blocks,t)})}else Jt(()=>ye(a.blocks,t));break;case"table":g({class:"table-wrap"},()=>{an(()=>{on(()=>dt(()=>a.head.forEach((r,o)=>en({style:{textAlign:a.align[o]||"left"}},(s)=>Ce(s,r,t))))),rn(()=>{for(let r of a.rows)dt(()=>r.forEach((o,s)=>Qt({style:{textAlign:a.align[s]||"left"}},(i)=>Ce(i,o,t))))})})});break;case"hr":tn();break;case"demo":aa(a.name);break}}var Or=()=>{try{return decodeURIComponent(location.hash)}catch{return location.hash}},ra=()=>{let e=Or();if(!e.startsWith("#/"))return{slug:"",anchor:e.slice(1)};let[t,n=""]=e.slice(2).split("#");return{slug:t.replace(/\/$/,""),anchor:n}},Et=m(x(location.hash)),oe=m(()=>(Et.value,ra()));function oa(){let e=location.hash&&!location.hash.startsWith("#/")?na(location.hash.slice(1)):null;if(e)history.replaceState(null,"",e);Et.value=location.hash,window.addEventListener("hashchange",()=>Et.value=location.hash),document.addEventListener("click",(t)=>{let n=t.target instanceof Element?t.target.closest("a[href^='#']"):null;if(!n||n.getAttribute("href")!==location.hash)return;let{anchor:a}=ra(),r=a?document.getElementById(a):null;if(r)r.scrollIntoView();else window.scrollTo(0,0)})}var ue;function Ct(){if(!ue||ue.open)return;ue.showModal(),ue.querySelector("input")?.select()}function sa(){document.addEventListener("keydown",(e)=>{let t=e.target instanceof HTMLElement&&e.target.closest("input, textarea, [contenteditable]");if(e.key==="k"&&(e.metaKey||e.ctrlKey)||e.key==="/"&&!t)e.preventDefault(),Ct()})}function ia(){let e=m(x("")),t=m(x(0)),n=m(()=>Qn(ta,e.value)),a=(o)=>{ue?.close(),location.hash=o},r=sn({class:"search",ariaLabel:"Search the docs"},()=>{g({class:"search-box"},()=>{q("search"),V({type:"search",placeholder:"Search the docs",ariaLabel:"Search the docs",autocomplete:"off",spellcheck:!1,value:e,oninput:(o)=>{e.value=o.currentTarget.value,t.value=0},onkeydown:(o)=>{let s=n.value.length;if(o.key==="ArrowDown"&&s)o.preventDefault(),t.value=(t.value+1)%s;else if(o.key==="ArrowUp"&&s)o.preventDefault(),t.value=(t.value-1+s)%s;else if(o.key==="Enter"&&s)o.preventDefault(),a(n.value[t.value].doc.href)}}),de("Esc")}),g({class:"search-results",role:"listbox",ariaLabel:"Search results"},()=>{U(n,(o,s)=>{g({role:"option",ariaSelected:m(()=>t.value===s?"true":"false")},()=>{M({href:o.doc.href,class:m(()=>t.value===s?"hit active":"hit"),onclick:()=>ue?.close(),onmouseenter:()=>t.value=s},()=>{if(y({class:"hit-page",textContent:o.doc.kind==="api"?"API":o.doc.pageTitle}),y({class:"hit-title",textContent:o.doc.heading}),o.snippet){let[i,h,c]=o.snippet;y({class:"hit-snippet"},(l)=>{let p=document.createElement("mark");p.textContent=h,l.append(i,p,c)})}})})})}),B(()=>e.value.trim()!==""&&n.value.length===0,()=>{v({class:"search-empty",textContent:m(()=>`No results for “${e.value.trim()}”.`)})}),B(()=>e.value.trim()==="",()=>{v({class:"search-empty",textContent:"Search guides, the tutorial and the API reference."})}),g({class:"search-foot"},()=>{y(()=>{de("↑"),de("↓"),y(" to move")}),y(()=>{de("↵"),y(" to open")})})});return r.addEventListener("click",(o)=>{if(o.target===r)r.close()}),ue=r,r}var la="fia-theme",Nr=()=>{try{return localStorage.getItem(la)}catch{return null}},Dr=()=>{let e=Nr();if(e==="light"||e==="dark")return e;return matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"},pe=m(x(Dr()));function ca(){T(()=>{document.documentElement.dataset.theme=pe.value})}function da(){pe.value=pe.value==="dark"?"light":"dark";try{localStorage.setItem(la,pe.value)}catch{}}var Se=m(x(!1));function ua(){return zt({class:"topbar"},()=>{g({class:"topbar-inner"},()=>{w({class:"icon-btn menu-btn",ariaLabel:"Toggle navigation",ariaExpanded:m(()=>Se.value?"true":"false"),onclick:()=>Se.value=!Se.value},()=>{q("menu")}),M({class:"brand",href:"#/",ariaLabel:"Fia home"},()=>{Ut({src:"assets/logo.svg",alt:"",width:26,height:26}),y({class:"brand-name",textContent:"fia"}),y({class:"version",textContent:`v${Ee}`})}),Ke({class:"topnav",ariaLabel:"Main"},()=>{let e=(t,n,a)=>M({href:n,textContent:t,class:m(()=>a(oe.value.slug)?"active":"")});e("Docs","#/introduction",(t)=>t!==""&&!t.startsWith("tutorial")&&t!=="api"),e("Tutorial","#/tutorial/1-first-app",(t)=>t.startsWith("tutorial")),e("API","#/api",(t)=>t==="api")}),g({class:"topbar-actions"},()=>{w({class:"search-trigger",ariaLabel:"Search the docs",onclick:Ct},()=>{q("search",16),y({class:"search-trigger-label",textContent:"Search"}),de({class:"search-trigger-kbd",textContent:navigator.platform.startsWith("Mac")?"⌘K":"Ctrl K"})}),M({class:"icon-btn",href:be,target:"_blank",rel:"noopener noreferrer",ariaLabel:"Fia on GitHub"},()=>{q("github")}),w({class:"icon-btn",ariaLabel:m(()=>pe.value==="dark"?"Switch to light theme":"Switch to dark theme"),onclick:da},(e)=>{T(()=>{e.replaceChildren(q(pe.value==="dark"?"sun":"moon"))})})})})})}function jr(){return Ke({class:"sidebar",ariaLabel:"Documentation"},()=>{for(let e of Ne)g({class:"sidebar-section"},()=>{v({class:"sidebar-title",textContent:e.title}),D(()=>{for(let t of e.pages){let n=je.get(t.slug);if(!n)continue;N(()=>{M({href:`#/${n.slug}`,textContent:n.title.replace(/^\d+\.\s*/,""),class:m(()=>oe.value.slug===n.slug?"active":""),ariaCurrent:m(()=>oe.value.slug===n.slug?"page":void 0),onclick:()=>{Se.value=!1}})})}})})})}function Br(e){let t=e.headings.filter((r)=>r.level<=3);if(t.length<2)return;let n=m(x(t[0].id));_t({class:"outline",ariaLabel:"On this page"},()=>{v({class:"outline-title",textContent:"On this page"}),D(()=>{for(let r of t)N({class:r.level===3?"sub":""},()=>{M({href:`#/${e.slug}#${r.id}`,textContent:r.text,class:m(()=>n.value===r.id?"active":"")})})})});let a=()=>{let r=t[0].id;for(let o of t){let s=document.getElementById(o.id);if(s&&s.getBoundingClientRect().top<window.innerHeight*0.25)r=o.id}n.value=r};window.addEventListener("scroll",a,{passive:!0}),P(()=>window.removeEventListener("scroll",a))}function Hr(e){if(!e.prev&&!e.next)return;Ke({class:"pager",ariaLabel:"Previous and next page"},()=>{if(e.prev){let t=e.prev;M({class:"pager-link prev",href:`#/${t.slug}`},()=>{y({class:"pager-label",textContent:"Previous"}),y({class:"pager-title",textContent:t.title})})}else y();if(e.next){let t=e.next;M({class:"pager-link next",href:`#/${t.slug}`},()=>{y({class:"pager-label",textContent:"Next"}),y({class:"pager-title",textContent:t.title})})}})}function Wr(e){let t=je.get(e);g({class:"docs-main"},()=>{if(!t){lt({class:"prose"},()=>{v({class:"eyebrow",textContent:"404"}),ye([{type:"heading",level:1,text:"Page not found",id:"not-found"},{type:"paragraph",text:"That page doesn't exist (any more). Try [the introduction](#/introduction) or search with Ctrl K."}],"")});return}lt({class:"prose"},()=>{v({class:"eyebrow",textContent:t.section}),ye(t.blocks,t.slug),Hr(t),ct({class:"page-meta"},()=>{let n=t.file?`${be}/edit/main/${t.file}`:`${be}/tree/main/src/core`;M({href:n,target:"_blank",rel:"noopener noreferrer"},()=>{q("edit",14),y(t.file?"Edit this page on GitHub":"Generated from the JSDoc in src/core")})})}),Br(t)})}function pa(){return g({class:"docs"},()=>{g({class:"scrim",onclick:()=>{Se.value=!1}}),jr(),U(()=>[oe.value.slug],(e)=>Wr(e))})}function Be(){return ct({class:"site-footer"},()=>{g({class:"site-footer-inner"},()=>{y(`Fia v${Ee} · MIT licensed · This site is built with Fia.`),g({class:"site-footer-links"},()=>{M({href:be,target:"_blank",rel:"noopener noreferrer",textContent:"GitHub"}),M({href:"https://jsr.io/@fia/core",target:"_blank",rel:"noopener noreferrer",textContent:"JSR"}),M({href:"llms.txt",textContent:"llms.txt"})})})})}function ha(e=Se){T(()=>{let{slug:t,anchor:n}=oe.value;e.value=!1;let a=je.get(t);document.title=t===""?"Fia · Reactive UI in plain TypeScript":`${a?.title??"Not found"} · Fia`,requestAnimationFrame(()=>{let r=n?document.getElementById(n):null;if(r)r.scrollIntoView();else window.scrollTo(0,0)})}),T(()=>{document.body.classList.toggle("nav-open",e.value)})}var ma=(e)=>{let t=re.sizes.find((n)=>n.name===e);return t?`${(t.gzip/1024).toFixed(1)} KB`:""},At=[{label:"Deno",command:"deno add jsr:@fia/core"},{label:"Bun",command:"bunx jsr add @fia/core"},{label:"npm",command:"npx jsr add @fia/core"},{label:"pnpm",command:"pnpm dlx jsr add @fia/core"}];function Ur(){let e=m(x(0));return g({class:"install"},()=>{g({class:"install-tabs",role:"tablist",ariaLabel:"Package manager"},()=>{At.forEach((t,n)=>{w({type:"button",role:"tab",textContent:t.label,ariaSelected:m(()=>e.value===n?"true":"false"),class:m(()=>e.value===n?"active":""),onclick:()=>{e.value=n}})})}),g({class:"install-line"},()=>{y({class:"prompt",textContent:"$"}),Zt(m(()=>At[e.value].command)),gt(()=>At[e.value].command)})})}var qr=[{title:"Fine-grained signals",body:"`$()` creates signals, computed values and stores. When state changes, only the text node or attribute that reads it updates."},{title:"Immutable by default",body:"State is read-only until you opt in with `Mut` or by naming mutable keys. Enforced by the types and at runtime."},{title:"A typed DOM",body:"Elements, attributes, ARIA, CSS values and events are all typed. In a handler, `e.currentTarget` is the element you're on."},{title:"Exhaustive matching",body:"`Match` renders by union member, string, number or range. Forgetting a case is a compile error."},{title:"Small and dependency-free",body:`About ${ma("full")} gzipped for everything, ${ma("signals-only")} for signals alone. Size budgets are checked in CI.`},{title:"Just functions",body:"No JSX, no virtual DOM, no compiler. Components are functions, conditions are `if`, lists are `for` until they need to react."}],_r=[{title:"Tutorial",body:"Build a small task app in six steps.",href:"#/tutorial/1-first-app"},{title:"Guides",body:"Elements, reactivity, stores, control flow and components.",href:"#/guide/elements"},{title:"Best practices",body:"Conventions that keep Fia apps fast, typed and leak-free.",href:"#/best-practices"},{title:"API reference",body:"Every export, generated from the source.",href:"#/api"}];function zr(e,t){e.split(/(`[^`]+`)/).forEach((n)=>{if(n.startsWith("`")){let a=document.createElement("code");a.textContent=n.slice(1,-1),t.append(a)}else t.append(n)})}function fa(){return Yt({class:"home"},()=>{Z({class:"hero"},()=>{M({class:"pill",href:"#/introduction"},()=>{y({class:"pill-tag",textContent:`v${Ee}`}),y("Under active development: APIs may change")}),A("Reactive UI in plain TypeScript"),v({class:"lead",textContent:"Fia is a small library of fine-grained signals and typed element functions. No JSX, no virtual DOM, no compiler and no dependencies."}),g({class:"hero-actions"},()=>{M({class:"btn primary",href:"#/tutorial/1-first-app"},()=>{y("Start the tutorial"),q("arrowRight",16)}),M({class:"btn",href:"#/introduction",textContent:"Read the docs"})}),Ur()}),Z({class:"showcase"},()=>{g({class:"showcase-code"},()=>{ge(re.demos.counter??"","ts","counter.ts")}),g({class:"showcase-result"},()=>{v({class:"showcase-label",textContent:"Result"}),g({class:"demo-preview"},()=>{Me()}),v({class:"showcase-note",textContent:"Each click updates one text node. Nothing else re-runs: there is no component render."})})}),Z({class:"features"},()=>{we({class:"section-title",textContent:"Why Fia"}),g({class:"feature-grid"},()=>{for(let e of qr)g({class:"feature"},()=>{ke(e.title),v((t)=>zr(e.body,t))})})}),Z({class:"learn"},()=>{we({class:"section-title",textContent:"Start learning"}),g({class:"learn-grid"},()=>{for(let e of _r)M({class:"learn-card",href:e.href},()=>{ke(()=>{y(e.title),q("arrowRight",16)}),v(e.body)})})}),Be()})}ca();oa();var Yr=()=>g({class:"app"},()=>{ua(),B(()=>oe.value.slug==="",{then:()=>fa(),else:()=>{pa(),Be()}}),ia()});ln(Yr,"#app");ha();sa();
