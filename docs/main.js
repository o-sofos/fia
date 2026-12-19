var je=0,Ee=[],ze=[],L=void 0,We=0,me=0,ve=[],Be=!1,Te=void 0;var W=void 0;function Q(e){if(W)(W.owned??=[]).push(e)}function lt(){return W}function ke(e,t){let n=W;W=e;try{return t()}finally{W=n}}function ie(e){let t=e.owned;if(!t)return;e.owned=void 0;for(let n=t.length-1;n>=0;n--)t[n]()}function se(e){let t=L;L=void 0;try{return e()}finally{L=t}}function oe(e){let t=L;if(t!==void 0)Lt(t,e)}function Lt(e,t){if(t.trackedAt>e.runStart){if(t.tracker===e||e.deps.includes(t)){t.tracker=e;return}}if(t.subs===Ee)t.subs=[],t.subSlots=[];let n=e.deps.length;e.deps.push(t),e.depVersions.push(t.version),e.depSlots.push(t.subs.length),t.subs.push(e),t.subSlots.push(n),t.tracker=e,t.trackedAt=++je}function fe(e){e.version=++We;let t=e.subs;for(let n=0;n<t.length;n++)t[n].notify();if(me===0)Ve()}function Ve(){if(Be)return;Be=!0;let e,t=!1;for(let n=0;n<ve.length;n++)try{ve[n]()}catch(o){if(!t)t=!0,e=o}if(ve.length=0,Be=!1,t)throw e}function ct(e){let{deps:t,depVersions:n}=e;for(let o=0;o<t.length;o++){let r=t[o];if(r.refresh)r.refresh();if(r.version!==n[o])return!0}return!1}function Ce(e){let{deps:t,depSlots:n}=e;for(let o=0;o<t.length;o++){let r=t[o],i=n[o],{subs:s,subSlots:l}=r,p=s.pop(),d=l.pop();if(i<s.length)s[i]=p,l[i]=d,p.depSlots[d]=i}t.length=0,e.depVersions.length=0,n.length=0}function H(e){let t=!0,n=!1,o={notify(){if(t&&!n)n=!0,ve.push(i)},deps:[],depVersions:[],depSlots:[],runStart:0,owned:void 0};function r(){ie(o),Ce(o);let l=L,p=W;o.runStart=++je,L=o,W=o;try{e()}finally{L=l,W=p}}function i(){if(n=!1,t&&ct(o))r()}let s=()=>{if(!t)return;t=!1,ie(o),Ce(o)};if(Q(s),Te!==void 0)Te("effect",o);return r(),s}function it(e,t=!1){let n={version:0,subs:Ee,subSlots:ze,tracker:void 0,trackedAt:0},o=e,r=function(i){if(arguments.length>0){if(t)throw TypeError("Cannot update a read-only signal.");if(!Object.is(o,i))o=i,fe(n);return}return oe(n),o};return Object.defineProperty(r,"value",{get(){return oe(n),o},set(i){if(t)throw TypeError("Cannot update a read-only signal.");if(!Object.is(o,i))o=i,fe(n)}}),r[Ue]=!0,r.peek=()=>o,r}function Dt(e){let t,n=!1,o=!0,r={version:0,subs:Ee,subSlots:ze,tracker:void 0,trackedAt:0,refresh:d},i={notify(){if(o)return;o=!0;let y=r.subs;for(let x=0;x<y.length;x++)y[x].notify()},deps:[],depVersions:[],depSlots:[],runStart:0},s=!1,l=!1,p=void 0;function d(){if(!o)return;if(o=!1,n&&!s&&!ct(i))return;s=!1,Ce(i);let y=L,x=W;i.runStart=++je,L=i,W=void 0;let h;try{h=e()}catch(g){p=g,l=!0,n=!0,r.version=++We;return}finally{L=y,W=x}if(!n||l||!Object.is(t,h))t=h,n=!0,l=!1,p=void 0,r.version=++We}if(Q(()=>{Ce(i),o=!0,s=!0}),Te!==void 0)Te("computed",i);d();let a=function(){if(d(),oe(r),l)throw p;return t};return Object.defineProperty(a,"value",{get(){return a()}}),a[Ue]=!0,a.peek=()=>{if(d(),l)throw p;return t},a}var dt=Symbol("mutable");function z(e){return{value:e,[dt]:!0}}function q(e){return e!==null&&typeof e==="object"&&e[dt]===!0}var He=Symbol("reactive-proxy"),xe=Symbol("raw"),Oe=Symbol("iterate"),Bt={push:!0,pop:!0,shift:!0,unshift:!0,splice:!0,sort:!0,reverse:!0,fill:!0,copyWithin:!0};function Ot(e){return function(...t){let n=L;L=void 0,me++;try{return e.apply(this,t)}finally{if(L=n,--me===0)Ve()}}}function st(e){if(e.length===1){fe(e[0]);return}me++;try{for(let t=0;t<e.length;t++)fe(e[t])}finally{if(--me===0)Ve()}}function Ne(e){return e!==null&&typeof e==="object"&&He in e}function ae(e,t=!1){let n=new Map,o=new WeakMap,r,i=Array.isArray(e);function s(d){let a=n.get(d);if(!a)a={version:0,subs:Ee,subSlots:ze,tracker:void 0,trackedAt:0},n.set(d,a);return a}if(t===!1||t instanceof Set&&t.size===0){let d=!1;for(let a in e)if(q(e[a])){d=!0;break}if(Array.isArray(e)&&!d){for(let a=0;a<e.length;a++)if(q(e[a])){d=!0;break}}if(!d){if(Array.isArray(e))for(let a=0;a<e.length;a++){let y=e[a];if(y&&typeof y==="object"&&!q(y)&&!Ne(y))e[a]=ae(y,!1)}else for(let a in e){let y=e[a];if(y&&typeof y==="object"&&!q(y)&&!Ne(y))e[a]=ae(y,!1)}Object.freeze(e)}}return new Proxy(e,{get(d,a,y){if(a===xe||a==="$raw")return d;if(a===He)return!0;let x=Reflect.get(d,a,y);if(i&&typeof x==="function"&&Bt[a]===!0)return(r??={})[a]??=Ot(x);if(oe(s(a)),q(x)){let h=o.get(x);if(h?.mutable)return h.mutable;let g=x.value;if(g!==null&&typeof g==="object"){let f=ae(g,!0);if(!h)h={},o.set(x,h);return h.mutable=f,f}return g}if(x!==null&&typeof x==="object"&&!Ne(x)){let h=typeof t==="boolean"&&t||t instanceof Set&&t.has(a),g=o.get(x);if(g){let C=h?g.mutable:g.readonly;if(C)return C}let f=ae(x,h);if(!g)g={},o.set(x,g);if(h)g.mutable=f;else g.readonly=f;return f}return x},set(d,a,y,x){let h=typeof t==="boolean"&&t||t instanceof Set&&t.has(a),g=Reflect.get(d,a,x);if(!h&&q(g)){if(g.value===null||typeof g.value!=="object"){if(t===!1)t=new Set;if(t instanceof Set)t.add(a);h=!0}}if(!h)throw TypeError(`[Fia] Cannot mutate immutable store property "${String(a)}". Opt in with $(obj, "${String(a)}") or wrap the value in Mut().`);let f=y!==null&&typeof y==="object"&&xe in y?y[xe]:y,C=g!==void 0||Object.prototype.hasOwnProperty.call(d,a);if(C&&Object.is(g,f))return!0;let S=i?d.length:0;Reflect.set(d,a,f,x);let P=n.get(a);if(C&&!i){if(P)fe(P);return!0}let M=[];if(P)M.push(P);if(!C){let I=n.get(Oe);if(I)M.push(I)}if(i){let I=d.length;if(a!=="length"&&I!==S){let N=n.get("length");if(N)M.push(N)}else if(a==="length"&&I<S)for(let N=I;N<S;N++){let ue=n.get(String(N));if(ue)M.push(ue)}}if(M.length>0)st(M);return!0},has(d,a){if(a===He||a===xe||a==="$raw")return!0;return oe(s(a)),Reflect.has(d,a)},ownKeys(d){if(oe(s(Oe)),Array.isArray(d))oe(s("length"));return Reflect.ownKeys(d)},getOwnPropertyDescriptor(d,a){return Reflect.getOwnPropertyDescriptor(d,a)},deleteProperty(d,a){let y=typeof t==="boolean"&&t||t instanceof Set&&t.has(a);if(!y){let g=Reflect.get(d,a);if(q(g)){if(g.value===null||typeof g.value!=="object"){if(t===!1)t=new Set;if(t instanceof Set)t.add(a);y=!0}}}if(!y)throw TypeError(`[Fia] Cannot delete immutable store property "${String(a)}". Opt in with $(obj, "${String(a)}") or wrap the value in Mut().`);let x=Reflect.has(d,a),h=Reflect.deleteProperty(d,a);if(x&&h){let g=[],f=n.get(a);if(f)g.push(f);let C=n.get(Oe);if(C)g.push(C);if(g.length>0)st(g)}return h}})}function b(e,...t){if(typeof e==="function")return Dt(e);if(e!==null&&typeof e==="object"&&!q(e))return ae(e,new Set(t));if(q(e)){if(typeof e.value==="object"&&e.value!==null)return ae(e.value,!0);return it(e.value,!1)}return it(e,!0)}var Ue=Symbol("signal");function V(e){return typeof e==="function"&&e[Ue]===!0}var we=[];function U(e){we.push(e)}function _(){we.pop()}function F(){return we[we.length-1]??document.body}function Nt(e){let t=F(),n=document.createComment(e),o=document.createComment(`/${e}`);return t.appendChild(n),t.appendChild(o),{start:n,end:o}}function Wt(e){let t=e.end.parentNode;if(!t)return;if(t.firstChild===e.start&&t.lastChild===e.end&&t.nodeType===1){if(e.start.nextSibling===e.end)return;t.textContent="",t.appendChild(e.start),t.appendChild(e.end);return}let n=e.start.nextSibling;while(n&&n!==e.end){let o=n.nextSibling;t.removeChild(n),n=o}}function Ht(e){let t=[],n=Array(e.length);for(let i=0;i<e.length;i++){let s=e[i];if(s<0)continue;let l=0,p=t.length;while(l<p){let d=l+p>>1;if(e[t[d]]<s)l=d+1;else p=d}n[i]=l>0?t[l-1]:-1,t[l]=i}let o=new Set,r=t.length>0?t[t.length-1]:-1;while(r>=0)o.add(r),r=n[r];return o}var _e=new WeakMap,jt=0;function zt(e,t,n){if(n)return n(e,t);if(typeof e==="object"&&e!==null){if(!_e.has(e))_e.set(e,jt++);return`_o:${_e.get(e)}`}return`${typeof e}:${e}`}function Se(e,t,n){let o=Nt("Each"),r=[],i=new Map;Q(()=>{for(let l of r)ie(l.owner)});let s=(l,p,d)=>{let a={owned:void 0},y=document.createDocumentFragment();U(y);try{ke(a,()=>se(()=>t(l,p)))}finally{_()}let x=y.firstChild,h=x!==null&&x===y.lastChild?x:y;return{key:d,item:l,first:x,pending:h,owner:a}};H(()=>{let l=typeof e==="function"&&!Array.isArray(e)?e():e,p=Array(l.length),d=new Set,a=new Set;for(let h=0;h<l.length;h++){let g=l[h],f=zt(g,h,n);if(a.has(f)){console.warn(`[Each] Duplicate key: "${String(f)}". Keys must be unique.`),p[h]=s(g,h,Symbol());continue}a.add(f);let C=i.get(f);if(C&&!d.has(C)&&(!n||C.item===g))d.add(C),p[h]=C;else p[h]=s(g,h,f)}let y=o.end.parentNode,x=new Map;if(r.length>0){let h=new Set;for(let g of r)if(g.first)h.add(g.first);for(let g of r){let f=[],C=g.first;while(C&&C!==o.end)if(f.push(C),C=C.nextSibling,C&&h.has(C))break;x.set(g,f)}}if(d.size===0&&r.length>0){for(let h of r)ie(h.owner);Wt(o)}else for(let h of r){if(d.has(h))continue;ie(h.owner);for(let g of x.get(h)??[])g.parentNode?.removeChild(g)}if(y)if(d.size===0){let h=o.end;for(let g=0;g<p.length;g++){let f=p[g].pending;if(f)y.insertBefore(f,h)}}else{let h=new Map;for(let S=0;S<r.length;S++)h.set(r[S],S);let g=p.map((S)=>S.pending?-1:h.get(S)??-1),f=Ht(g),C=o.end;for(let S=p.length-1;S>=0;S--){let P=p[S];if(P.pending)y.insertBefore(P.pending,C);else if(!f.has(S)){let M=x.get(P)??[];if(M.length===1)y.insertBefore(M[0],C);else if(M.length>1){let I=document.createDocumentFragment();for(let N of M)I.appendChild(N);y.insertBefore(I,C)}}if(P.first)C=P.first}}for(let h of p)h.pending=null;r=p,i.clear();for(let h of p)i.set(h.key,h)})}var Vt=new Set(["click","dblclick","input","change","keydown","keyup","keypress","mousedown","mouseup","mouseover","mouseout","mousemove","touchstart","touchend","touchmove","focusin","focusout","submit"]),Ge=new WeakMap,pt=new Set;function Ut(e){let t=e.type,n=e.composedPath(),o=!1;try{for(let r=0;r<n.length;r++){let i=n[r];if(!(i instanceof Element))continue;let l=Ge.get(i)?.[t];if(!l)continue;if(Object.defineProperty(e,"currentTarget",{configurable:!0,value:i}),o=!0,l(e),e.cancelBubble)break}}finally{if(o)delete e.currentTarget}}function Me(e,t,n){if(Vt.has(t)){if(!pt.has(t))document.addEventListener(t,Ut,{capture:!1,passive:!1}),pt.add(t);let o=Ge.get(e);if(!o)o={},Ge.set(e,o);o[t]=n}else e.addEventListener(t,n)}function ee(e,t){let n=lt(),o=!1;if(n)Q(()=>o=!0);let r=()=>{if(o)return;o=!0;let i=()=>{for(let s of t){let l=s();if(typeof l==="function")Q(l)}};if(n)ke(n,()=>se(i));else se(i)};queueMicrotask(()=>{if(o)return;if(e.isConnected)r();else requestAnimationFrame(r)})}function te(e){return(t,n)=>{let o=document.createElement(e),r,i;if(t===void 0);else if(D(t))i=t;else if(R(t)){if(r=t,n!==void 0)i=n}if(r)G(o,r);let s=[],l=(p)=>s.push(p);if(i){let p=document.createDocumentFragment();U(p);try{i(o,l)}finally{_()}o.appendChild(p)}if(F().appendChild(o),s.length>0)ee(o,s);return o}}function A(e){return(t,n,o)=>{let r=document.createElement(e),i,s,l;if(t===void 0);else if(le(t)){if(i=t,n===void 0);else if(D(n))l=n;else if(R(n)){if(s=n,o!==void 0)l=o}}else if(D(t))l=t;else if(R(t)){if(s=t,n!==void 0&&D(n))l=n}if(i!==void 0)ce(r,i);if(s)G(r,s);let p=[],d=(a)=>p.push(a);if(l){let a=document.createDocumentFragment();U(a);try{l(r,d)}finally{_()}r.appendChild(a)}if(F().appendChild(r),p.length>0)ee(r,p);return r}}function ut(e){return(t,n,o)=>{let r=document.createElement(e),i,s,l,p;if(t===void 0);else if(le(t)){if(i=t,n===void 0);else if(mt(n))s=n;else if(D(n))p=n;else if(R(n)){if(l=n,o!==void 0)p=o}}else if(D(t))p=t;else if(R(t)){if(l=t,n!==void 0&&D(n))p=n}if(i!==void 0)ce(r,i);if(s)Me(r,"click",s);if(l)G(r,l);let d=[],a=(y)=>d.push(y);if(p){let y=document.createDocumentFragment();U(y);try{p(r,a)}finally{_()}r.appendChild(y)}if(F().appendChild(r),d.length>0)ee(r,d);return r}}function ft(){return(e,t,n)=>{let o=document.createElement("img"),r,i,s;if(e===void 0);else if(typeof e==="string"){if(r=e,t===void 0);else if(typeof t==="string"){if(i=t,n!==void 0)s=n}else if(R(t))s=t}else if(R(e))s=e;if(r!==void 0)o.src=r;if(i!==void 0)o.alt=i;if(s)G(o,s);return F().appendChild(o),o}}function gt(){return(e,t,n)=>{let o=document.createElement("a"),r,i,s,l;if(e===void 0);else if(typeof e==="string"){if(r=e,t===void 0);else if(le(t)){if(i=t,n!==void 0)s=n}else if(R(t))s=t}else if(D(e))l=e;else if(R(e)){if(s=e,t!==void 0&&D(t))l=t}if(r!==void 0)o.href=r;if(i!==void 0)ce(o,i);if(s)G(o,s);let p=[],d=(a)=>p.push(a);if(l){let a=document.createDocumentFragment();U(a);try{l(o,d)}finally{_()}o.appendChild(a)}if(F().appendChild(o),p.length>0)ee(o,p);return o}}function le(e){return typeof e==="string"||typeof e==="number"||V(e)&&(typeof e.peek()==="string"||typeof e.peek()==="number")}function mt(e){if(typeof e!=="function")return!1;if(V(e))return!1;return e.length<=1}var _t={className:"class",htmlFor:"for",httpEquiv:"http-equiv",acceptCharset:"accept-charset",accessKey:"accesskey",autoCapitalize:"autocapitalize",autoComplete:"autocomplete",autoFocus:"autofocus",autoPlay:"autoplay",colSpan:"colspan",contentEditable:"contenteditable",crossOrigin:"crossorigin",dateTime:"datetime",defaultChecked:"checked",defaultValue:"value",encType:"enctype",enterKeyHint:"enterkeyhint",fetchPriority:"fetchpriority",formAction:"formaction",formEnctype:"formenctype",formMethod:"formmethod",formNoValidate:"formnovalidate",formTarget:"formtarget",hrefLang:"hreflang",inputMode:"inputmode",isMap:"ismap",maxLength:"maxlength",minLength:"minlength",noModule:"nomodule",noValidate:"novalidate",playsInline:"playsinline",readOnly:"readonly",referrerPolicy:"referrerpolicy",rowSpan:"rowspan",srcDoc:"srcdoc",srcLang:"srclang",srcSet:"srcset",tabIndex:"tabindex",useMap:"usemap",itemScope:"itemscope",itemType:"itemtype",itemId:"itemid",itemProp:"itemprop",itemRef:"itemref",popoverTarget:"popovertarget",popoverTargetAction:"popovertargetaction",shadowRootMode:"shadowrootmode",shadowRootDelegatesFocus:"shadowrootdelegatesfocus",shadowRootClonable:"shadowrootclonable",shadowRootSerializable:"shadowrootserializable",controlsList:"controlslist",disablePictureInPicture:"disablepictureinpicture",disableRemotePlayback:"disableremoteplayback",allowFullscreen:"allowfullscreen",attributionSrc:"attributionsrc",elementTiming:"elementtiming"},Gt={value:!0,checked:!0,selected:!0,muted:!0,currentTime:!0,volume:!0,indeterminate:!0,defaultValue:!0,defaultChecked:!0,textContent:!0,innerText:!0};function qt(e){return Gt[e]===!0}function Yt(e,t,n){switch(t){case"value":if("value"in e)e.value=String(n??"");break;case"checked":if("checked"in e)e.checked=Boolean(n);break;case"selected":if("selected"in e)e.selected=Boolean(n);break;case"muted":if("muted"in e)e.muted=Boolean(n);break;case"currentTime":if("currentTime"in e)e.currentTime=Number(n??0);break;case"volume":if("volume"in e)e.volume=Number(n??1);break;case"indeterminate":if("indeterminate"in e)e.indeterminate=Boolean(n);break;case"defaultValue":if("defaultValue"in e)e.defaultValue=String(n??"");break;case"defaultChecked":if("defaultChecked"in e)e.defaultChecked=Boolean(n);break;case"textContent":e.textContent=String(n??"");break;case"innerText":e.innerText=String(n??"");break}}var Zt=new Set(["draggable","spellcheck"]);function Jt(e){let t=_t[e];if(t!==void 0)return t;if(e.length>4&&e.startsWith("aria")){let n=e.charCodeAt(4);if(n>=65&&n<=90)return"aria-"+e.slice(4).toLowerCase()}return e}function ht(e,t,n){if(t==="class"||t==="className"||t==="classList")Xt(e,n);else if(t==="style")tn(e,n);else if(qt(t))Yt(e,t,n);else{let o=Jt(t);if(n===null||n===void 0)e.removeAttribute(o);else if(typeof n==="boolean")if(Zt.has(o)||o.startsWith("aria-"))e.setAttribute(o,String(n));else if(n)e.setAttribute(o,"");else e.removeAttribute(o);else e.setAttribute(o,String(n))}}function G(e,t){for(let n in t){let o=t[n];if(o===null||o===void 0)continue;if(n.startsWith("on")&&typeof o==="function"){let r=n.slice(2).toLowerCase();Me(e,r,o)}else if(V(o))H(()=>ht(e,n,o.value));else ht(e,n,o)}}function Xt(e,t){if(t===null||t===void 0||t===!1)e.removeAttribute("class");else if(typeof t==="string")e.className=t;else if(Array.isArray(t))e.className=t.filter(Boolean).join(" ");else if(typeof t==="object"&&t!==null){let n=!1;for(let r in t)if(V(t[r])){n=!0;break}let o=()=>{let r=[];for(let i in t){let s=t[i];if(V(s)?s.value:s)r.push(i)}e.className=r.join(" ")};if(n)H(o);else o()}}function Qt(e){return typeof e==="object"&&e!==null&&"type"in e&&typeof e.type==="string"}function qe(e){switch(e.type){case"rgb":return e.a!==void 0?`rgba(${e.r}, ${e.g}, ${e.b}, ${e.a})`:`rgb(${e.r}, ${e.g}, ${e.b})`;case"hsl":return e.a!==void 0?`hsla(${e.h}, ${e.s}%, ${e.l}%, ${e.a})`:`hsl(${e.h}, ${e.s}%, ${e.l}%)`;case"hwb":return e.a!==void 0?`hwb(${e.h} ${e.w}% ${e.b}% / ${e.a})`:`hwb(${e.h} ${e.w}% ${e.b}%)`;case"oklch":return e.a!==void 0?`oklch(${e.l}% ${e.c} ${e.h} / ${e.a})`:`oklch(${e.l}% ${e.c} ${e.h})`;case"lab":return e.alpha!==void 0?`lab(${e.l}% ${e.a} ${e.b} / ${e.alpha})`:`lab(${e.l}% ${e.a} ${e.b})`;case"lch":return e.alpha!==void 0?`lch(${e.l}% ${e.c} ${e.h} / ${e.alpha})`:`lch(${e.l}% ${e.c} ${e.h})`;case"oklab":return e.alpha!==void 0?`oklab(${e.l}% ${e.a} ${e.b} / ${e.alpha})`:`oklab(${e.l}% ${e.a} ${e.b})`;case"hex":return e.value;case"color":{let t=e.components.join(" ");return e.alpha!==void 0?`color(${e.space} ${t} / ${e.alpha})`:`color(${e.space} ${t})`}case"color-mix":{let t=typeof e.color1==="object"?qe(e.color1):e.color1,n=typeof e.color2==="object"?qe(e.color2):e.color2,o=e.percentage1!==void 0?`${e.percentage1}%`:"",r=e.percentage2!==void 0?`${e.percentage2}%`:"";return`color-mix(${e.method}, ${t} ${o}, ${n} ${r})`}}}var en=new Set(["animationIterationCount","aspectRatio","borderImageOutset","borderImageSlice","borderImageWidth","columnCount","flex","flexGrow","flexShrink","fontSizeAdjust","fontWeight","gridArea","gridColumn","gridColumnEnd","gridColumnStart","gridRow","gridRowEnd","gridRowStart","lineClamp","lineHeight","opacity","order","orphans","scale","tabSize","webkitLineClamp","widows","zIndex","zoom","fillOpacity","floodOpacity","stopOpacity","strokeDasharray","strokeDashoffset","strokeMiterlimit","strokeOpacity"]);function yt(e,t){if(t===null||t===void 0)return"";if(typeof t==="number")return en.has(e)||e.startsWith("--")?String(t):`${t}px`;if(Qt(t))return qe(t);return String(t)}function bt(e,t,n){if(t.startsWith("--")){e.setProperty(t,n);return}if(/^(webkit|moz|ms|o)[A-Z]/.test(t)){let o="-"+t.replace(/([A-Z])/g,"-$1").toLowerCase();e.setProperty(o,n);return}try{e[t]=n}catch{e.setProperty(t,n)}}function tn(e,t){if(typeof t==="string")e.setAttribute("style",t);else if(typeof t==="object"&&t!==null){let n=!1;for(let o in t)if(V(t[o])){n=!0;break}if(n)H(()=>{for(let o in t){let r=t[o],i=V(r)?r.value:r;bt(e.style,o,yt(o,i))}});else for(let o in t){let r=t[o];bt(e.style,o,yt(o,r))}}}function ce(e,t){if(V(t))H(()=>{e.textContent=String(t.value)});else e.textContent=String(t)}function R(e){return typeof e==="object"&&e!==null&&!V(e)&&!Array.isArray(e)}function D(e){return typeof e==="function"&&!V(e)}var B=gt(),ge=ft(),ne=ut("button");var Ye=A("h1"),xt=A("h2"),he=A("h3"),ye=A("h4");var Fe=A("p"),u=A("div");var Pe=A("section");var vt=A("header"),Tt=A("footer");var Ke=A("pre");var T=A("span");var w=A("td"),Y=A("th"),Z=A("li");var de=te("ul");var Ze=te("table"),Je=te("tbody"),Xe=te("thead");var J=te("tr");var Ct=te("nav");var Et=te("canvas");var nn=()=>{if(typeof localStorage<"u"&&localStorage.getItem("fia-theme"))return localStorage.getItem("fia-theme");if(typeof window<"u"&&window.matchMedia("(prefers-color-scheme: dark)").matches)return"dark";return"dark"},X=b(z({current:nn()}));H(()=>{let e=X.current;if(typeof localStorage<"u")localStorage.setItem("fia-theme",e);if(typeof document<"u")if(document.documentElement.setAttribute("data-theme",e),e==="dark")document.body.classList.add("dark"),document.body.classList.remove("light");else document.body.classList.add("light"),document.body.classList.remove("dark")});var kt=()=>{X.current=X.current==="dark"?"light":"dark"};var wt={en:{nav:{docs:"Docs",github:"GitHub",examples:"Examples"},hero:{title:"Bare Metal JavaScript",subtitle:"Value Native.",getStarted:"Get Started",viewDocs:"View Docs",features:{reactive:{title:"Fine-Grained",desc:"Signals update only what changes"},performance:{title:"Fast",desc:"Direct DOM, no virtual DOM overhead"},typescript:{title:"Type-Safe",desc:"Full TypeScript support with inference"},bundle:{title:"Tiny",desc:"~4KB gzipped, tree-shakeable"}}},features:{title:"Why Fia?",subtitle:"Everything you need, nothing you don't",items:{noVdom:{title:"Zero Virtual DOM",desc:"Fia updates the DOM directly. No diffing, no overhead, no reconciliation cost. Just pure performance."},signals:{title:"Fine-Grained Reactivity",desc:"Signals track dependencies automatically. Only what changes updates."},typescript:{title:"Type Safe",desc:"Built with TypeScript, for TypeScript. Enjoy full autocomplete and type inference for all HTML attributes and events."},accessibility:{title:"Accessibility First",desc:"WCAG compliance built-in. Advanced ARIA types with literal values and role-specific attribute suggestions."},zeroDeps:{title:"Zero Dependencies",desc:"No npm packages. No supply chain risk. No version conflicts. Just pure JavaScript."},tiny:{title:"Tiny Bundle",desc:"Only ~4KB gzipped. Smaller than most utility libraries. Fast to download, fast to parse."},delegation:{title:"Event Delegation",desc:"Single delegated listener per event type."},batching:{title:"Fragment Batching",desc:"Automatic DocumentFragment batching. No more intermediate nodes or layout thrashing."}}},demo:{tryIt:"Try it yourself",interactive:"Interactive counter demo"},docs:{tableOfContents:"Table of Contents",introduction:"Introduction",whyFia:"Why Fia?",gettingStarted:"Getting Started",elementApi:"Element API",elementFactoryTypes:"Element Factory Types",reactivity:"Reactivity",immutability:"Immutability",controlFlow:"Control Flow",components:"Component Composition",performance:"Performance",installation:{title:"Installation",npm:"npm",bun:"Bun",deno:"Deno"},quickStart:{title:"Quick Start"},coreApi:{title:"Core API",signals:"Signals",elements:"Elements",control:"Control Flow"},examples:{title:"Examples",counter:"Counter",todoList:"Todo List",form:"Form Validation"},bundleSizes:{title:"Bundle Sizes",description:"Fia is designed to be incredibly small while remaining feature-complete.",minimal:"Minimal",full:"Full App",notes:"Notes",tableHeaders:{framework:"Framework",minimal:"Minimal (gzip)",full:"Full App (gzip)",notes:"Notes"}},copyCode:"Copy",copied:"Copied!"},footer:{tagline:"Fine-grained reactivity for modern web",madeWith:"Made with",by:"by Evan"},common:{language:"Language",darkMode:"Dark Mode",lightMode:"Light Mode"}},de:{nav:{docs:"Dokumentation",github:"GitHub",examples:"Beispiele"},hero:{title:"Feinkörnige Reaktivität für das moderne Web",subtitle:"Keine Abhängigkeiten. Reines TypeScript. Blitzschnell.",getStarted:"Loslegen",viewDocs:"Dokumentation",features:{reactive:{title:"Feinkörnig",desc:"Signals aktualisieren nur Änderungen"},performance:{title:"Schnell",desc:"Direktes DOM, kein Virtual DOM Overhead"},typescript:{title:"Typsicher",desc:"Vollständige TypeScript-Unterstützung"},bundle:{title:"Klein",desc:"~4KB gzipped, tree-shakeable"}}},features:{title:"Warum Fia?",subtitle:"Alles was Sie brauchen, nichts was Sie nicht brauchen",items:{noVdom:{title:"Kein Virtual DOM",desc:"Fia aktualisiert das DOM direkt. Kein Diffing, kein Overhead, keine Reconciliation-Kosten. Nur pure Performance."},signals:{title:"Feinkörnige Reaktivität",desc:"Signals verfolgen Abhängigkeiten automatisch. Nur was sich ändert, wird aktualisiert."},typescript:{title:"Typsicher",desc:"Mit TypeScript gebaut, für TypeScript. Genießen Sie vollständige Autovervollständigung und Typinferenz für alle HTML-Attribute und Events."},accessibility:{title:"Barrierefreiheit Zuerst",desc:"WCAG-Konformität eingebaut. Erweiterte ARIA-Typen mit Literalwerten und rollenspezifischen Attributvorschlägen."},zeroDeps:{title:"Keine Abhängigkeiten",desc:"Keine npm-Pakete. Kein Supply-Chain-Risiko. Keine Versionskonflikte. Nur pures JavaScript."},tiny:{title:"Winziges Bundle",desc:"Nur ~4KB gzipped. Kleiner als die meisten Utility-Bibliotheken. Schnell zu laden, schnell zu parsen."},delegation:{title:"Event-Delegation",desc:"Ein einziger delegierter Listener pro Event-Typ."},batching:{title:"Fragment-Batching",desc:"Automatisches DocumentFragment-Batching. Keine Zwischenknoten oder Layout-Thrashing mehr."}}},demo:{tryIt:"Probieren Sie es selbst aus",interactive:"Interaktive Zähler-Demo"},docs:{tableOfContents:"Inhaltsverzeichnis",introduction:"Einführung",whyFia:"Warum Fia?",gettingStarted:"Erste Schritte",elementApi:"Element-API",elementFactoryTypes:"Element-Factory-Typen",reactivity:"Reaktivität",immutability:"Unveränderlichkeit",controlFlow:"Kontrollfluss",components:"Komponentenkomposition",performance:"Leistung",installation:{title:"Installation",npm:"npm",bun:"Bun",deno:"Deno"},quickStart:{title:"Schnellstart"},coreApi:{title:"Kern-API",signals:"Signals",elements:"Elemente",control:"Kontrollfluss"},examples:{title:"Beispiele",counter:"Zähler",todoList:"Aufgabenliste",form:"Formularvalidierung"},bundleSizes:{title:"Bundle-Größen",description:"Fia ist so konzipiert, dass es unglaublich klein und dennoch funktional vollständig ist.",minimal:"Minimal",full:"Vollständige App",notes:"Hinweise",tableHeaders:{framework:"Framework",minimal:"Minimal (gzip)",full:"Vollständige App (gzip)",notes:"Hinweise"}},copyCode:"Kopieren",copied:"Kopiert!"},footer:{tagline:"Feinkörnige Reaktivität für das moderne Web",madeWith:"Gemacht mit",by:"von Evan"},common:{language:"Sprache",darkMode:"Dunkler Modus",lightMode:"Heller Modus"}},el:{nav:{docs:"Τεκμηρίωση",github:"GitHub",examples:"Παραδείγματα"},hero:{title:"Λεπτομερής Αντιδραστικότητα για το Σύγχρονο Web",subtitle:"Χωρίς εξαρτήσεις. Καθαρό TypeScript. Αστραπιαία ταχύτητα.",getStarted:"Ξεκινήστε",viewDocs:"Τεκμηρίωση",features:{reactive:{title:"Λεπτομερής",desc:"Τα Signals ενημερώνουν μόνο τις αλλαγές"},performance:{title:"Γρήγορο",desc:"Άμεσο DOM, χωρίς Virtual DOM overhead"},typescript:{title:"Τυποασφαλές",desc:"Πλήρης υποστήριξη TypeScript"},bundle:{title:"Μικρό",desc:"~4KB gzipped, tree-shakeable"}}},features:{title:"Γιατί Fia;",subtitle:"Όλα όσα χρειάζεστε, τίποτα που δεν χρειάζεστε",items:{noVdom:{title:"Χωρίς Virtual DOM",desc:"Το Fia ενημερώνει το DOM απευθείας. Χωρίς diffing, χωρίς overhead, χωρίς κόστος συμφωνίας. Μόνο καθαρή απόδοση."},signals:{title:"Λεπτομερής Αντιδραστικότητα",desc:"Τα Signals παρακολουθούν τις εξαρτήσεις αυτόματα. Μόνο αυτό που αλλάζει ενημερώνεται."},typescript:{title:"Τυποασφαλές",desc:"Χτισμένο με TypeScript, για TypeScript. Απολαύστε πλήρη αυτόματη συμπλήρωση και συμπερασμό τύπων για όλα τα χαρακτηριστικά και συμβάντα HTML."},accessibility:{title:"Προσβασιμότητα Πρώτα",desc:"Ενσωματωμένη συμμόρφωση WCAG. Προηγμένοι τύποι ARIA με κυριολεκτικές τιμές και προτάσεις χαρακτηριστικών ανά ρόλο."},zeroDeps:{title:"Χωρίς Εξαρτήσεις",desc:"Χωρίς πακέτα npm. Χωρίς κίνδυνο εφοδιαστικής αλυσίδας. Χωρίς συγκρούσεις εκδόσεων. Μόνο καθαρό JavaScript."},tiny:{title:"Μικροσκοπικό Bundle",desc:"Μόνο ~4KB gzipped. Μικρότερο από τις περισσότερες βιβλιοθήκες εργαλείων. Γρήγορο στη λήψη, γρήγορο στην ανάλυση."},delegation:{title:"Ανάθεση Συμβάντων",desc:"Ένας μόνο ανατεθειμένος ακροατής ανά τύπο συμβάντος."},batching:{title:"Ομαδοποίηση Fragment",desc:"Αυτόματη ομαδοποίηση DocumentFragment. Όχι άλλοι ενδιάμεσοι κόμβοι ή thrashing διάταξης."}}},demo:{tryIt:"Δοκιμάστε το μόνοι σας",interactive:"Διαδραστική επίδειξη μετρητή"},docs:{tableOfContents:"Πίνακας Περιεχομένων",introduction:"Εισαγωγή",whyFia:"Γιατί Fia;",gettingStarted:"Ξεκινώντας",elementApi:"Element API",elementFactoryTypes:"Τύποι Element Factory",reactivity:"Αντιδραστικότητα",immutability:"Αμεταβλητότητα",controlFlow:"Ροή Ελέγχου",components:"Σύνθεση Στοιχείων",performance:"Απόδοση",installation:{title:"Εγκατάσταση",npm:"npm",bun:"Bun",deno:"Deno"},quickStart:{title:"Γρήγορη Έναρξη"},coreApi:{title:"Κύριο API",signals:"Signals",elements:"Στοιχεία",control:"Ροή Ελέγχου"},examples:{title:"Παραδείγματα",counter:"Μετρητής",todoList:"Λίστα Εργασιών",form:"Επικύρωση Φόρμας"},bundleSizes:{title:"Μεγέθη Bundle",description:"Το Fia είναι σχεδιασμένο να είναι απίστευτα μικρό ενώ παραμένει πλήρως λειτουργικό.",minimal:"Ελάχιστο",full:"Πλήρης Εφαρμογή",notes:"Σημειώσεις",tableHeaders:{framework:"Framework",minimal:"Ελάχιστο (gzip)",full:"Πλήρης Εφαρμογή (gzip)",notes:"Σημειώσεις"}},copyCode:"Αντιγραφή",copied:"Αντιγράφηκε!"},footer:{tagline:"Λεπτομερής αντιδραστικότητα για το σύγχρονο web",madeWith:"Φτιαγμένο με",by:"από τον Evan"},common:{language:"Γλώσσα",darkMode:"Σκοτεινή Λειτουργία",lightMode:"Φωτεινή Λειτουργία"}}};var on=()=>{if(typeof localStorage<"u"){let e=localStorage.getItem("fia-language");if(e&&(e==="en"||e==="de"||e==="el"))return e}if(typeof navigator<"u"){let e=navigator.language.toLowerCase();if(e.startsWith("de"))return"de";if(e.startsWith("el"))return"el"}return"en"},St=b(z({currentLanguage:on()})),E=b(()=>wt[St.currentLanguage]);H(()=>{let e=St.currentLanguage;if(typeof localStorage<"u")localStorage.setItem("fia-language",e);if(typeof document<"u")document.documentElement.setAttribute("lang",e)});var Mt=()=>Ct({class:"container animate-fade-up delay-100",style:{display:"flex",justifyContent:"space-between",alignItems:"center",height:"100px"}},()=>{B({href:"/",style:{display:"flex",alignItems:"center",gap:"0.5rem",textDecoration:"none"}},()=>{ge({src:"assets/logo.svg",alt:"Fia Logo",style:{width:"32px",height:"32px"}}),u({style:{fontSize:"1.5rem",fontWeight:"700",display:"flex",alignItems:"center",gap:"0.5rem",cursor:"pointer"}},()=>{T({style:{color:"var(--fia-primary)"},textContent:"fia"})})}),u({style:{display:"flex",gap:"2rem",alignItems:"center"}},()=>{B({href:"#docs",style:{fontWeight:"500"},textContent:b(()=>E.value.nav.docs)}),B({href:"https://github.com/o-sofos/fia",target:"_blank",style:{fontWeight:"500"},textContent:b(()=>E.value.nav.github)}),ne({style:{background:"none",border:"none",cursor:"pointer",padding:"0.5rem",display:"flex",alignItems:"center",justifyContent:"center",fontSize:"1.2rem",color:b(()=>X.current==="dark"?"var(--text-primary)":"var(--fia-primary)")},onclick:kt,title:b(()=>X.current==="dark"?E.value.common.lightMode:E.value.common.darkMode)},()=>{T({textContent:b(()=>X.current==="dark"?"\uD83C\uDF19":"☀️")})})})});var Ft=()=>Et({style:{position:"fixed",top:"0",left:"0",width:"100%",height:"100%",zIndex:"-1",pointerEvents:"none"}},(e)=>{let t=e.getContext("2d"),n=0,o=0,r=-1000,i=-1000,s=40,l=1.5,p=400,d=()=>{n=window.innerWidth,o=window.innerHeight,e.width=n,e.height=o};window.addEventListener("resize",d),d();let{scrollY:a,scrollY:y}=window;window.addEventListener("scroll",()=>{a=window.scrollY});let x=(g,f,C)=>g*(1-C)+f*C,h=()=>{t.clearRect(0,0,n,o);let g=X.current==="dark";t.fillStyle=g?"rgba(45, 212, 191, 0.4)":"rgba(13, 148, 136, 0.5)";let f=0.5;y=x(y,a,0.1);let S=y*f%s,P=Math.ceil(n/s),M=Math.ceil(o/s)+1;for(let I=0;I<=P;I++)for(let N=-1;N<=M;N++){let ue=I*s,et=N*s-S,Ie=ue-r,Le=et-i,tt=Math.sqrt(Ie*Ie+Le*Le),nt=ue,ot=et,rt=l;if(tt<p){let De=1-tt/p,be=De*De*De;if(be>0){let at=Math.atan2(Le,Ie);if(nt+=Math.cos(at)*be*15,ot+=Math.sin(at)*be*15,rt=l+be*2,g)t.fillStyle="rgba(45, 212, 191, 1)";else t.fillStyle="rgba(13, 148, 136, 1)"}}else t.fillStyle=g?"rgba(45, 212, 191, 0.4)":"rgba(13, 148, 136, 0.5)";t.beginPath(),t.arc(nt,ot,rt,0,Math.PI*2),t.fill()}requestAnimationFrame(h)};h()});var Pt=()=>vt({class:"container",style:{padding:"var(--spacing-xl) 0",textAlign:"center",maxWidth:"900px",position:"relative"}},()=>{Ye({style:{fontSize:"clamp(3rem, 8vw, 5rem)",lineHeight:"1.1",marginBottom:"var(--spacing-sm)",fontWeight:"800",letterSpacing:"-0.02em",position:"relative",zIndex:"1",color:"var(--text-primary)"}},()=>{u({textContent:"Immutability by Design"})}),Ye({class:"text-gradient",style:{fontSize:"clamp(2.5rem, 6vw, 4rem)",lineHeight:"1.2",marginBottom:"var(--spacing-md)",fontWeight:"800",letterSpacing:"-0.02em",position:"relative",zIndex:"1"}},()=>{u({textContent:"Bare Metal JavaScript"})}),u({style:{fontSize:"1.2rem",color:"var(--text-secondary)",marginBottom:"var(--spacing-lg)",display:"flex",flexWrap:"wrap",gap:"1.5rem",justifyContent:"center",alignItems:"center",position:"relative",zIndex:"1"}},()=>{["No JSX","No Virtual DOM","No Dependencies"].forEach((t)=>{T({style:{display:"flex",alignItems:"center",gap:"0.5rem"}},()=>{T({style:{color:"var(--fia-primary)"},textContent:"✦"}),T({textContent:t})})})}),u({style:{display:"flex",gap:"1.5rem",justifyContent:"center",marginTop:"var(--spacing-lg)",position:"relative",zIndex:"1"}},()=>{ne({class:"btn btn-primary",style:{padding:"1rem 2.5rem",fontSize:"1.1rem",borderRadius:"2rem"},textContent:b(()=>E.value.hero.getStarted)}),B({href:"https://github.com/o-sofos/fia",target:"_blank",class:"btn btn-outline",style:{padding:"1rem 2.5rem",fontSize:"1.1rem",borderRadius:"2rem"},textContent:"View Source"})}),u({class:"animate-float",style:{position:"absolute",top:"10%",left:"5%",width:"60px",height:"60px",borderRadius:"1rem",background:"linear-gradient(135deg, var(--fia-primary), var(--fia-accent))",opacity:"0.2",boxShadow:"0 10px 30px rgba(var(--fia-brand-rgb),0.2)",zIndex:"0",transform:"rotate(45deg)"}}),u({class:"animate-float-delayed",style:{position:"absolute",bottom:"10%",right:"5%",width:"80px",height:"80px",borderRadius:"50%",border:"2px solid var(--fia-primary)",opacity:"0.1",zIndex:"0"}}),u({class:"animate-float",style:{position:"absolute",top:"15%",right:"15%",width:"20px",height:"20px",borderRadius:"50%",background:"var(--fia-primary)",opacity:"0.2",boxShadow:"0 0 20px var(--fia-primary)",zIndex:"0",animationDelay:"1s"}}),u({class:"animate-float-delayed",style:{position:"absolute",bottom:"25%",left:"10%",width:"120px",height:"120px",borderRadius:"50%",background:"radial-gradient(circle, var(--fia-primary) 0%, transparent 70%)",opacity:"0.1",zIndex:"0",filter:"blur(20px)",animationDelay:"2s"}}),u({class:"animate-float",style:{position:"absolute",top:"45%",right:"8%",width:"40px",height:"40px",border:"1px solid rgba(255,255,255,0.1)",borderRadius:"8px",transform:"rotate(15deg) translateZ(-20px)",opacity:"0.3",zIndex:"0",animationDelay:"3s"}})});function Ae(e,t=10){let n,o=()=>{n=e.getBoundingClientRect(),e.style.transition="transform 0.1s ease-out"},r=(s)=>{if(!n)n=e.getBoundingClientRect();let l=s.clientX-n.left,p=s.clientY-n.top,d=n.width/2,a=n.height/2,y=(p-a)/a*-t,x=(l-d)/d*t;e.style.transform=`
            perspective(1000px)
            rotateX(${y}deg)
            rotateY(${x}deg)
            scale3d(1.02, 1.02, 1.02)
        `},i=()=>{e.style.transition="transform 0.5s ease-out",e.style.transform="perspective(1000px) rotateX(0) rotateY(0) scale3d(1, 1, 1)"};return e.addEventListener("mouseenter",o),e.addEventListener("mousemove",r),e.addEventListener("mouseleave",i),()=>{e.removeEventListener("mouseenter",o),e.removeEventListener("mousemove",r),e.removeEventListener("mouseleave",i)}}var O=(e)=>{F().appendChild(document.createTextNode(e))},Kt=()=>u({class:"container animate-fade-up delay-200",style:{margin:"var(--spacing-xl) auto",maxWidth:"800px"}},()=>{u({style:{background:"var(--bg-code)",borderRadius:"1rem",padding:"2rem",boxShadow:"0 20px 50px rgba(0,0,0,0.5)",border:"1px solid var(--fia-slate)",fontFamily:"'JetBrains Mono', monospace",fontSize:"0.95rem",overflow:"hidden",lineHeight:"1.6",transformStyle:"preserve-3d"}},(e)=>{Ae(e,5),u({style:{display:"flex",gap:"0.5rem",marginBottom:"1.5rem",opacity:"0.7",transform:"translateZ(20px)"}},()=>{u({style:{width:"12px",height:"12px",borderRadius:"50%",background:"#ff5f56"}}),u({style:{width:"12px",height:"12px",borderRadius:"50%",background:"#ffbd2e"}}),u({style:{width:"12px",height:"12px",borderRadius:"50%",background:"#27c93f"}})});let t=(r)=>T({style:{color:"var(--syntax-keyword)"},textContent:r}),n=(r)=>T({style:{color:"var(--syntax-function)"},textContent:r}),o=(r)=>T({style:{color:"var(--syntax-string)"},textContent:r});Ke({style:{transform:"translateZ(40px)"}},()=>{u(()=>{t("import"),O(" { $, div, button, Mut } "),t("from"),o(' "fia"'),O(";")}),O(" "),u(()=>{t("const"),O(" count = "),n("$"),O("("),n("Mut"),O("(0));")}),O(" "),u(()=>{n("button"),O("("),o('"Increment"'),O(", () => count.value++);")}),O(" "),u(()=>{n("div"),O("("),n("$"),O("(() => "),o("`Count: ${count.value}`"),O("));")})})})});var At=()=>Pe({id:"features",class:"container",style:{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(300px, 1fr))",gap:"2rem",marginBottom:"var(--spacing-xl)",paddingTop:"var(--spacing-lg)"}},()=>{b(()=>[{key:"noVdom",icon:"⚡"},{key:"signals",icon:"\uD83C\uDFAF"},{key:"typescript",icon:"\uD83D\uDEE1️"},{key:"accessibility",icon:"♿"},{key:"zeroDeps",icon:"\uD83D\uDCE6"},{key:"tiny",icon:"⚖️"},{key:"delegation",icon:"\uD83C\uDFAA"},{key:"batching",icon:"\uD83D\uDE80"}]).value.forEach(({key:t,icon:n})=>{let o=b(()=>E.value.features.items[t].title),r=b(()=>E.value.features.items[t].desc);u({style:{padding:"2rem",background:"rgba(255,255,255,0.03)",borderRadius:"1rem",border:"1px solid rgba(255,255,255,0.05)",transition:"transform 0.1s ease-out",transformStyle:"preserve-3d"}},(i)=>{Ae(i,15),u({style:{fontSize:"2.5rem",marginBottom:"1rem",transform:"translateZ(20px)"},textContent:n}),he({style:{fontSize:"1.25rem",marginBottom:"0.75rem",color:"var(--fia-primary)",fontWeight:"600",transform:"translateZ(10px)"},textContent:o}),Fe({style:{color:"var(--text-secondary)",lineHeight:"1.6",transform:"translateZ(5px)"},textContent:r})})})});var $t=()=>Tt({style:{borderTop:"1px solid var(--fia-slate)",marginTop:"auto",padding:"var(--spacing-lg) 0",background:"rgba(0,0,0,0.2)"}},()=>{u({class:"container",style:{textAlign:"center",color:"var(--text-secondary)",fontSize:"0.9rem"}},()=>{u({style:{marginBottom:"0.5rem",fontWeight:"500"},textContent:b(()=>E.value.footer.tagline)}),u({style:{marginBottom:"1rem"},textContent:b(()=>`${E.value.footer.madeWith} ❤️ ${E.value.footer.by}`)}),u({textContent:"© 2026 Fia Framework. Open Source under MIT License."})})});var rn=(e)=>{F().appendChild(document.createTextNode(e))},$e=(e)=>{let a=new Set(["const","let","var","import","from","export","default","function","return","if","else","for","while","do","switch","case","break","continue","new","delete","typeof","instanceof","class","extends","implements","interface","type","enum","async","await","yield","throw","try","catch","finally","true","false","null","undefined","void","this","super","of","in","as"]),y=new Set(["string","number","boolean","object","any","never","unknown","Array","Promise","Map","Set","Record","Partial","Required","Signal","Mut","MaybeSignal"]),x=new Set(["div","button","h1","h2","h3","h4","h5","h6","p","ul","ol","li","input","span","section","article","nav","form","table","tr","td","th","a","img","pre","code","header","footer","main","aside","label","select","option","textarea","strong","em","canvas","video","audio","console","document","window","navigator","Show","Each","Match","$","Mut","setTimeout","setInterval","requestAnimationFrame","map","filter","forEach","reduce","find","some","every","push","pop","splice","slice","join","split","JSON","Math","Object","Number","String"]),h=/\/\/[^\n]*|\/\*[\s\S]*?\*\/|`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|=>|[{}()\[\];,.]|\b\d+(?:\.\d+)?\b|\b[a-zA-Z_$][a-zA-Z0-9_$]*\b|[+\-*/%=!<>&|?:~^]+|\s+|./g,g=e.match(h)||[];g.forEach((f,C)=>{if(f.startsWith("//")||f.startsWith("/*"))T({style:{color:"var(--syntax-comment)",fontStyle:"italic"},textContent:f});else if(f.startsWith("`"))f.split(/(\$\{[^}]*\})/).forEach((P)=>{if(P.startsWith("${")){T({style:{color:"#89ddff"},textContent:"${"});let M=P.slice(2,-1);if(x.has(M)||a.has(M))T({style:{color:x.has(M)?"var(--syntax-function)":"var(--syntax-keyword)"},textContent:M});else T({style:{color:"var(--text-primary)"},textContent:M});T({style:{color:"#89ddff"},textContent:"}"})}else T({style:{color:"var(--syntax-string)"},textContent:P})});else if(f.startsWith('"')||f.startsWith("'"))T({style:{color:"var(--syntax-string)"},textContent:f});else if(f==="=>")T({style:{color:"#89ddff"},textContent:f});else if(/^\d+(\.\d+)?$/.test(f))T({style:{color:"#f78c6c"},textContent:f});else if(a.has(f))T({style:{color:"var(--syntax-keyword)",fontStyle:f==="this"?"italic":"normal"},textContent:f});else if(y.has(f))T({style:{color:"#ffcb6b"},textContent:f});else if(/^[a-zA-Z_$]/.test(f)&&g[C+1]?.trim()==="(")if(x.has(f))T({style:{color:"var(--syntax-function)"},textContent:f});else T({style:{color:"var(--syntax-function)"},textContent:f});else if(x.has(f))T({style:{color:"var(--syntax-function)"},textContent:f});else if(C>0&&g[C-1]==="."&&/^[a-zA-Z_$]/.test(f))T({style:{color:"#82aaff"},textContent:f});else if(/^[{}()\[\];,.]$/.test(f))T({style:{color:"#89ddff"},textContent:f});else if(/^[+\-*/%=!<>&|?:~^]+$/.test(f))T({style:{color:"#89ddff"},textContent:f});else rn(f)})};var Re=(e)=>{let t=b(z(0));u({style:{marginBottom:"1.5rem"}},()=>{u({style:{display:"flex",gap:"4px",borderBottom:"1px solid var(--fia-slate)",marginBottom:"1rem"}},()=>{Se(e,(n,o)=>{let r=()=>t.value===o;ne({textContent:n.label,style:{padding:"8px 16px",background:b(()=>r()?"var(--fia-primary)":"transparent"),color:b(()=>r()?"white":"var(--text-secondary)"),border:"none",borderRadius:"4px 4px 0 0",cursor:"pointer",fontSize:"0.9rem",fontWeight:b(()=>r()?"600":"400"),transition:"all 0.2s"},onclick:()=>t.value=o})})}),u({style:{position:"relative"}},()=>{Se(e,(n,o)=>{u({style:{display:b(()=>t.value===o?"block":"none"),background:"var(--bg-code)",color:"var(--text-primary)",padding:"1.5rem",borderRadius:"0.5rem",border:"1px solid var(--fia-slate)",overflowX:"auto",fontFamily:"'JetBrains Mono', monospace",fontSize:"0.9rem",whiteSpace:"pre"}},()=>{$e(n.code)})})})})};var pe=(e)=>{F().appendChild(document.createTextNode(e))},m=(e)=>u({class:"code-block animate-fade-up",style:{background:"var(--bg-code)",borderRadius:"0.75rem",padding:"1.5rem",margin:"1.5rem 0",border:"1px solid var(--fia-slate)",boxShadow:"0 10px 30px rgba(0,0,0,0.3)",fontFamily:"'JetBrains Mono', monospace",fontSize:"0.9rem",lineHeight:"1.6",overflow:"hidden"}},()=>{u({style:{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"1rem"}},()=>{u({style:{display:"flex",gap:"0.5rem",opacity:"0.6"}},()=>{u({style:{width:"10px",height:"10px",borderRadius:"50%",background:"#ff5f56"}}),u({style:{width:"10px",height:"10px",borderRadius:"50%",background:"#ffbd2e"}}),u({style:{width:"10px",height:"10px",borderRadius:"50%",background:"#27c93f"}})});let t=b(z(!1));ne({textContent:b(()=>t.value?E.value.docs.copied:E.value.docs.copyCode),style:{background:"transparent",border:"1px solid var(--fia-slate)",color:b(()=>t.value?"var(--fia-primary)":"var(--text-secondary)"),borderRadius:"4px",padding:"2px 8px",fontSize:"0.75rem",cursor:"pointer",transition:"all 0.2s",opacity:"0.8"},onclick:()=>{navigator.clipboard.writeText(e),t.value=!0,setTimeout(()=>t.value=!1,2000)}})}),Ke({style:{margin:"0",overflowX:"auto"}},()=>{$e(e)})}),an=(e)=>{let t=document.createElement("div");t.textContent=e,Object.assign(t.style,{position:"fixed",bottom:"2rem",left:"50%",transform:"translateX(-50%) translateY(20px)",background:"var(--fia-primary)",color:"var(--fia-dark)",padding:"0.75rem 1.5rem",borderRadius:"8px",fontWeight:"600",fontSize:"0.875rem",zIndex:"9999",opacity:"0",transition:"opacity 0.3s, transform 0.3s",pointerEvents:"none",boxShadow:"0 4px 20px rgba(var(--fia-brand-rgb), 0.3)"}),document.body.appendChild(t),requestAnimationFrame(()=>{t.style.opacity="1",t.style.transform="translateX(-50%) translateY(0)"}),setTimeout(()=>{t.style.opacity="0",t.style.transform="translateX(-50%) translateY(20px)",setTimeout(()=>t.remove(),300)},2000)},Qe=(e)=>{B({href:`#${e}`,ariaLabel:"Link to this section",style:{opacity:"0",marginLeft:"0.5rem",color:"var(--text-tertiary)",textDecoration:"none",fontSize:"0.75em",transition:"opacity 0.2s, color 0.2s",cursor:"pointer",flexShrink:"0"},className:"anchor-link",textContent:"\uD83D\uDD17",onclick:(t)=>{t.preventDefault(),history.replaceState(null,"",`#${e}`);let n=window.location.href;navigator.clipboard.writeText(n).then(()=>{an("✓ Link copied to clipboard")});let o=document.getElementById(e);if(o){let i=o.getBoundingClientRect().top+window.scrollY-100;window.scrollTo({top:i,behavior:"smooth"})}}})},j=(e,t,n)=>{Pe({id:t,class:"animate-fade-up heading-group",style:{marginBottom:"var(--spacing-xl)",scrollMarginTop:"120px"}},()=>{u({style:{display:"flex",alignItems:"center",gap:"0.75rem",marginBottom:"1.5rem"}},()=>{u({style:{width:"4px",height:"32px",background:"var(--fia-primary)",borderRadius:"2px"}}),xt({style:{fontSize:"2rem",color:"var(--fia-white)",letterSpacing:"-0.5px"},textContent:typeof e==="function"?b(e):e}),Qe(t)}),n()})},k=(e,t,n)=>{let o=typeof t==="string"?t:e.toLowerCase().replace(/\s+/g,"-"),r=typeof t==="function"?t:n;u({class:"heading-group",style:{marginBottom:"3rem",paddingBottom:"2rem",borderBottom:"1px solid var(--border-subtle)"}},()=>{u({style:{display:"flex",alignItems:"center",marginBottom:"1.5rem"}},()=>{he({id:o,style:{color:"var(--fia-primary)",fontSize:"1.5rem",scrollMarginTop:"120px"},textContent:e}),Qe(o)}),r()})},v=(e,t,n)=>{let o=typeof t==="string"?t:e.toLowerCase().replace(/\s+/g,"-"),r=typeof t==="function"?t:n;u({class:"heading-group",style:{marginBottom:"1.5rem"}},()=>{u({style:{display:"flex",alignItems:"center",marginBottom:"0.75rem"}},()=>{ye({id:o,style:{fontSize:"1.2rem",color:"var(--fia-white)",fontWeight:"600",scrollMarginTop:"120px"},textContent:e}),Qe(o)}),r()})},c=(e)=>Fe({style:{marginBottom:"1rem",lineHeight:"1.8",color:"var(--text-secondary)",fontSize:"1.05rem"}},()=>pe(e)),re=(e)=>de({style:{marginLeft:"1.5rem",marginBottom:"1.5rem",color:"var(--text-secondary)",lineHeight:"1.8"}},()=>{e.forEach((t)=>Z(t))}),K=(e,t="info")=>u({style:{background:t==="warning"?"rgba(255, 189, 46, 0.1)":"rgba(var(--fia-brand-rgb), 0.05)",borderLeft:`4px solid ${t==="warning"?"#ffbd2e":"var(--fia-primary)"}`,padding:"1rem",borderRadius:"0 0.5rem 0.5rem 0",marginBottom:"1.5rem",color:t==="warning"?"#ffbd2e":"var(--fia-primary)"}},()=>pe(e)),Rt=[{id:"intro",title:"Introduction"},{id:"why-fia",title:"Why Fia?"},{id:"bundle-sizes",title:"Bundle Sizes"},{id:"getting-started",title:"Getting Started"},{id:"element-api",title:"Element API"},{id:"element-factory-types",title:"Element Factory Types"},{id:"reactivity",title:"Reactivity"},{id:"immutability",title:"Immutability"},{id:"control-flow",title:"Control Flow",children:[{id:"control-flow-show",title:"Show"},{id:"control-flow-each",title:"Each"},{id:"control-flow-match",title:"Match",children:[{id:"match-unions",title:"Unions"},{id:"match-strings",title:"Strings"},{id:"match-booleans",title:"Booleans"},{id:"match-numbers",title:"Numbers"},{id:"match-discriminated",title:"Discriminated Unions"},{id:"match-case-value",title:"The Case's Value"}]}]},{id:"components",title:"Components"},{id:"performance",title:"Performance"},{id:"examples",title:"Examples"}],sn=()=>{let e=b(z("intro")),t=[];for(let o of Rt)if(t.push(o.id),o.children){for(let r of o.children)if(t.push(r.id),r.children)for(let i of r.children)t.push(i.id)}let n=()=>{let o=window.scrollY+150,r=t[0];for(let i of t){let s=document.getElementById(i);if(s){if(s.getBoundingClientRect().top+window.scrollY<=o)r=i}}e.value=r};if(typeof window<"u")setTimeout(()=>{window.addEventListener("scroll",n),n()},0);return u({class:"toc-container",style:{position:"sticky",top:"120px",height:"fit-content",maxHeight:"calc(100vh - 140px)",overflowY:"auto",paddingRight:"1rem",width:"220px",flexShrink:"0"}},()=>{u({style:{borderLeft:"2px solid var(--fia-slate)",paddingLeft:"1rem"}},()=>{he({style:{fontSize:"0.875rem",color:"var(--text-secondary)",marginBottom:"1rem",textTransform:"uppercase",letterSpacing:"0.05em",fontWeight:"600"}}),de({style:{listStyle:"none",padding:"0",margin:"0"}},()=>{let o=(r)=>{let i=[];if(r.children)for(let s of r.children)i.push(s.id),i.push(...o(s));return i};Rt.forEach((r)=>{let i=o(r),s=()=>e.value===r.id||i.includes(e.value);Z({style:{marginBottom:"0.5rem"}},()=>{if(B({href:`#${r.id}`,style:{color:b(()=>s()?"var(--fia-primary)":"var(--text-secondary)"),textDecoration:"none",fontSize:"0.875rem",display:"block",padding:"0.25rem 0",transition:"color 0.2s",fontWeight:b(()=>s()?"600":"400"),borderLeft:b(()=>s()?"2px solid var(--fia-primary)":"2px solid transparent"),paddingLeft:"0.5rem",marginLeft:"-0.5rem"},textContent:r.title,onclick:(l)=>{l.preventDefault();let p=document.getElementById(r.id);if(p){let a=p.getBoundingClientRect().top+window.scrollY-100;window.scrollTo({top:a,behavior:"smooth"}),e.value=r.id}}}),r.children)de({style:{listStyle:"none",padding:"0",marginTop:"0.5rem"}},()=>{r.children.forEach((l)=>{Z({style:{marginBottom:"0.25rem"}},()=>{if(B({href:`#${l.id}`,style:{color:b(()=>e.value===l.id?"var(--fia-primary)":"var(--text-tertiary)"),textDecoration:"none",fontSize:"0.8rem",display:"block",padding:"0.25rem 0 0.25rem 1.5rem",transition:"color 0.2s",fontWeight:b(()=>e.value===l.id?"600":"400")},textContent:l.title,onclick:(p)=>{p.preventDefault();let d=document.getElementById(l.id);if(d){let y=d.getBoundingClientRect().top+window.scrollY-100;window.scrollTo({top:y,behavior:"smooth"})}e.value=l.id}}),l.children)de({style:{listStyle:"none",padding:"0",marginTop:"0.25rem"}},()=>{l.children.forEach((p)=>{Z({style:{marginBottom:"0.25rem"}},()=>{B({href:`#${p.id}`,style:{color:b(()=>e.value===p.id?"var(--fia-primary)":"var(--text-tertiary)"),textDecoration:"none",fontSize:"0.75rem",display:"block",padding:"0.25rem 0 0.25rem 3rem",transition:"color 0.2s",fontWeight:b(()=>e.value===p.id?"600":"400")},textContent:p.title,onclick:(d)=>{d.preventDefault();let a=document.getElementById(p.id);if(a){let x=a.getBoundingClientRect().top+window.scrollY-100;window.scrollTo({top:x,behavior:"smooth"})}e.value=p.id}})})})})})})})})})})})})},It=()=>u({id:"docs",class:"container",style:{display:"flex",gap:"3rem",maxWidth:"1400px",margin:"0 auto",paddingBottom:"var(--spacing-xl)",paddingLeft:"2rem",paddingRight:"2rem"}},()=>{sn(),u({style:{flex:"1",minWidth:"0",maxWidth:"800px"}},()=>{u({style:{display:"flex",gap:"0.5rem",marginBottom:"2rem",marginTop:"1rem"}},()=>{B({href:"https://jsr.io/@fia/core",target:"_blank"},()=>{ge({src:"https://jsr.io/badges/@fia/core",alt:"jsr-badge"})}),B({href:"https://jsr.io/@fia/core",target:"_blank"},()=>{ge({src:"https://jsr.io/badges/@fia/core/score",alt:"score-badge"})})}),j(()=>E.value.docs.introduction,"intro",()=>{c("Fia is a lightweight, framework-agnostic library designed for high-performance UI development. By leveraging fine-grained signals, Fia bypasses the overhead of a Virtual DOM to update the DOM directly and precisely.")}),j(()=>E.value.docs.whyFia,"why-fia",()=>{c("While modern web development is often bogged down by complex reconciliation processes, Fia focuses on surgical precision."),de({style:{marginLeft:"1.5rem",marginBottom:"1.5rem",color:"var(--text-secondary)"}},()=>{Z({style:{marginBottom:"0.5rem"}},()=>{T({style:{color:"var(--fia-white)",fontWeight:"600"},textContent:"True Fine-Grained Reactivity: "}),pe("Only the parts of the DOM that actually change are updated. No component re-renders, no VDOM diffing—just targeted updates.")}),Z({style:{marginBottom:"0.5rem"}},()=>{T({style:{color:"var(--fia-white)",fontWeight:"600"},textContent:"End-to-End Type Safety: "}),pe("Built from the ground up with TypeScript, Fia ensures your signals and effects are predictable and catch errors at compile time, not runtime.")}),Z({style:{marginBottom:"0.5rem"}},()=>{T({style:{color:"var(--fia-white)",fontWeight:"600"},textContent:"Zero-Abstraction Feel: "}),pe("Fia stays out of your way. It provides the reactive primitives you need to build powerful interfaces without forcing a heavy framework architecture on you.")}),Z({style:{marginBottom:"0.5rem"}},()=>{T({style:{color:"var(--fia-white)",fontWeight:"600"},textContent:"Minimal Footprint: "}),pe("Designed for developers who value bundle size and execution speed, Fia provides a lean reactive core that scales from small widgets to full-scale applications.")})})}),j(()=>E.value.docs.bundleSizes.title,"bundle-sizes",()=>{c("Fia is designed to be lightweight with excellent tree-shaking support. Import only what you need:"),u({style:{marginTop:"2rem",marginBottom:"2rem",overflowX:"auto"}},()=>{Ze({style:{width:"100%",borderCollapse:"collapse",borderRadius:"0.75rem",overflow:"hidden"}},()=>{Xe(()=>{J({style:{background:"rgba(0, 237, 100, 0.1)"}},()=>{Y({style:{padding:"1rem",textAlign:"left",color:"var(--fia-white)",fontWeight:"600"},textContent:"Entry Point"}),Y({style:{padding:"1rem",textAlign:"center",color:"var(--fia-white)",fontWeight:"600"},textContent:"Gzip"}),Y({style:{padding:"1rem",textAlign:"center",color:"var(--fia-white)",fontWeight:"600"},textContent:"Brotli"}),Y({style:{padding:"1rem",textAlign:"left",color:"var(--fia-white)",fontWeight:"600"},textContent:"Use Case"})})}),Je(()=>{J({style:{borderBottom:"1px solid var(--fia-slate)"}},()=>{w({style:{padding:"1rem",fontFamily:"'JetBrains Mono', monospace",color:"var(--fia-primary)"}},()=>{T({textContent:"fia/signals"})}),w({style:{padding:"1rem",textAlign:"center",color:"var(--fia-white)",fontWeight:"600"},textContent:"1.46 KB"}),w({style:{padding:"1rem",textAlign:"center",color:"var(--text-secondary)"},textContent:"1.28 KB"}),w({style:{padding:"1rem",color:"var(--text-secondary)"},textContent:"Reactive state without DOM"})}),J({style:{borderBottom:"1px solid var(--fia-slate)"}},()=>{w({style:{padding:"1rem",fontFamily:"'JetBrains Mono', monospace",color:"var(--fia-primary)"}},()=>{T({textContent:"fia/control"})}),w({style:{padding:"1rem",textAlign:"center",color:"var(--fia-white)",fontWeight:"600"},textContent:"2.16 KB"}),w({style:{padding:"1rem",textAlign:"center",color:"var(--text-secondary)"},textContent:"1.90 KB"}),w({style:{padding:"1rem",color:"var(--text-secondary)"},textContent:"Control flow (Show, Each)"})}),J({style:{borderBottom:"1px solid var(--fia-slate)"}},()=>{w({style:{padding:"1rem",fontFamily:"'JetBrains Mono', monospace",color:"var(--fia-primary)"}},()=>{T({textContent:"fia/elements"})}),w({style:{padding:"1rem",textAlign:"center",color:"var(--fia-white)",fontWeight:"600"},textContent:"4.05 KB"}),w({style:{padding:"1rem",textAlign:"center",color:"var(--text-secondary)"},textContent:"3.58 KB"}),w({style:{padding:"1rem",color:"var(--text-secondary)"},textContent:"UI with 3 elements"})}),J({style:{borderBottom:"1px solid var(--fia-slate)"}},()=>{w({style:{padding:"1rem",fontFamily:"'JetBrains Mono', monospace",color:"var(--fia-primary)"}},()=>{T({textContent:"fia/svg"})}),w({style:{padding:"1rem",textAlign:"center",color:"var(--fia-white)",fontWeight:"600"},textContent:"~4 KB"}),w({style:{padding:"1rem",textAlign:"center",color:"var(--text-secondary)"},textContent:"~3.5 KB"}),w({style:{padding:"1rem",color:"var(--text-secondary)"},textContent:"SVG graphics"})}),J(()=>{w({style:{padding:"1rem",fontFamily:"'JetBrains Mono', monospace",color:"var(--fia-primary)"}},()=>{T({textContent:"fia"}),T({style:{marginLeft:"0.5rem",color:"var(--text-secondary)",fontSize:"0.875rem"},textContent:"(full)"})}),w({style:{padding:"1rem",textAlign:"center",color:"var(--fia-white)",fontWeight:"600"},textContent:"8.21 KB"}),w({style:{padding:"1rem",textAlign:"center",color:"var(--text-secondary)"},textContent:"7.25 KB"}),w({style:{padding:"1rem",color:"var(--text-secondary)"},textContent:"Complete library"})})})})}),k("Framework Comparison",()=>{c("How Fia compares to other popular frameworks (minified + gzipped):"),u({style:{marginTop:"1.5rem",marginBottom:"2rem",overflowX:"auto"}},()=>{Ze({style:{width:"100%",borderCollapse:"collapse",borderRadius:"0.75rem",overflow:"hidden"}},()=>{Xe(()=>{J({style:{background:"rgba(0, 237, 100, 0.1)"}},()=>{Y({style:{padding:"1rem",textAlign:"left",color:"var(--fia-white)",fontWeight:"600"},textContent:b(()=>E.value.docs.bundleSizes.tableHeaders.framework)}),Y({style:{padding:"1rem",textAlign:"center",color:"var(--fia-white)",fontWeight:"600"},textContent:b(()=>E.value.docs.bundleSizes.tableHeaders.minimal)}),Y({style:{padding:"1rem",textAlign:"center",color:"var(--fia-white)",fontWeight:"600"},textContent:b(()=>E.value.docs.bundleSizes.tableHeaders.full)}),Y({style:{padding:"1rem",textAlign:"left",color:"var(--fia-white)",fontWeight:"600"},textContent:b(()=>E.value.docs.bundleSizes.tableHeaders.notes)})})}),Je(()=>{let e=[{name:"Fia",minimal:"1.46 KB",full:"~3.9 KB",notes:"Zero dependencies",highlight:!0},{name:"Preact",minimal:"~3 KB",full:"~3.5 KB",notes:"Lightweight champion",highlight:!1},{name:"Svelte",minimal:"~2-3 KB",full:"~4 KB",notes:"Compiler magic",highlight:!1},{name:"Solid",minimal:"~6-7 KB",full:"~6.5 KB",notes:"Fine-grained reactivity",highlight:!1},{name:"Vue",minimal:"~17 KB",full:"~22 KB",notes:"Tree-shakable",highlight:!1},{name:"React",minimal:"~7 KB",full:"~42 KB",notes:"Standard + VDOM",highlight:!1},{name:"Angular",minimal:"N/A",full:"~85 KB",notes:"Full framework",highlight:!1}];e.forEach((t,n)=>{J({style:{borderBottom:n<e.length-1?"1px solid var(--fia-slate)":"none"}},()=>{w({style:{padding:"1rem",color:t.highlight?"var(--fia-primary)":"var(--fia-white)",fontWeight:t.highlight?"700":"600"},textContent:t.name}),w({style:{padding:"1rem",textAlign:"center",color:"var(--fia-white)",fontWeight:t.highlight?"600":"normal"},textContent:t.minimal}),w({style:{padding:"1rem",textAlign:"center",color:"var(--fia-white)",fontWeight:t.highlight?"600":"normal"},textContent:t.full}),w({style:{padding:"1rem",color:"var(--text-secondary)",fontSize:"0.875rem"},textContent:t.notes})})})})})}),K("All sizes are minified + gzipped. Fia's tree-shaking ensures you only bundle what you use.","info")})}),j(()=>E.value.docs.gettingStarted,"getting-started",()=>{k("Prerequisites",()=>{c("Fia is compatible with any modern JavaScript runtime."),re(["Node.js (v18.0.0+)","Bun (v1.0.0+)","Deno (v1.30.0+)"])}),k("Installation",()=>{c("Fia is published on JSR. Install it using your preferred package manager:"),u({style:{marginBottom:"1rem"}},()=>{ye({style:{color:"var(--fia-white)",marginBottom:"0.5rem"},textContent:"Deno"}),m("deno add jsr:@fia/core")}),u({style:{marginBottom:"1rem"}},()=>{ye({style:{color:"var(--fia-white)",marginBottom:"0.5rem"},textContent:"Bun"}),c('1. Create .npmrc file: echo "@jsr:registry=https://npm.jsr.io" > .npmrc'),c("2. Install (aliased as 'fia'):"),m("bun add fia@npm:@jsr/fia__core")}),u({style:{marginBottom:"1rem"}},()=>{ye({style:{color:"var(--fia-white)",marginBottom:"0.5rem"},textContent:"Node.js (npm/yarn/pnpm)"}),m("npx jsr add @fia/core")}),K("The 'bun' command above automatically aliases the package to 'fia'. For Node.js/Deno, mapping to 'fia' in package.json/deno.json is recommended for cleaner imports.","info")}),k("Updating",()=>{c("To update to the latest version, run the installation command again (or use your package manager's update command)."),m(`# Deno
deno add jsr:@fia/core

# Bun
bun add fia@npm:@jsr/fia__core

# Node.js
npx jsr add @fia/core`)}),k("Quick Start",()=>{c("Create your first reactive app in seconds."),m(`import { $, div, h1, button, p } from "fia";

// Reactive store for state
const state = $(Mut({ count: 0 }));

div({ class: "app" }, () => {
  h1("Counter App");
  p($(() => \`Count: \${state.count}\`));
  button("+", () => state.count++);
  button("-", () => state.count--);
});`)}),k("Mounting",()=>{c("For Single Page Apps (SPAs), use the mount helper to attach to a root element."),m(`import { mount, div } from "fia";

const App = () => div(() => {
  // Your app structure
});

mount(App, "#app"); // Clears #app and mounts App`)})}),j(()=>E.value.docs.elementApi,"element-api",()=>{c("Fia elements have a simple, consistent API. Functions match HTML tag names."),m(`el()                      // Empty element
el({ props })             // Props only
el(() => { ... })         // Children only
el({ props }, () => { })  // Props + children`),v("Event Handlers",()=>{c("Event handlers are delegated automatically for performance."),m(`button("Click me", () => console.log("clicked!"));

input({
  type: "text",
  oninput: (e) => console.log(e.currentTarget.value),
});`)}),v("Nesting Elements",()=>{c("Use a callback function to nest elements."),m(`div({ class: "card" }, () => {
  h1("Title");
  p("Description");
});`)}),v("Void Elements",()=>{c("Elements like input, img, br only accept props."),m(`input({ type: "email", placeholder: "you@example.com" });
img("/photo.jpg", "Photo");
br();`)}),v("onMount Callback",()=>{c("Access layout properties after the element is in the DOM."),m(`div((el, onMount) => {
  el.style.height = "100vh";
  onMount(() => {
    console.log(el.offsetHeight);
  });
});`)})}),j(()=>E.value.docs.elementFactoryTypes,"element-factory-types",()=>{c("Fia provides different element factory types optimized for specific use cases. Each factory type has its own set of overloads tailored to common usage patterns."),k("Standard Elements",()=>{c("Used for semantic structure elements. Click each tab to see the different patterns for creating an article:"),Re([{label:"Empty",code:`// Empty element
article();`},{label:"Props Only",code:`// Props only
article({ 
  id: "post-1", 
  class: "article",
  role: "article"
});`},{label:"Children",code:`// Children callback only
article(() => {
  h2("Article Title");
  p("Article content goes here...");
});`},{label:"Props + Children",code:`// Props + children (most common) 
article({ class: "post" }, () => {
  h2("Article Title");
  p("Article body...");
  footer("Published: 2024");
});`}]),K("Elements: article, section, nav, form, ul, ol, table, canvas, video, and more.")}),k("Text Elements",()=>{c("Optimized for elements that commonly hold text content. Click each tab to see different ways to create the same heading:"),Re([{label:"Empty",code:`// Empty element
h1();`},{label:"Props Only",code:`// Props only
h1({ 
  class: "title", 
  style: { color: "blue", fontSize: "32px" } 
});`},{label:"Children",code:`// Children callback
h1(() => {
  span("Welcome ");
  strong("User");
});`},{label:"Props + Children",code:`// Props + children
h1({ class: "hero" }, () => {
  span("Welcome ", { class: "greeting" });
  strong("User");
});`},{label:"Text Content",code:`// Text content shorthand 
h1("Welcome User");

// Also works with signals:
const user = $(Mut("User"));
h1($(() => \`Welcome \${user.value}\`));`},{label:"Text + Props",code:`// Text + props 
h1("Welcome User", { 
  class: "hero", 
  id: "main-heading" 
});`},{label:"Text + Children",code:`// Text + children
h1("Welcome", () => {
  strong(" User");
});`},{label:"All Three",code:`// Text + props + children 
h1("Welcome", { class: "hero" }, () => {
  strong(" User");
});`},{label:"onMount",code:`// With onMount callback
h1((el, onMount) => {
  el.textContent = "Welcome User";
  onMount(() => {
    console.log("Height:", el.offsetHeight);
  });
});

// Or with props:
h1({ class: "hero" }, (el, onMount) => {
  el.textContent = "Welcome User";
  onMount(() => el.scrollIntoView());
});`}]),K("Elements: h1-h6, p, div, span, label, li, td, th, strong, em, code, and more.")}),k("Interactive Elements",()=>{c("Special factories for interactive elements with convenient text + click handler shorthand:"),Re([{label:"Text + Click ",code:`// Text + click handler shorthand
// The MOST convenient pattern!
button("Delete", () => {
  confirmDelete();
});

button("Save", () => save());

// Equivalent to:
button({
  textContent: "Delete",
  onclick: () => confirmDelete()
});`},{label:"Text + Props",code:`// Text + props
button("Submit", { 
  class: "btn-primary",
  type: "submit",
  disabled: false
});

// With reactive props
button("Submit", {
  class: "btn-primary",
  disabled: $(() => !isValid.value)
});`},{label:"Text + Children",code:`// Text + children callback
button("Delete", () => {
  span({ class: "icon" }, () => text("\uD83D\uDDD1️"));
});

button("Menu", () => {
  span(menuIcon);
  span("Options");
});`},{label:"Text + Props + Children",code:`// Text + props + children
button("Delete", { class: "btn-danger" }, () => {
  span({ class: "icon" }, () => text("\uD83D\uDDD1️"));
  span("Delete Item");
});`},{label:"Props Only",code:`// Props only (standard element pattern)
button({
  textContent: "Click",
  class: "btn",
  onclick: () => handleClick()
});`},{label:"Props + Children",code:`// Props + children (standard element pattern)
button({ class: "btn-danger" }, () => {
  span({ class: "icon" }, () => text("\uD83D\uDDD1️"));
  span("Delete");
});

// Note: onclick goes in props, not as 3rd arg!
button({ class: "btn", onclick: () => save() }, () => {
  span("Save");
});`}]),K("Elements: button, summary, option, optgroup.")}),k("Void Elements",()=>{c("Self-closing elements that cannot have children."),m(`// Props only (or empty)
input();
input({ type: "email", placeholder: "you@example.com" });
br();
hr({ style: { margin: "2rem 0" } });
img({ src: "/photo.jpg", alt: "Description" });`),K("Elements: input, br, hr, img, area, base, col, link, meta, and more.")}),k("Type Safety Benefits",()=>{c("All factories provide full TypeScript support with autocomplete, event type inference, and ARIA attribute validation."),m(`// TypeScript knows this is an HTMLInputElement
input({
  type: "email",
  oninput: (e) => {
    // e.currentTarget is HTMLInputElement
    console.log(e.currentTarget.value); // ✅ Type-safe
  }
});

// ARIA attributes with autocomplete
button({
  textContent: "Menu",
  ariaExpanded: $(false),      // "true" | "false" | "undefined"
  ariaHasPopup: "menu",         // Autocomplete shows valid values!
  onclick: () => console.log("Toggle menu")
});`)})}),j(()=>E.value.docs.reactivity,"reactivity",()=>{k("Signals",()=>{c("Signals are the primitive units of reactivity."),m(`const count = $(Mut(0));
console.log(count.value); // 0
count.value++;`)}),k("Reactive Stores",()=>{c("Fia stores are immutable by default for predictability."),m(`// Immutable Store
const config = $({ theme: "dark" });
// config.theme = "light"; // Error!

// Mutable Store (Opt-in)
const state = $(Mut({ count: 0 }));
state.count++; // Works!`),K("Destructuring breaks reactivity. Always access properties directly: state.count","warning"),K("Immutable stores are physically frozen with Object.freeze(). Any attempt to mutate them via $raw or other means will fail.","info")}),k("Computed Values",()=>{c("Computed signals automatically track dependencies and update when they change."),m(`const count = $(0);
const doubled = $(() => count.value * 2);`)}),k("Effects",()=>{c("Use $e() to run side effects when dependencies change."),m(`$e(() => {
  console.log("Count changed to:", count.value);
});`)})}),j(()=>E.value.docs.immutability,"immutability",()=>{c("Fia embraces an Immutable-by-Default philosophy for state management. This differs from many other signals-based frameworks but aligns with functional programming principles."),k("Data Types & Behavior",()=>{v("1. Primitives (String, Number, Boolean)",()=>{c("Primitives are immutable by default. To make them mutable, use Mut."),m(`// ❌ Error: Read-only
const count = $(0);
// count.value = 1;

// ✅ Valid: Replace value (if using a distinct signal)
const name = $("Evan");
// name.value can't be set, but you can create a new signal

// ✅ Valid: Mutable Primitive
const score = $(Mut(0));
score.value = 10;`)}),v("2. Objects",()=>{c("Objects are shallowly immutable by default. You cannot add, remove, or change properties."),m(`const user = $({ name: "Evan", age: 30 });

// ❌ Error: Read-only property
// user.age = 31;

// ✅ Valid: Replace entire object
// This triggers updates for all changed properties
const userSignal = $(Mut({ name: "Evan" })); // If the signal itself is mutable
// OR with stores, you often replace nested objects in a parent store.`),c("Mutable Objects:"),m(`// Option A: Specific keys
const state = $({ count: 0 }, "count");
state.count++;

// Option B: Full object mutability
const config = $(Mut({ theme: "dark", debug: false }));
config.theme = "light";
config.debug = true;

// Option C: Selective Nested Mutability
const user = $({
  name: "Evan",
  settings: {
    notifications: Mut(true), // Mutable Primitive: can be replaced
    theme: "dark"             // Read-only
  }
});
user.settings.notifications = false; // Works!

// Note: Mut({}) on an object makes its *properties* mutable,
// unless the parent key is also mutable.`)}),v("Secure Immutability by Design",()=>{c("Fia's reactive stores are designed to prevent accidental leaks of reactivity. When you spread a store, you get a plain object snapshot, not a reactive clone."),m(`const original = $({ name: "Evan", details: { age: 30 } });
const snapshot = { ...original };

// To create a truly independent reactive copy:
const clone = $({ ...original }); // New store with copied values`),K("This behavior ensures you never accidentally pass reactivity where a plain value was expected, maintaining explicit data flow.","info")}),v("3. Arrays",()=>{c("Arrays are immutable by default. Methods that mutate (push, pop, splice, sort) are typed to not exist or error."),m(`const list = $({ items: [1, 2, 3] });
`+`// ❌ Error: Property 'push' does not exist on type 'readonly number[]'
`+`// list.items.push(4);

`+`// ✅ Valid: Replace array
`+"// list.items = [...list.items, 4]; // Only works if 'items' key is mutable"),c("Mutable Arrays:"),m(`const todos = $(Mut({ list: [] as string[] }));

`+`// ✅ Valid: Mutation methods work
`+`todos.list.push("Buy milk");
todos.list.splice(0, 1);`)}),v("4. Nested Objects (Deep Reactivity)",()=>{c("Deeply nested objects inherit the mutability context of their parent property assignment, but by default, Fia encourages replacing nested objects."),m(`const app = $(Mut({
  settings: {
    notifications: { email: true }
  }
}));

`+`// ✅ Valid: Traverse and mutate (because app was wrapped in Mut)
`+`app.settings.notifications.email = false;

`+`// ℹ️ Pattern: Immutable Tree with Mutable Root
`+`// If 'settings' wasn't mutable, you'd do:
// app.settings = { ...app.settings, notifications: { ... } };`)})})}),j(()=>E.value.docs.controlFlow,"control-flow",()=>{k("Show","control-flow-show",()=>{c("Conditionally render content that updates when the condition changes."),m('Show(() => isVisible.value, () => div("Hello!"));')}),k("Each","control-flow-each",()=>{c("High-performance keyed list rendering with efficient reconciliation. Each automatically assigns stable keys to items - no key function needed! Minimizes DOM operations by reusing existing nodes instead of recreating them."),v("Automatic Key Assignment",()=>{c("Each automatically assigns stable keys to both primitives and objects:"),m(`// Primitives: automatically keyed by value
const items = $({ list: ["Apple", "Banana", "Cherry"] });
Each(() => items.list, (item, index) => {
  li({ textContent: \`\${index + 1}. \${item}\` });
});

// Objects: automatically get stable internal IDs (via WeakMap)
const todos = $({ items: [
  { id: 1, text: "Learn Fia", completed: false },
  { id: 2, text: "Build app", completed: false }
] });

Each(() => todos.items, (todo) => {
  li(() => {
    input({
      type: "checkbox",
      checked: todo.completed,
      onchange: (e) => {
        todo.completed = e.currentTarget.checked;
      }
    });
    span({ textContent: todo.text });
  });
});
// ✅ No key function needed - automatic stable IDs!
// ✅ State, focus, scroll position preserved`)}),v("Custom Key Function (Optional)",()=>{c("For explicit control (e.g., database IDs), provide a custom key function:"),m(`// Optional: use database ID as key
Each(
  () => todos.items,
  (todo) => {
    li(() => {
      input({
        type: "checkbox",
        checked: todo.completed,
        onchange: (e) => {
          todo.completed = e.currentTarget.checked;
        }
      });
      span({ textContent: todo.text });
    });
  },
  (todo) => todo.id  // Optional: custom key function
);`),K("How automatic keying works: Objects/arrays get stable internal IDs via WeakMap (no memory leaks). Primitives are keyed by type:value. Custom keyFn takes precedence when provided.","info")}),v("When to Use Custom Keys",()=>{c("Automatic keying works great in most cases, but provide a custom keyFn when:"),m(`// ✅ Automatic keying works:
// - Object arrays (each gets unique ID)
// - Unique primitives: [1, 2, 3] or ["a", "b", "c"]
// - Arrays of arrays (each array reference gets unique ID)

// ⚠️ Provide custom keyFn for:
// - Duplicate primitives
const tags = ["react", "vue", "react"];  // Both "react" share key "string:react"
Each(tags, span, (tag, idx) => \`\${tag}-\${idx}\`);

// - Same object reference multiple times
const item = { x: 1 };
const items = [item, item];  // Both share same key!

// - Explicit control (database IDs, debugging)
Each(users, (user) => div(user.name), (user) => user.id);`),K(`Warning: If duplicate keys are detected, Each will log: '[Each] Duplicate key: "...". Keys must be unique.' Check the console and provide a custom keyFn if needed.`,"warning")}),v("Performance Characteristics",()=>{c("Each uses keyed reconciliation (automatic or custom) to achieve O(1) performance for common operations:"),K("Add 1 item to 1000: O(1) - creates 1 node (~0.5ms)","info"),K("Remove 1 item from 1000: O(1) - removes 1 node (~0.3ms)","info"),K("Move/reorder items: O(1) - moves nodes (~0.2ms)","info"),K("Preserves: input focus, scroll position, component state","info"),m(`// Performance comparison
const items = Array(1000).fill(0).map((_, i) => ({ id: i, value: i }));

// Old approach (no keying):
// - Adding 1 item: Recreates all 1001 nodes (~150ms) - 300x slower!
// - Input focus is lost ❌

// Fia Each (automatic keying):
// - Adding 1 item: Creates 1 node (~0.5ms)
// - Input focus is preserved ✅
// - State and scroll position preserved ✅`)}),v("Custom Key Function Best Practices",()=>{c("While automatic keying works great, you may want custom keys for specific use cases:"),m(`// ✅ Good: Database ID (explicit control)
(item) => item.id

// ✅ Good: UUID (distributed systems)
(item) => item.uuid

// ✅ Good: Composite key (multi-field uniqueness)
(item) => \`\${item.category}-\${item.slug}\`

// ❌ Bad: Index (automatic keying is better)
(item, index) => index

// ❌ Bad: Random number (never reuses nodes)
(item) => Math.random()

// ❌ Bad: Non-unique field (causes collisions)
(item) => item.category`),K("When to use custom keys: Database objects with existing IDs, cross-system synchronization, debugging (readable keys in DevTools). When automatic keying is fine: Most common cases, primitive arrays, local component state.","info")}),v("Real-World Example",()=>{c("Complete todo list with add, remove, and toggle functionality:"),m(`const state = $({
  todos: [],
  nextId: 0
}, "todos", "nextId");

div(() => {
  // Add todo form
  input({
    type: "text",
    placeholder: "New todo",
    onkeydown: (e) => {
      if (e.key === "Enter") {
        const input = e.currentTarget;
        state.todos = [
          ...state.todos,
          { id: state.nextId++, text: input.value, completed: false }
        ];
        input.value = "";
      }
    }
  });

  // Todo list with keyed Each
  ul(() => {
    Each(
      () => state.todos,
      (todo) => {
        li(() => {
          input({
            type: "checkbox",
            checked: todo.completed,
            onchange: (e) => {
              todo.completed = e.currentTarget.checked;
            }
          });
          span({ textContent: todo.text });
          button("×", () => {
            state.todos = state.todos.filter(t => t.id !== todo.id);
          });
        });
      },
      (todo) => todo.id  // Preserves checkbox state when reordering
    );
  });
});`)}),v("Performance Tips",()=>{re(["Automatic keying works for most use cases (objects get stable IDs, primitives keyed by value)","Use custom key function for explicit control (database IDs, cross-system sync)","Custom keys are optional but useful for debugging (readable keys in DevTools)","Batch multiple updates with batch() for better performance","Same O(1) performance whether using automatic or custom keys"])})}),k("Match","control-flow-match",()=>{c("Reactive pattern matching: renders the case that matches the current value, and returns a signal of that case's result. Match accepts a signal or a getter function, and is type-checked like a switch over a union:"),re(["Case names must be values of the matched type. A misspelled case is a compile error.",'A finite union ("a" | "b", boolean, 0 | 1 | 2, T | null) must handle every value, unless _ handles the rest. Leaving a case out is a compile error that names the missing case.',"Open types (string, number) always need _, since their values can't all be listed.","The result type is inferred as the union of what the cases return."]),v("Unions","match-unions",()=>{m(`type Status = "idle" | "loading" | "error";
const status = $(Mut<Status>("idle"));

Match(status, {
  idle: () => p("Ready"),
  loading: () => p("Loading..."),
  error: () => p("Something went wrong"),
});

// Compile errors:
Match(status, { idle: () => p("Ready"), loading: () => p("…") });     // Property 'error' is missing
Match(status, { idle: () => 1, loadng: () => 2, error: () => 3 });    // Match has no case "loadng"`)}),v("Strings","match-strings",()=>{c("A plain string is open, so _ is required:"),m(`const route = $(Mut("#home"));

Match(route, {
  "#home": () => Home(),
  "#docs": () => Docs(),
  _: () => NotFound(),
});`)}),v("Booleans","match-booleans",()=>{c('Boolean values are matched by their string names ("true" / "false"):'),m(`const isActive = $(Mut(true));

Match(isActive, {
  true: () => "✅ Active",
  false: () => "❌ Inactive",
});`)}),v("Numbers","match-numbers",()=>{c('Numbers support exact matching and range-based comparisons using operators and interval notation. Exact values are tried first, then patterns in the order they are written. Negative and decimal bounds work ("<-5", "[-1.5..1.5]"), and a malformed pattern is a compile error.'),m(`const age = $(Mut(25));

// Comparison operators (first matching pattern wins)
Match(age, {
  "<18": () => "Minor",
  ">=65": () => "Senior",
  ">=18": () => "Adult",
  _: () => "Invalid"
});

// Range notation (N..M is inclusive)
Match(age, {
  "0..17": () => "Child",       // 0 <= age <= 17
  "18..64": () => "Adult",      // 18 <= age <= 64
  "65..120": () => "Senior",    // 65 <= age <= 120
  _: () => "Unknown"
});

// Interval notation: [] = inclusive, () = exclusive
Match(age, {
  "(0..13)": () => "Child",     // 0 < age < 13
  "[13..18)": () => "Teen",     // 13 <= age < 18
  "[18..65)": () => "Adult",    // 18 <= age < 65
  "[65..120]": () => "Senior",  // 65 <= age <= 120
  _: () => "Unknown"
});`)}),v("Discriminated Unions","match-discriminated",()=>{c("Pass the name of the tag field to match a union of objects. Each case receives a signal of its own member, so its fields are typed without casts. To change the tag, replace the whole value; don't assign the tag in place on a mutable store object, because a case's signal holds that object and would show the new tag before the case is replaced."),m(`type Load =
  | { status: "loading" }
  | { status: "ready"; items: string[] }
  | { status: "error"; message: string };

Match(() => load.value, "status", {
  loading: () => p("Loading..."),
  ready: (s) => ul(() => s.value.items.forEach((item) => li(item))),
  error: (s) => p(s.value.message),
});`)}),v("The Case's Value","match-case-value",()=>{c("Every case receives a signal of the matched value, narrowed to that case (_ receives the full type). A case is re-rendered only when the matched case changes, so read the signal inside a binding to follow changes within the same case:"),m('Match(age, {\n  "[18..65)": (a) => p($(() => `Adult, ${a.value}`)), // updates as age changes within 18..64\n  _: (a) => p(a),\n});')})})}),j(()=>E.value.docs.components,"components",()=>{c("In Fia, components are just functions. There is no special class or type."),k("Basic Component",()=>{m(`function Button(props: { text: string }) {
  return button({
    textContent: props.text,
    class: "btn-primary"
  });
}`)}),k("Children & Layouts",()=>{c("To create wrapper components, pass a callback function as a child prop."),m(`function Card(props, children) {
  return div({ class: "card" }, () => {
    children();
  });
}`)})}),j(()=>E.value.docs.performance,"performance",()=>{c("Fia achieves exceptional performance through three core optimizations: event delegation, automatic batching, and fine-grained reactivity."),k("Event Delegation",()=>{c("Traditional frameworks attach individual event listeners to each element. Fia uses a single delegated listener per event type."),m(`// Traditional approach (100 listeners!)
for (let i = 0; i < 100; i++) {
  button.addEventListener('click', handler);
}

// Fia's approach (1 listener!)
document.body
  └── 1 click handler (delegated)
      └── WeakMap<Element, Handler>`),v("How it works",()=>{re(["One global listener per event type (click, input, etc.)","Handlers stored in WeakMap<Element, Handler>","Automatic cleanup when elements are removed","Dynamic elements work without rebinding"])}),v("Benefits",()=>{re(["Memory efficient: 100 buttons = 1 listener (not 100)","Faster event dispatch: Single lookup","No memory leaks from forgotten listeners","Works with dynamically created elements"])}),m(`// Create 1,000 buttons - still only 1 click listener!
ul(() => {
  for (let i = 0; i < 1000; i++) {
    li(() => {
      button(\`Button \${i}\`, () => console.log(\`Clicked \${i}\`));
    });
  }
});`)}),k("Automatic Fragment Batching",()=>{c("Each DOM insertion triggers browser reflow. Fia batches all children into a single insertion using DocumentFragment."),m(`// Traditional approach (3 reflows!)
container.appendChild(h1);  // Reflow #1
container.appendChild(p1);  // Reflow #2
container.appendChild(p2);  // Reflow #3

// Fia's approach (1 reflow!)
div(() => {
  h1("Title");    // → Fragment
  p("Para 1");     // → Fragment
  p("Para 2");     // → Fragment
});
// Single appendChild(fragment)`),v("How it works",()=>{re(["Children callback creates a DocumentFragment","All child elements append to fragment (in-memory)","Complete fragment inserted in one operation","Browser performs one reflow instead of multiple"])}),v("Benefits",()=>{re(["Single reflow: N insertions = 1 reflow (not N)","Faster rendering with 10+ children","Automatic - no manual optimization needed","Composable with nested structures"])}),m(`// Fia automatically batches 100 elements
div(() => {
  h1("Title");
  ul(() => {
    for (let i = 0; i < 100; i++) {
      li(\`Item \${i}\`);
    }
  });
  p("Footer");
});
// Result: 2 reflows total
// Traditional: 102 reflows`)}),k("Fine-Grained Reactivity",()=>{c("Virtual DOM frameworks re-render entire component trees. Fia updates only the changed elements."),m(`const count = $(Mut(0));

// Only the <p> text updates when count changes
div(() => {
  p(() => \`Count: \${count.value}\`); // ← Updates
  button("+", () => count.value++); // ← Never re-renders
});`)}),k("Best Practices",()=>{v("1. Batch Multiple Updates",()=>{m(`import { batch } from "fia";

batch(() => {
  state.name = "Alice";
  state.age = 30;
  state.active = true;
}); // Triggers one effect run`)}),v("2. Use peek() for Non-Reactive Reads",()=>{m(`const count = $(Mut(0));
const threshold = $(10);

$e(() => {
  // Only subscribes to count, not threshold
  if (count.value > threshold.peek()) {
    console.log("Threshold exceeded!");
  }
});`)}),v("3. Memoize Expensive Computations",()=>{m(`// Bad: Re-computes on every access
const doubled = count.value * 2;

// Good: Computed once, cached until count changes
const doubled = $(() => count.value * 2);`)})})}),j(()=>E.value.docs.examples.title,"examples",()=>{k("\uD83D\uDFE2 Beginner",()=>{v("1. Hello World",()=>{c("The simplest possible Fia code."),m('h1("Hello, World!");')}),v("2. Counter",()=>{c("Signals hold reactive state."),m(`const count = $(Mut(0));
button("+", () => count.value++);
p(count);`)}),v("3. Toggle",()=>{c("Computed signals derive values from other signals."),m(`const visible = $(Mut(true));
button("Toggle", () => visible.value = !visible.value);
Show(visible, () => p("Now you see me!"));`)}),v("4. Input Binding",()=>{c("Two-way binding is manual but explicit."),m('const name = $(Mut(""));\ninput({ type: "text", oninput: (e) => name.value = e.currentTarget.value });\np($(() => `Hello, ${name.value || "stranger"}!`));')}),v("5. List Rendering (Static)",()=>{c("For simple static lists, forEach works fine."),m(`const items = ["Apple", "Banana", "Cherry"];
ul(() => Each(items, li));`)})}),k("\uD83D\uDFE1 Intermediate",()=>{v("6. Reactive Store Counter",()=>{c("Objects passed to $() become reactive stores."),m(`const state = $(Mut({ count: 0 }));

div(() => {
  h1($(() => \`Count: \${state.count}\`));
  button("+", () => state.count++);
  button("-", () => state.count--);
});`)}),v("7. Conditional Classes",()=>{c("Computed signals work in class props too."),m(`const active = $(Mut(false));
button($(() => active.value ? "Deactivate" : "Activate"), () => active.value = !active.value);`)}),v("8. Form Handling",()=>{c("Reactive stores are perfect for forms."),m(`const formData = $(Mut({ email: "", password: "" }));

form({ onsubmit: (e) => { e.preventDefault(); console.log(formData); } }, () => {
  input({ type: "email", oninput: (e) => formData.email = e.currentTarget.value });
  input({ type: "password", oninput: (e) => formData.password = e.currentTarget.value });
  button("Submit", { type: "submit" });
});`)}),v("9. Computed Values",()=>{c("Track dependencies automatically."),m('const state = $(Mut({ price: 100, quantity: 2 }));\nconst total = $(() => state.price * state.quantity);\n\ndiv(() => {\n  p($(() => `Price: $${state.price}`));\n  p($(() => `Qty: ${state.quantity}`));\n  p($(() => `Total: $${total.value}`));\n  button("Add", () => state.quantity++);\n});')}),v("10. Dynamic Styling",()=>{c("Reactive styles allow theming."),m(`const theme = $(Mut("light"));

div({
  style: {
    background: $(() => theme.value === "dark" ? "#222" : "#fff"),
    color: $(() => theme.value === "dark" ? "#fff" : "#222"),
    padding: "2rem",
  }
}, () => {
  button("Toggle Theme", () => {
    theme.value = theme.value === "dark" ? "light" : "dark";
  });
});`)})}),k("\uD83D\uDD34 Advanced",()=>{v("11. Control Flow Combo (Each + Show + Match)",()=>{c("A complete task manager combining all control flow components:"),m(`// Task manager example combining Each, Show, and Match
type Task = { id: number; text: string; completed: boolean };
type Filter = "all" | "active" | "completed";

const tasks = $(Mut<Task[]>([
  { id: 1, text: "Learn Fia", completed: true },
  { id: 2, text: "Build an app", completed: false },
  { id: 3, text: "Deploy to production", completed: false }
]));

const currentFilter = $(Mut<Filter>("all"));
const showCompleted = $(Mut(true));

// Computed: filtered tasks based on current filter and showCompleted toggle
const filteredTasks = $(() => {
  const filter = currentFilter.value;
  let result: typeof tasks = tasks;
  
  // Filter by completion status based on filter
  if (filter === "active") result = tasks.filter((t: Task) => !t.completed) as typeof tasks;
  else if (filter === "completed") result = tasks.filter((t: Task) => t.completed) as typeof tasks;
  
  // Additionally hide completed if showCompleted is false and filter is "all"
  if (filter === "all" && !showCompleted.value) {
    result = tasks.filter((t: Task) => !t.completed) as typeof tasks;
  }
  
  return result;
});

div({ style: { padding: "20px", maxWidth: "600px", margin: "0 auto" } }, () => {
  h2("Task Manager - Control Flow Demo");
  
  // Each: render filter buttons
  div({ style: { marginBottom: "20px", display: "flex", gap: "10px" } }, () => {
    const filters: Filter[] = ["all", "active", "completed"];
    Each(filters, (filter) => {
      button({
        textContent: filter.charAt(0).toUpperCase() + filter.slice(1),
        style: {
          padding: "8px 16px",
          background: $(() => currentFilter.value === filter ? "#4CAF50" : "#ddd"),
          color: $(() => currentFilter.value === filter ? "white" : "black"),
          border: "none",
          borderRadius: "4px",
          cursor: "pointer"
        },
        onclick: () => currentFilter.value = filter
      });
    });
  });
  
  // Toggle to show/hide completed tasks
  div({ style: { marginBottom: "20px" } }, () => {
    button({
      textContent: $(() => showCompleted.value ? "Hide Completed" : "Show Completed"),
      onclick: () => showCompleted.value = !showCompleted.value
    });
    
    // Show: conditionally display completed stats
    Show(showCompleted, () => {
      const completedCount = $(() => tasks.filter((t: Task) => t.completed).length);
      p({
        style: { marginTop: "10px", padding: "10px", background: "#e3f2fd", borderRadius: "4px" },
        textContent: $(() => \`Completed: \${completedCount.value} / \${tasks.length}\`)
      });
    });
  });
  
  // Match: display different messages based on filter
  div({ style: { marginBottom: "20px", padding: "10px", background: "#fff3cd", borderRadius: "4px" } }, () => {
    p({
      style: { margin: "0", fontWeight: "bold" },
      textContent: Match(currentFilter, {
        "all": () => "\uD83D\uDCCB Showing all tasks",
        "active": () => "⚡ Showing active tasks",
        "completed": () => "✅ Showing completed tasks",
        _: () => "Unknown filter"
      })
    });
  });
  
  // Each: render the filtered task list
  ul({ style: { listStyle: "none", padding: "0" } }, () => {
    // Show: display message when no tasks match filter
    Show(() => filteredTasks.value.length === 0, () => {
      li({
        style: { padding: "20px", textAlign: "center", color: "#999" },
        textContent: Match(currentFilter, {
          "all": () => "No tasks yet!",
          "active": () => "No active tasks!",
          "completed": () => "No completed tasks!",
          _: () => "No tasks"
        })
      });
    });
    
    Each(filteredTasks, (task: Task) => {
      const taskCompleted = $(Mut(task.completed));
      li({
        style: {
          padding: "12px",
          marginBottom: "8px",
          background: $(() => taskCompleted.value ? "#f1f8f4" : "#fff"),
          border: "1px solid #ddd",
          borderRadius: "4px",
          display: "flex",
          alignItems: "center",
          gap: "12px"
        }
      }, () => {
        // Checkbox
        button({
          textContent: $(() => taskCompleted.value ? "✓" : "○"),
          style: {
            width: "24px",
            height: "24px",
            border: "2px solid #4CAF50",
            borderRadius: "50%",
            background: $(() => taskCompleted.value ? "#4CAF50" : "white"),
            color: "white",
            cursor: "pointer",
            fontSize: "14px"
          },
          onclick: () => {
            taskCompleted.value = !taskCompleted.value;
            task.completed = taskCompleted.value;
          }
        });
        
        // Task text
        p({
          style: {
            margin: "0",
            flex: "1",
            textDecoration: $(() => taskCompleted.value ? "line-through" : "none"),
            color: $(() => taskCompleted.value ? "#999" : "#333")
          },
          textContent: task.text
        });
      });
    });
  });
  
  // Add new task button
  button({
    textContent: "Add Random Task",
    style: {
      marginTop: "20px",
      padding: "10px 20px",
      background: "#2196F3",
      color: "white",
      border: "none",
      borderRadius: "4px",
      cursor: "pointer"
    },
    onclick: () => {
      const newTask: Task = {
        id: Date.now(),
        text: \`Task \${tasks.length + 1}\`,
        completed: false
      };
      tasks.push(newTask);
    }
  });
});`)}),v("12. Todo App",()=>{c("A complete todo app using Each."),m(`const todos = $(Mut({ items: [] as string[], input: "" }));

div(() => {
  input({
    type: "text",
    value: $(() => todos.input),
    oninput: (e) => todos.input = e.currentTarget.value,
  });
  button("Add", () => {
      if (todos.input.trim()) {
        todos.items.push(todos.input);
        todos.input = "";
      }
    });
  ul(() => {
    Each(() => todos.items, (item, i) => {
      li(() => {
        span(item);
        button("×", () => todos.items.splice(i, 1));
      });
    });
  });
});`)}),v("12. Tabs Component",()=>{c("Track active index and conditionally render."),m(`const tabs = ["Home", "About", "Contact"];
const active = $(Mut(0));

div(() => {
  div({ class: "tabs" }, () => {
    tabs.forEach((tab, i) => {
      button(
        tab,
        { class: $(() => active.value === i ? "active" : "") },
        () => active.value = i
      );
    });
  });
  div({ class: "content" }, () => {
    // Match returns a signal, so we can use it directly in textContent!
    p(Match(() => active.value, {
        0: () => "Welcome to the Home page!",
        1: () => "About Fia Framework...",
        2: () => "Contact us at hello@fia.dev",
      })
    );
  });
});`)}),v("13. Async Data Fetching",()=>{c("Use Match for loading states."),m(`const state = $(Mut({
  status: "loading" as "loading" | "success" | "error",
  users: [] as string[]
}));

fetch("/api/users")
  .then(r => r.json())
  .then(users => {
    state.users = users;
    state.status = "success";
  })
  .catch(() => state.status = "error");

div(() => {
  Match(() => state.status, {
    loading: () => p("Loading..."),
    error: () => p("Failed to load users"),
    success: () => ul(() => Each(() => state.users, u => li(u))),
  });
});`)}),v("14. Modal Dialog",()=>{c("Modal patterns with explicit types."),m(`const modal = $(Mut({ open: false, title: "" }));

function openModal(title: string) {
  modal.title = title;
  modal.open = true;
}

button("Open Modal", () => openModal("Hello!"));

div({
  class: "modal-backdrop",
  style: { display: $(() => modal.open ? "flex" : "none") },
  onclick: () => modal.open = false,
}, () => {
  div({
    class: "modal",
    onclick: (e) => e.stopPropagation(),
  }, () => {
    h2($(() => modal.title));
    button("Close", () => modal.open = false);
  });
});`)})})})})});var ln=()=>u({id:"landing-page"},()=>{Ft(),Mt(),Pt(),Kt(),At(),It(),$t()});ln();
