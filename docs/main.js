function ke(e,t){return`[Fia ${e}] ${t} See https://o-sofos.github.io/fia/#/errors#${e.toLowerCase()}`}function wt(e,t,n){return n!==void 0?{code:e,message:ke(e,t),cause:n}:{code:e,message:ke(e,t)}}var D=void 0;var Qs=/^(?:4(?:0\d|1[0-7]|2[1-689]|31|51)|5(?:0[0-8]|1[01]))$/;function Bt(e,t){return Oa(e,t)}async function Ut(e,t,n={}){let a=await Oa(e,n);return a.ok?er(a.value,t,"signal"in n?n.signal:void 0):a}async function Oa(e,t){let{errors:n,...a}=t??{},o;try{o=new Request(e,a)}catch(u){return I({kind:"invalid-request",cause:u})}let s;try{s=await fetch(o)}catch(u){return I(An(u,a.signal))}if(s.ok||s.type.startsWith("opaque"))return J(s);let{status:r,headers:i}=s,h=Qs.test(`${r}`)?r:"other",g=h==="other"?void 0:n?.[h],f="";try{f=await s.text()}catch(u){if(a.signal?.aborted===!0||g!==void 0)return I(An(u,a.signal))}let y={kind:"status",status:h,code:r,headers:i,body:f,...(h===429||h===503)&&{retryAfter:tr(i)}};if(g===void 0)return I(y);let b=await Da(f,r,i,g);return b.ok?I({...y,data:b.value}):b}async function er(e,t,n){let{status:a,headers:o}=e,s;try{s=await e.text()}catch(r){return I(An(r,n))}return a===204||a===205?Na(void 0,a,t):Da(s,a,o,t)}async function Da(e,t,n,a){let o;try{o=JSON.parse(e)}catch{return I({kind:"not-json",code:t,contentType:n.get("Content-Type"),text:e})}return Na(o,t,a)}async function Na(e,t,n){let a=(o)=>I({kind:"wrong-shape",code:t,issues:o,value:e});if("~standard"in n){let o=await n["~standard"].validate(e);if(o.issues===void 0)return J(o.value);return a(o.issues.map(({message:s,path:r=[]})=>({message:s,path:r.map((i)=>typeof i==="object"?i.key:i)})))}return n(e)?J(e):a([{message:"Not the expected shape",path:[]}])}function An(e,t){if(t?.aborted!==!0)return{kind:"network",cause:e};let n=t.reason;return typeof n==="object"&&n!==null&&"name"in n&&n.name==="TimeoutError"?{kind:"timeout"}:{kind:"aborted",reason:n}}function tr(e){let t=e.get("Retry-After")?.trim();if(!t)return;if(/^\d+$/.test(t))return Number(t)*1e3;let n=/^[A-Z][a-z]{2}/.test(t)?Date.parse(t)-Date.now():NaN;return Number.isNaN(n)?void 0:Math.max(0,n)}var En=Symbol("fia.result");function J(e){return{[En]:!0,ok:!0,status:"ok",value:e}}function I(e){return{[En]:!0,ok:!1,status:"err",error:e}}function Ge(e){return typeof e==="object"&&e!==null&&En in e}function We(e,t){return e.ok?e.value:t}function Oe(e,t){try{return J(e())}catch(n){return I(t!==void 0?t(n):n)}}async function Mn(e,t){try{return J(await e())}catch(n){return I(t!==void 0?t(n):n)}}var Qt=0,en=[],Vn=[],Gn=[],za=[],Ba=[],G=void 0,Ln=0,qe=0,Jt=[],Cn=!1,De=void 0;function On(e){let t=ee;if(t!==void 0)if(t.owned===void 0)t.owned=[e];else t.owned.push(e)}function Ua(){return{owned:void 0,parent:ee,context:void 0}}var ee=void 0;function H(e){On(e)}function it(){return ee}function Dn(e){let t=Ua();return lt(t,()=>_e(()=>e(()=>Pe(t))))}function lt(e,t){let n=ee;ee=e;try{return t()}finally{ee=n}}function Pe(e){let t=e.owned;if(!t)return;e.owned=void 0;for(let n=t.length-1;n>=0;n--){let a=t[n];if(typeof a==="function")a();else a.dispose()}}var qa=Symbol("fia.catch");function _a(e,t){for(;e!==void 0;e=e.parent){let n=e.context?.[qa];if(n!==void 0)return n(t),!0}return!1}function Ja(e,t){return _a(e,t)}function dt(e){$n++;try{return _e(e)}finally{$n--}}var $n=0;function _e(e){let t=G;G=void 0;try{return e()}finally{G=t}}function nr(e){if(ee!==void 0&&$n===0)D("W104",e)}function tn(e){let t={notify(){},deps:[],depVersions:[],depSlots:[],runStart:++Qt},n=G;G=t;try{e()}catch{}finally{G=n}let a=t.deps.length>0;return kt(t),a}function Ya(e){let t=G;if(t!==void 0)Xa(t,e)}function Xa(e,t){if(t.trackedAt>e.runStart){if(t.tracker===e||e.deps.includes(t)){t.tracker=e;return}}let n=e.deps.length,a=t.subs.length;if(e.deps===Gn)e.deps=[t],e.depVersions=[t.version],e.depSlots=[a];else e.deps.push(t),e.depVersions.push(t.version),e.depSlots.push(a);if(t.subs===en)t.subs=[e],t.subSlots=[n];else t.subs.push(e),t.subSlots.push(n);t.tracker=e,t.trackedAt=++Qt}function Yt(e){if(D!==void 0&&G!==void 0){if(!("owned"in G))D("W102",e);else if(G.deps.includes(e))D("W106",e)}e.version=++Ln;let t=e.subs;for(let n=0;n<t.length;n++)t[n].notify();if(qe===0)nn()}function nn(){if(Cn)return;Cn=!0;let e,t=!1;for(let n=0;n<Jt.length;n++)try{Jt[n].validate()}catch(a){if(!t)t=!0,e=a}if(Jt.length=0,Cn=!1,t)throw e}function Za(e){let{deps:t,depVersions:n}=e;for(let a=0;a<t.length;a++){let o=t[a];if(o.refresh)o.refresh();if(o.version!==n[a])return!0}return!1}function kt(e){let t=e.deps;if(t.length===0)return;let n=e.depSlots;for(let a=0;a<t.length;a++){let o=t[a],s=n[a],{subs:r,subSlots:i}=o,h=r.pop(),g=i.pop();if(s<r.length)r[s]=h,i[s]=g,h.depSlots[g]=s;else if(s===0&&o.release!==void 0)o.release(o)}t.length=0,e.depVersions.length=0,n.length=0}function de(e){qe++;try{e()}finally{if(--qe===0)nn()}}function K(e){let t=re(e);return()=>t.dispose()}var st=1,Wn=2;class Qa{deps=Gn;depVersions=za;depSlots=Ba;runStart=0;owned=void 0;parent;context=void 0;#t=st;#a;constructor(e,t){this.#a=e,this.parent=t}notify(){if((this.#t&(st|Wn))===st)this.#t|=Wn,Jt.push(this)}validate(){if(this.#t&=~Wn,(this.#t&st)!==0&&Za(this))this.run()}run(){if(De!==void 0)De("run",this);Pe(this),kt(this);let e=G,t=ee;this.runStart=++Qt,G=this,ee=this;try{this.#a()}catch(n){if(!_a(this.parent,n))throw n}finally{G=e,ee=t}}dispose(){if((this.#t&st)===0)return;this.#t&=~st,Pe(this),kt(this)}}function re(e){if(D!==void 0&&ee===void 0)D("W101",e);return ar(e)}function ar(e){let t=new Qa(e,ee);if(On(t),De!==void 0)De("effect",t);return t.run(),t}var eo=Symbol("signal"),Nn=Symbol("peek"),to=Object.create(Function.prototype,{value:{get(){return this()}},peek:{value(){return this(Nn)}},[eo]:{value:!0}}),or=Object.create(to,{value:{get(){return this()},set(e){this(e)}}});function qt(e,t=!1){let n={version:0,subs:en,subSlots:Vn,tracker:void 0,trackedAt:0},a=e,o=function(s){if(arguments.length>0){if(s===Nn)return a;if(t)throw TypeError(ir());if(!Object.is(a,s))a=s,Yt(n);return}if(Ya(n),G===void 0&&D!==void 0&&!t)nr(o);return a};return Object.setPrototypeOf(o,or),o}var Ue=1,rt=2,Pn=4,_t=8;class no{version=0;subs=en;subSlots=Vn;tracker=void 0;trackedAt=0;deps=Gn;depVersions=za;depSlots=Ba;runStart=0;#t;#a=void 0;#e=Ue;#n=void 0;constructor(e){this.#t=e}notify(){if((this.#e&Ue)!==0)return;this.#e|=Ue;let e=this.subs;for(let t=0;t<e.length;t++)e[t].notify()}refresh(){let e=this.#e;if((e&Ue)===0)return;if(this.#e=e&~Ue,(e&(rt|Pn))===rt&&!Za(this))return;if(this.#e&=~Pn,De!==void 0)De("run",this);kt(this);let t=G,n=ee;this.runStart=++Qt,G=this,ee=void 0;let a;try{a=this.#t()}catch(o){this.#n=o,this.#e=(this.#e|rt|_t)&~Ue,this.version=++Ln;return}finally{G=t,ee=n}if((this.#e&(rt|_t))!==rt||!Object.is(this.#a,a))this.#a=a,this.#e=(this.#e|rt)&~_t,this.#n=void 0,this.version=++Ln}read(e){if(this.refresh(),!e)Ya(this);if((this.#e&_t)!==0)throw this.#n;return this.#a}dispose(){kt(this),this.#e|=Ue|Pn}}function sr(e){let t=new no(e);if(On(t),De!==void 0)De("computed",t,t);t.refresh();let n=function(a){return t.read(a===Nn)};return Object.setPrototypeOf(n,to),n}var ao=Symbol("mutable"),rr=Symbol("shallow"),ir=()=>ke("E001","Cannot write a read-only signal. Create it with $(Mut(value)), or derive it with $(() => ...)."),ja=(e,t,n)=>ke(e,`Cannot ${t} the read-only store key "${String(n)}". Make it writable where the store is created: $(obj, "${String(n)}"), $(Mut(obj)) or Mut(value).`);function S(e){return{value:e,[ao]:!0}}function lr(e){return e!==null&&typeof e==="object"&&e[rr]===!0}function Q(e){return e!==null&&typeof e==="object"&&e[ao]===!0}function dr(e){return e!==null&&typeof e==="object"&&Xt in e}function Ne(e){return dr(e)?e[Xt]:e}var In=Symbol("reactive-proxy"),Xt=Symbol("raw"),Fn=Symbol("iterate"),vt=Symbol("items");function oo(e){if(G!==void 0&&Zt(e))e[vt]}var cr={push:!0,pop:!0,shift:!0,unshift:!0,splice:!0,sort:!0,reverse:!0,fill:!0,copyWithin:!0};function hr(e){return function(...t){let n=G;G=void 0,qe++;try{return e.apply(this,t)}finally{if(G=n,--qe===0)nn()}}}function Ha(e){if(e.length===1){Yt(e[0]);return}qe++;try{for(let t=0;t<e.length;t++)Yt(e[t])}finally{if(--qe===0)nn()}}function Zt(e){return e!==null&&typeof e==="object"&&In in e}function Rn(e,t){return typeof e==="boolean"?e:e.has(t)}var Ka=new WeakMap;class so{#t=void 0;#a=void 0;#e;#n;constructor(e,t){this.#e=e,this.#n=t}#o(e){let t=G;if(t===void 0)return;let n=this.#t??=new Map,a=n.get(e);if(a===void 0)a={version:0,subs:en,subSlots:Vn,tracker:void 0,trackedAt:0},n.set(e,a);Xa(t,a)}#s(e,t,n){let a=Ka.get(t);if(a!==void 0){let s=n?a.mutable:a.readonly;if(s!==void 0)return s}else a={},Ka.set(t,a);let o=xt(e,n);if(n)a.mutable=o;else a.readonly=o;return o}get(e,t,n){if(t===Xt||t==="$raw")return e;if(t===In)return!0;if(t===vt){if(this.#e)this.#o(vt);return}let a=Reflect.get(e,t,n);if(this.#e&&typeof a==="function"&&cr[t]===!0)return(this.#a??={})[t]??=hr(a);if(this.#o(t),Q(a)){let o=a.value;if(o!==null&&typeof o==="object")return this.#s(o,a,!0);return o}if(a!==null&&typeof a==="object"&&!Zt(a)&&!Ge(a))return this.#s(a,a,Rn(this.#n,t));return a}set(e,t,n,a){let o=Rn(this.#n,t),s=Reflect.get(e,t,a);if(!o&&Q(s)){if(s.value===null||typeof s.value!=="object")this.#r(t),o=!0}if(!o)throw TypeError(ja("E002","write",t));let r=Ne(n),i=s!==void 0||Object.prototype.hasOwnProperty.call(e,t);if(i&&Object.is(s,r))return!0;let h=this.#e,g=h?e.length:0;Reflect.set(e,t,r,a);let f=this.#t;if(f===void 0)return!0;let y=f.get(t);if(i&&!h){if(y)Yt(y);return!0}let b=[];if(y)b.push(y);if(!i){let u=f.get(Fn);if(u)b.push(u)}if(h){let u=f.get(vt);if(u)b.push(u);let m=e.length;if(t!=="length"&&m!==g){let w=f.get("length");if(w)b.push(w)}else if(t==="length"&&m<g)for(let w=m;w<g;w++){let A=f.get(String(w));if(A)b.push(A)}}if(b.length>0)Ha(b);return!0}#r(e){if(this.#n===!1)this.#n=new Set;if(this.#n instanceof Set)this.#n.add(e)}has(e,t){if(t===In||t===Xt||t==="$raw")return!0;return this.#o(t),Reflect.has(e,t)}ownKeys(e){if(this.#o(Fn),Array.isArray(e))this.#o("length");return Reflect.ownKeys(e)}deleteProperty(e,t){let n=Rn(this.#n,t);if(!n){let r=Reflect.get(e,t);if(Q(r)){if(r.value===null||typeof r.value!=="object")this.#r(t),n=!0}}if(!n)throw TypeError(ja("E003","delete",t));let a=Reflect.has(e,t),o=Reflect.deleteProperty(e,t),s=this.#t;if(a&&o&&s!==void 0){let r=[],i=s.get(t);if(i)r.push(i);let h=s.get(Fn);if(h)r.push(h);if(this.#e){let g=s.get(vt);if(g)r.push(g)}if(r.length>0)Ha(r)}return o}}function xt(e,t=!1){if(t===!1||t instanceof Set&&t.size===0){let o=!1;for(let s in e)if(Q(e[s])){o=!0;break}if(Array.isArray(e)&&!o){for(let s=0;s<e.length;s++)if(Q(e[s])){o=!0;break}}if(!o){if(Array.isArray(e))for(let s=0;s<e.length;s++){let r=e[s];if(r&&typeof r==="object"&&!Q(r)&&!Zt(r)&&!Ge(r))e[s]=xt(r,!1)}else for(let s in e){let r=e[s];if(r&&typeof r==="object"&&!Q(r)&&!Zt(r)&&!Ge(r))e[s]=xt(r,!1)}Object.freeze(e)}}return new Proxy(e,new so(Array.isArray(e),t))}function l(e,...t){if(typeof e==="function")return sr(e);if(lr(e))return qt(e.value,!1);if(e!==null&&typeof e==="object"&&!Q(e)){if(Ge(e))return qt(e,!0);return xt(e,new Set(t))}if(Q(e)){if(typeof e.value==="object"&&e.value!==null&&!Ge(e.value))return xt(e.value,!0);return qt(e.value,!1)}return qt(e,!0)}function ce(e){return typeof e==="function"&&e[eo]===!0}var ro=0;function jn(e,t,n){let a=typeof t==="function",o=a?e:void 0,s=a?t:(C,P)=>e(P),r=a?n:t,i=it(),h={status:"loading",previous:void 0},g=void 0,f=!1,y=l(S(0)),b=(C)=>{h=C,y.value=y.peek()+1},u=(C,P)=>{if(r?.onThrow==="panic"||f){if(Ja(i,C))return;if(P)throw C;queueMicrotask(()=>{throw C});return}b({status:"error",error:C})},m=l(S(0)),w,A;K(()=>{m.value;let C=o?o():void 0;w?.abort(),A?.();let P=new AbortController;if(w=P,h.status!=="loading"||h.previous!==g)b({status:"loading",previous:g});let q;try{q=dt(()=>s(C,P.signal))}catch(O){u(O,!0);return}ro++;let Z=!0,we=()=>{if(Z)Z=!1,ro--};A=we,Promise.resolve(q).then((O)=>{if(we(),w!==P)return;if(Ge(O)){if(f=!0,O.ok)g=O.value,b({status:"ready",data:O.value});else b({status:"error",error:O.error});return}g=O,b({status:"ready",data:O})},(O)=>{if(we(),w!==P)return;u(O,!1)})}),H(()=>{w?.abort(),w=void 0,A?.()});let M=l(()=>(y.value,h));return M.refetch=()=>{m.value=m.peek()+1},M}function me(e,t=document){let n;try{n=t.querySelector(e)}catch(a){return I({kind:"invalid-selector",selector:e,cause:a})}return n!==null?J(n):I({kind:"not-found",selector:e})}function Hn(e,t=document){try{return J(Array.from(t.querySelectorAll(e)))}catch(n){return I({kind:"invalid-selector",selector:e,cause:n})}}function Kn(e,t){let n;try{n=t.closest(e)}catch(a){return I({kind:"invalid-selector",selector:e,cause:a})}return n!==null?J(n):I({kind:"not-found",selector:e})}var Fe=0;var fe="http://www.w3.org/1999/xhtml",k;var an=[];function Ae(e){an.push(e)}function Ee(){an.pop()}function z(){let e=an[an.length-1];if(e!==void 0)return e;if(D!==void 0)D("W103");return document.body}function Zn(e){let t=k!==void 0?k.region(e):null;if(t!==null)return t;let n=z(),a=document.createComment(e),o=document.createComment(`/${e}`);return n.appendChild(a),n.appendChild(o),{start:a,end:o,cursor:void 0}}function ct(e){let t=e.cursor;if(t===void 0)return;if(e.cursor=void 0,k!==void 0)k.leave(t,e.start);else St(e)}function St(e){if(e.cursor!==void 0){if(k!==void 0)return;e.cursor=void 0}let t=e.end.parentNode;if(!t)return;if(t.firstChild===e.start&&t.lastChild===e.end&&t.nodeType===1){if(e.start.nextSibling===e.end)return;t.textContent="",t.appendChild(e.start),t.appendChild(e.end);return}let n=e.start.nextSibling;while(n&&n!==e.end){let a=n.nextSibling;t.removeChild(n),n=a}}function Xn(e,t){let n=document.createDocumentFragment();if(t!==void 0&&t.cursor!==void 0)k?.enter(n,t.cursor);Ae(n);try{return{frag:n,result:_e(e)}}finally{if(Ee(),t!==void 0)ct(t)}}var zn=new Int32Array(0),Bn=new Int32Array(0),Un=new Uint32Array(0),qn=!1;function ur(e,t){let n=t+31>>>5,a=!qn,o,s,r;if(a){if(qn=!0,zn.length<t)zn=new Int32Array(t);if(Bn.length<t)Bn=new Int32Array(t);if(Un.length<n)Un=new Uint32Array(n);o=zn,s=Bn,r=Un,r.fill(0,0,n)}else o=new Int32Array(t),s=new Int32Array(t),r=new Uint32Array(n);try{let i=0;for(let g=0;g<t;g++){let f=e[g];if(f<0)continue;let y=0,b=i;while(y<b){let u=y+b>>>1;if(e[o[u]]<f)y=u+1;else b=u}if(s[g]=y>0?o[y-1]:-1,o[y]=g,y===i)i++}let h=i>0?o[i-1]:-1;while(h>=0)r[h>>>5]|=1<<(h&31),h=s[h];return r}finally{if(a)qn=!1}}function Y(e,t,n){let a=Zn("Show");if(D!==void 0&&!tn(e))D("W107","Show");let o=n===void 0?void 0:t,s=n??t,r=typeof s==="function"?s:s.then,i=typeof s==="function"?void 0:s.else,h=(y)=>o?!!o(y):!!y,g,f=l(()=>{let y=e();return g=y,h(y)});re(()=>{let y=f.value;if(St(a),!y){if(i)a.end.parentNode?.insertBefore(Xn(i,a).frag,a.end);else ct(a);return}let b={last:g,retired:!1};H(()=>{b.retired=!0});let u=l(()=>{if(b.retired)return b.last;let m=e();if(h(m))b.last=m;return b.last});a.end.parentNode?.insertBefore(Xn(()=>r(u),a).frag,a.end)})}var _n=new WeakMap,pr=0;function Jn(e,t,n){if(n)return n(e,t);if(typeof e==="object"&&e!==null){if(!_n.has(e))_n.set(e,pr++);return`_o:${_n.get(e)}`}return`${typeof e}:${e}`}function te(e,t,n){let a=Zn("Each"),o=[],s=new Map,r=0;H(()=>{for(let u of o)Pe(u)});let i=(u)=>{console.warn(ke("W001",`Each got the key "${String(u)}" twice, so the duplicate is rendered unkeyed. Return a unique id from the key function, or remove duplicates.`))},h=(u)=>{let m=u.first;if(m===null)return;let w=m.parentNode;if(w===null)return;let A=u.last;if(m===A){w.removeChild(m);return}let M=m;while(M!==null){let C=M===A?null:M.nextSibling;w.removeChild(M),M=C}},g=(u,m,w)=>{let A=u.first;if(A===null)return;let M=u.last;if(A===M){m.insertBefore(A,w);return}let C=A;while(C!==null){let P=C===M?null:C.nextSibling;m.insertBefore(C,w),C=P}},f=(u,m,w,A,M,C)=>{let P={owned:void 0,parent:C,context:void 0,key:A,item:u,raw:m,first:null,last:null,seenAt:r},q=M.lastChild;lt(P,()=>_e(()=>t(u,w)));let Z=q===null?M.firstChild:q.nextSibling;return P.first=Z,P.last=Z===null?null:M.lastChild,P},y=(u,m,w,A,M,C)=>{let P={owned:void 0,parent:M,context:void 0,key:A,item:u,raw:m,first:null,last:null,seenAt:r},q=document.createDocumentFragment(),Z=C?a.cursor:void 0;if(Z!==void 0)k?.enter(q,Z);Ae(q);try{lt(P,()=>_e(()=>t(u,w)))}finally{Ee()}let we=Z!==void 0?Z.first:null,O=q.firstChild;if(P.first=we??O,O!==null)P.last=q.lastChild;else if(we!==null)P.last=Z!==void 0&&Z.next!==null?Z.next.previousSibling:a.end.previousSibling;let ue=O!==null&&O===q.lastChild?O:O!==null?q:null;return{node:P,pending:ue}};if(D!==void 0&&!tn(()=>(typeof e==="function"?e():e).length))D("W107","Each");re(()=>{let u=typeof e==="function"&&!Array.isArray(e)?e():e;oo(u),_e(()=>b(u))});function b(u){let m=++r,w=it(),A=Ne(u),M=A!==u,C=A.length,P=o.length,q=(d,v,E)=>n?n(v,E):Jn(d,E,void 0),Z=(d,v)=>M&&(n!==void 0||Q(d))?u[v]:d,we=(d,v,E)=>{if(M&&Q(v)){let W=u[E];return Jn(W,E,n)===d.key&&(!n||d.item===W)}if(n)return d.raw===v&&Jn(d.item,E,n)===d.key;if(typeof v==="object"&&v!==null)return d.raw===v;return`${typeof v}:${String(v)}`===d.key},O=(d,v,E)=>{let W=Array(v),V=document.createDocumentFragment();Ae(V);try{for(let oe=0;oe<v;oe++){let se=d+oe,Ve=Ne(A[se]),Tn=M?u[se]:Ve,ot=q(M&&Q(Ve)?Tn:Ve,Tn,se),Va=s.get(ot);if(Va!==void 0&&Va.seenAt===m)i(ot),ot=Symbol();let Ga=f(Tn,Ve,se,ot,V,w);if(W[oe]=Ga,typeof ot!=="symbol")s.set(ot,Ga)}}finally{Ee()}let L=a.end.parentNode;if(L!==null)L.insertBefore(V,E);return W};if(C===0){if(ct(a),P>0){for(let d=0;d<P;d++)Pe(o[d]);St(a),o=[],s.clear()}return}if(P===0){if(a.cursor!==void 0){let d=Array(C),v=Array(C);for(let W=0;W<C;W++){let V=Ne(A[W]),L=M?u[W]:V,oe=q(M&&Q(V)?L:V,L,W),se=s.get(oe);if(se!==void 0&&se.seenAt===m)i(oe),oe=Symbol();let Ve=y(L,V,W,oe,w,!0);if(d[W]=Ve.node,v[W]=Ve.pending,typeof oe!=="symbol")s.set(oe,Ve.node)}ct(a);let E=a.end.parentNode;if(E!==null){let W=a.end;for(let V=0;V<C;V++){let L=v[V];if(L!==null)E.insertBefore(L,W)}}o=d}else ct(a),o=O(0,C,a.end);return}ct(a);let ue=a.end.parentNode,j=0,le=0,_=P-1,pe=C-1;while(j<=_&&le<=pe){let d=o[j],v=Ne(A[le]);if(we(d,v,le)){d.seenAt=m,j++,le++;continue}let E=o[_],W=Ne(A[pe]);if(we(E,W,pe)){E.seenAt=m,_--,pe--;continue}if(j<_&&le<pe&&ue!==null&&d.first!==null&&d.last!==null&&E.first!==null&&E.last!==null&&we(d,W,pe)&&we(E,v,le)){if(d.last.nextSibling===E.first)g(E,ue,d.first);else{let L=E.last.nextSibling;g(E,ue,d.first),g(d,ue,L)}o[j]=E,o[_]=d,d.seenAt=m,E.seenAt=m,j++,le++,_--,pe--;continue}break}if(j>_&&le>pe)return;if(le>pe){for(let d=j;d<=_;d++){let v=o[d];if(Pe(v),h(v),s.get(v.key)===v)s.delete(v.key)}o.splice(j,_-j+1);return}if(j>_){let d=j<P?o[j].first??a.end:a.end;o.splice(j,0,...O(le,pe-le+1,d));return}let $a=_-j+1,ve=pe-le+1,Ie=Array(ve),Be=Array(ve),Kt=new Int32Array(ve),Sn=0,Ia=new Map;for(let d=0;d<$a;d++)Ia.set(o[j+d],d);for(let d=0;d<ve;d++){let v=le+d,E=Ne(A[v]),W=Z(E,v),V=q(M&&Q(E)?W:E,W,v),L=s.get(V);if(L!==void 0&&L.seenAt===m){i(V);let se=y(M?u[v]:E,E,v,Symbol(),w,!1);Ie[d]=se.node,Be[d]=se.pending,Kt[d]=-1;continue}let oe=L!==void 0?Ia.get(L):void 0;if(L!==void 0&&oe!==void 0&&(!n||L.raw===E))L.seenAt=m,Ie[d]=L,Be[d]=null,Kt[d]=oe,Sn++;else{let se=y(M?u[v]:E,E,v,V,w,!1);Ie[d]=se.node,Be[d]=se.pending,Kt[d]=-1,s.set(V,se.node)}}if(Sn===0&&j===0&&_===P-1){for(let d=0;d<P;d++)Pe(o[d]);if(St(a),s.clear(),ue!==null){let d=document.createDocumentFragment();for(let v=0;v<ve;v++){let E=Be[v];if(E!==null)d.appendChild(E)}ue.insertBefore(d,a.end)}for(let d=0;d<ve;d++){let v=Ie[d];if(typeof v.key!=="symbol")s.set(v.key,v)}o=Ie;return}for(let d=0;d<$a;d++){let v=o[j+d];if(v.seenAt===m)continue;if(Pe(v),h(v),s.get(v.key)===v)s.delete(v.key)}for(let d=0;d<ve;d++){let v=Ie[d];if(Be[d]!==null&&typeof v.key!=="symbol")s.set(v.key,v)}if(ue!==null){let d=_+1<P?o[_+1].first??a.end:a.end;if(Sn===0){let v=document.createDocumentFragment();for(let E=0;E<ve;E++){let W=Be[E];if(W!==null)v.appendChild(W)}ue.insertBefore(v,d)}else{let v=ur(Kt,ve),E=d;for(let W=ve-1;W>=0;W--){let V=Ie[W],L=Be[W];if(L!==null)ue.insertBefore(L,E);else if((v[W>>>5]&1<<(W&31))===0)g(V,ue,E);if(V.first!==null)E=V.first}}}let zt=Array(C);for(let d=0;d<j;d++)zt[d]=o[d];for(let d=0;d<ve;d++)zt[j+d]=Ie[d];for(let d=_+1;d<P;d++)zt[pe+1+(d-(_+1))]=o[d];o=zt}}var Yn=Object.prototype.hasOwnProperty;function on(e){let t=e===""?NaN:Number(e);return Number.isNaN(t)?void 0:t}function mr(e){let t=on(e);if(t!==void 0)return[t,t,!1,!1];let n=e.match(/^(?:([[(])?(.+?)\.\.(.+?)([\])])?|([<>])(=?)(.+))$/);if(!n)return;if(n[5]){let s=on(n[7]);if(s===void 0)return;let r=!n[6];return n[5]==="<"?[-1/0,s,!1,r]:[s,1/0,r,!1]}let a=on(n[2]),o=on(n[3]);return a===void 0||o===void 0?void 0:[a,o,n[1]==="(",n[4]===")"]}function fr(e){let t,n=Yn.call(e,"_")?e._:void 0;return(a)=>{let o=String(a);if(Yn.call(e,o))return e[o];if(typeof a==="number"){if(!t){t=[];for(let s in e){let r=s!=="_"&&Yn.call(e,s)?mr(s):void 0;if(r)t.push([r,e[s]])}}for(let s=0;s<t.length;s++){let[r,i,h,g]=t[s][0];if((h?a>r:a>=r)&&(g?a<i:a<=i))return t[s][1]}}if(n)return n;throw TypeError(ke("E004",`Match has no case for "${o}" and no "_" default. List every value of the matched type, or add _: () => ... for the rest.`))}}function ne(e,t,n){let a=Zn("Match"),o=n!==void 0,s=o?n:t,r=t,i=fr(s),h,g=l(S(0)),f=typeof e==="function"?e:()=>e.value,y,b;if(D!==void 0&&!tn(f))D("W107","Match");let u=l(()=>{let m=f();y=m;let w=o&&m!=null?m[r]:m,A=i(w);if(b?.handler===A)b.last=m;return A});return re(()=>{St(a);let m=u.value,w={handler:m,last:y,retired:!1};b=w,H(()=>{w.retired=!0});let A=l(()=>{if(w.retired)return w.last;let C=f();return u.value===m?C:w.last}),M=Xn(()=>m(A),a);h=M.result,g.value=g.peek()+1,a.end.parentNode?.insertBefore(M.frag,a.end)}),l(()=>(g.value,h))}var gr=new Set(["click","dblclick","input","change","keydown","keyup","keypress","mousedown","mouseup","mouseover","mouseout","mousemove","touchstart","touchend","touchmove","focusin","focusout","submit"]),lo=Symbol("fia.click"),Qn=Symbol("fia.handlers"),io=new Set;function yr(e){let t=e.type,n=t==="click",a=e.composedPath(),o=!1;try{for(let s=0;s<a.length;s++){let r=a[s];if(!(r instanceof Element))continue;let i=r,h=n?i[lo]:i[Qn]?.[t];if(!h)continue;if(Object.defineProperty(e,"currentTarget",{configurable:!0,value:r}),o=!0,h(e),e.cancelBubble)break}}finally{if(o)delete e.currentTarget}}function sn(e,t,n){if(Fe)return;if(gr.has(t)){if(!io.has(t))document.addEventListener(t,yr,{capture:!1,passive:!1}),io.add(t);let a=e;if(t==="click")a[lo]=n;else{let o=a[Qn];if(!o)o={},a[Qn]=o;o[t]=n}}else e.addEventListener(t,n)}function br(e,t){if(Fe)return;let n=it(),a=!1;if(n)H(()=>a=!0);let o=()=>{if(a)return;a=!0;let s=()=>{for(let r of t){let i=r();if(typeof i==="function")H(i)}};if(n)lt(n,()=>dt(s));else dt(s)};queueMicrotask(()=>{if(a)return;if(e.isConnected)o();else requestAnimationFrame(o)})}var je=void 0,wr=(e)=>{if(je===null)je=[e];else if(je!==void 0)je.push(e)};function He(e,t,n=e){let a=je;je=null,Ae(n);let o;try{t(e,wr),o=je}finally{je=a,Ee()}if(o!==null)br(e,o)}function ge(e){return(t,n)=>{let a=k!==void 0?k.claim(e,fe):null,o=a??document.createElement(e),s,r;if(t===void 0);else if(be(t))r=t;else if(ie(t)){if(s=t,n!==void 0)r=n}if(s)ye(o,s);if(r)He(o,r);if(a===null)z().appendChild(o);else k?.close(o);return o}}function R(e){return(t,n,a)=>{let o=k!==void 0?k.claim(e,fe):null,s=o??document.createElement(e),r,i,h;if(t===void 0);else if(ht(t)){if(r=t,n===void 0);else if(be(n))h=n;else if(ie(n)){if(i=n,a!==void 0)h=a}}else if(be(t))h=t;else if(ie(t)){if(i=t,n!==void 0&&be(n))h=n}if(r!==void 0)ut(s,r);if(i)ye(s,i);if(h)He(s,h);if(o===null)z().appendChild(s);else k?.close(s);return s}}function ea(e){return(t,n,a)=>{let o=k!==void 0?k.claim(e,fe):null,s=o??document.createElement(e),r,i,h,g;if(t===void 0);else if(ht(t)){r=t;let f=a;if(typeof n==="function")f=n;else if(ie(n))h=n;if(f!==void 0)if(co(f)){if(D!==void 0)D("W105");g=f}else i=f}else if(be(t))g=t;else if(ie(t)){if(h=t,n!==void 0&&be(n))g=n}if(r!==void 0)ut(s,r);if(h)ye(s,h);if(i)sn(s,"click",i);if(g)He(s,g);if(o===null)z().appendChild(s);else k?.close(s);return s}}function ta(e){return(t)=>{let n=k!==void 0?k.claim(e,fe):null,a=n??document.createElement(e);if(t)ye(a,t);if(n===null)z().appendChild(a);else k?.close(a);return a}}function ho(){return(e,t,n)=>{let a=k!==void 0?k.claim("img",fe):null,o=a??document.createElement("img"),s,r,i;if(e===void 0);else if(typeof e==="string"){if(s=e,t===void 0);else if(typeof t==="string"){if(r=t,n!==void 0)i=n}else if(ie(t))i=t}else if(ie(e))i=e;if(s!==void 0){if(a!==null)k?.attr(o,"src");o.src=s}if(r!==void 0){if(a!==null)k?.attr(o,"alt");o.alt=r}if(i)ye(o,i);if(a===null)z().appendChild(o);else k?.close(o);return o}}function uo(){return(e,t,n)=>{let a=k!==void 0?k.claim("a",fe):null,o=a??document.createElement("a"),s,r,i,h;if(e===void 0);else if(typeof e==="string"){if(s=e,t===void 0);else if(ht(t)){if(r=t,n!==void 0)i=n}else if(ie(t))i=t}else if(be(e))h=e;else if(ie(e)){if(i=e,t!==void 0&&be(t))h=t}if(s!==void 0){if(a!==null)k?.attr(o,"href");o.href=s}if(r!==void 0)ut(o,r);if(i)ye(o,i);if(h)He(o,h);if(a===null)z().appendChild(o);else k?.close(o);return o}}function ht(e){return typeof e==="string"||typeof e==="number"||ce(e)}function co(e){return typeof e==="function"&&!ce(e)&&e.length>=2}var vr={className:"class",htmlFor:"for",httpEquiv:"http-equiv",acceptCharset:"accept-charset",accessKey:"accesskey",autoCapitalize:"autocapitalize",autoComplete:"autocomplete",autoFocus:"autofocus",autoPlay:"autoplay",colSpan:"colspan",contentEditable:"contenteditable",crossOrigin:"crossorigin",dateTime:"datetime",defaultChecked:"checked",defaultValue:"value",encType:"enctype",enterKeyHint:"enterkeyhint",fetchPriority:"fetchpriority",formAction:"formaction",formEnctype:"formenctype",formMethod:"formmethod",formNoValidate:"formnovalidate",formTarget:"formtarget",hrefLang:"hreflang",imageSizes:"imagesizes",imageSrcset:"imagesrcset",inputMode:"inputmode",isMap:"ismap",maxLength:"maxlength",minLength:"minlength",noModule:"nomodule",noValidate:"novalidate",playsInline:"playsinline",readOnly:"readonly",referrerPolicy:"referrerpolicy",rowSpan:"rowspan",srcDoc:"srcdoc",srcLang:"srclang",srcSet:"srcset",tabIndex:"tabindex",useMap:"usemap",itemScope:"itemscope",itemType:"itemtype",itemId:"itemid",itemProp:"itemprop",itemRef:"itemref",popoverTarget:"popovertarget",popoverTargetAction:"popovertargetaction",shadowRootMode:"shadowrootmode",shadowRootDelegatesFocus:"shadowrootdelegatesfocus",shadowRootClonable:"shadowrootclonable",shadowRootCustomElementRegistry:"shadowrootcustomelementregistry",shadowRootSerializable:"shadowrootserializable",controlsList:"controlslist",disablePictureInPicture:"disablepictureinpicture",disableRemotePlayback:"disableremoteplayback",allowFullscreen:"allowfullscreen",attributionSrc:"attributionsrc",elementTiming:"elementtiming"},kr={value:!0,checked:!0,selected:!0,muted:!0,currentTime:!0,volume:!0,indeterminate:!0,defaultValue:!0,defaultChecked:!0,textContent:!0,innerText:!0};function xr(e){return kr[e]===!0}function Sr(e,t,n){switch(t){case"value":if("value"in e){let a=String(n??"");if(Fe&&"defaultValue"in e)e.defaultValue=a;if(k!==void 0&&k.keep(e,"value"))break;e.value=a}break;case"checked":if("checked"in e){if(Fe)e.defaultChecked=Boolean(n);if(k!==void 0&&k.keep(e,"checked"))break;e.checked=Boolean(n)}break;case"selected":if("selected"in e){if(Fe)e.toggleAttribute("selected",Boolean(n));e.selected=Boolean(n)}break;case"muted":if("muted"in e)e.muted=Boolean(n);break;case"currentTime":if("currentTime"in e)e.currentTime=Number(n??0);break;case"volume":if("volume"in e)e.volume=Number(n??1);break;case"indeterminate":if("indeterminate"in e)e.indeterminate=Boolean(n);break;case"defaultValue":if("defaultValue"in e)e.defaultValue=String(n??"");break;case"defaultChecked":if("defaultChecked"in e)e.defaultChecked=Boolean(n);break;case"textContent":rn(e,String(n??""));break;case"innerText":{let a=String(n??"");if(k===void 0||!k.text(e,a))e.innerText=a;break}}}var Tr=new Set(["draggable","spellcheck"]);function po(e){let t=vr[e];if(t!==void 0)return t;if(e.length>4&&e.startsWith("aria")){let n=e.charCodeAt(4);if(n>=65&&n<=90)return"aria-"+e.slice(4).toLowerCase()}return e}function na(e,t,n){if(k!==void 0)k.attr(e,t==="className"||t==="classList"?"class":po(t));if(t==="class"||t==="className"||t==="classList")go(e,n);else if(t==="style")Wr(e,n);else if(xr(t))Sr(e,t,n);else{let a=po(t);if(n===null||n===void 0)e.removeAttribute(a);else if(typeof n==="boolean")if(Tr.has(a)||a.startsWith("aria-"))e.setAttribute(a,String(n));else if(n)e.setAttribute(a,"");else e.removeAttribute(a);else e.setAttribute(a,String(n))}}function ye(e,t){for(let n in t){let a=t[n];if(a===null||a===void 0)continue;if(typeof a!=="function")na(e,n,a);else if(n.length>2&&n.charCodeAt(0)===111&&n.charCodeAt(1)===110){let o=n.slice(2).toLowerCase();sn(e,o,a)}else if(ce(a))if(n==="textContent")re(()=>rn(e,String(a.value??"")));else if(n==="class"||n==="className")Ar(e,a);else re(()=>na(e,n,a.value));else na(e,n,a)}}function Ar(e,t){let n="",a=!0;re(()=>{let o=t.value;if(a&&k!==void 0)a=!1,k.attr(e,"class"),n=e.className;if(o===null||o===void 0||o===!1){if(n!==""||e.hasAttribute("class"))n="",e.removeAttribute("class");return}if(typeof o==="object"){go(e,o),n=e.className;return}let s=o?String(o):"";if(s!==n)if(n=s,s==="")e.removeAttribute("class");else e.className=s})}function go(e,t){if(t===null||t===void 0||t===!1)e.removeAttribute("class");else if(typeof t==="string"){if(t!==""||e.hasAttribute("class"))e.className=t}else if(Array.isArray(t))e.className=t.filter(Boolean).join(" ");else if(typeof t==="object"&&t!==null){let n=!1;for(let o in t)if(ce(t[o])){n=!0;break}let a=()=>{let o=[];for(let s in t){let r=t[s];if(ce(r)?r.value:r)o.push(s)}e.className=o.join(" ")};if(n)re(a);else a()}}function Er(e){return typeof e==="object"&&e!==null&&"type"in e&&typeof e.type==="string"}function aa(e){switch(e.type){case"rgb":return e.a!==void 0?`rgba(${e.r}, ${e.g}, ${e.b}, ${e.a})`:`rgb(${e.r}, ${e.g}, ${e.b})`;case"hsl":return e.a!==void 0?`hsla(${e.h}, ${e.s}%, ${e.l}%, ${e.a})`:`hsl(${e.h}, ${e.s}%, ${e.l}%)`;case"hwb":return e.a!==void 0?`hwb(${e.h} ${e.w}% ${e.b}% / ${e.a})`:`hwb(${e.h} ${e.w}% ${e.b}%)`;case"oklch":return e.a!==void 0?`oklch(${e.l}% ${e.c} ${e.h} / ${e.a})`:`oklch(${e.l}% ${e.c} ${e.h})`;case"lab":return e.alpha!==void 0?`lab(${e.l}% ${e.a} ${e.b} / ${e.alpha})`:`lab(${e.l}% ${e.a} ${e.b})`;case"lch":return e.alpha!==void 0?`lch(${e.l}% ${e.c} ${e.h} / ${e.alpha})`:`lch(${e.l}% ${e.c} ${e.h})`;case"oklab":return e.alpha!==void 0?`oklab(${e.l}% ${e.a} ${e.b} / ${e.alpha})`:`oklab(${e.l}% ${e.a} ${e.b})`;case"hex":return e.value;case"color":{let t=e.components.join(" ");return e.alpha!==void 0?`color(${e.space} ${t} / ${e.alpha})`:`color(${e.space} ${t})`}case"color-mix":{let t=typeof e.color1==="object"?aa(e.color1):e.color1,n=typeof e.color2==="object"?aa(e.color2):e.color2,a=e.percentage1!==void 0?`${e.percentage1}%`:"",o=e.percentage2!==void 0?`${e.percentage2}%`:"";return`color-mix(${e.method}, ${t} ${a}, ${n} ${o})`}}}var Mr=new Set(["animationIterationCount","aspectRatio","borderImageOutset","borderImageSlice","borderImageWidth","columnCount","flex","flexGrow","flexShrink","fontSizeAdjust","fontWeight","gridArea","gridColumn","gridColumnEnd","gridColumnStart","gridRow","gridRowEnd","gridRowStart","lineClamp","lineHeight","opacity","order","orphans","scale","tabSize","webkitLineClamp","widows","zIndex","zoom","fillOpacity","floodOpacity","stopOpacity","strokeDasharray","strokeDashoffset","strokeMiterlimit","strokeOpacity"]);function Cr(e){if(e.startsWith("--"))return e;let t=e.replace(/([A-Z])/g,"-$1").toLowerCase();return/^(webkit|moz|ms|o)[A-Z]/.test(e)?`-${t}`:t}function mo(e,t){if(t===null||t===void 0)return"";if(typeof t==="number")return Mr.has(e)||e.startsWith("--")?String(t):`${t}px`;if(Er(t))return aa(t);return String(t)}function fo(e,t,n){if(t.startsWith("--")){e.setProperty(t,n);return}if(/^(webkit|moz|ms|o)[A-Z]/.test(t)){e.setProperty(Cr(t),n);return}try{e[t]=n}catch{e.setProperty(t,n)}}function Wr(e,t){if(typeof t==="string")e.setAttribute("style",t);else if(typeof t==="object"&&t!==null){let n=!1;for(let a in t)if(ce(t[a])){n=!0;break}if(n)re(()=>{for(let a in t){let o=t[a],s=ce(o)?o.value:o;fo(e.style,a,mo(a,s))}});else for(let a in t){let o=t[a];fo(e.style,a,mo(a,o))}}}function rn(e,t){if(k!==void 0&&k.text(e,t))return;let n=e.firstChild;if(n!==null&&n===e.lastChild&&n.nodeType===3)n.nodeValue=t;else e.textContent=t}function ut(e,t){if(ce(t))re(()=>rn(e,String(t.value)));else rn(e,String(t))}function ie(e){return typeof e==="object"&&e!==null&&!ce(e)&&!Array.isArray(e)}function be(e){return typeof e==="function"&&!ce(e)}var F=uo(),yo=ho(),T=ea("button"),bo=ea("summary");var X=R("h1"),he=R("h2"),Je=R("h3"),wo=R("h4");var p=R("p"),c=R("div"),ln=R("article"),ae=R("section"),vo=R("aside"),ko=R("header"),oa=R("footer"),dn=R("main"),xo=R("blockquote");var Tt=R("pre");var x=R("span"),pt=R("strong");var Ye=R("code");var Xe=R("kbd");var So=R("caption"),At=R("td"),mt=R("th"),N=R("li");var B=ta("input");var To=ta("hr");var U=ge("ul"),ft=ge("ol");var cn=ge("table"),hn=ge("tbody"),un=ge("thead");var gt=ge("tr");var Ke=ge("form");var Ao=ge("details"),Eo=ge("dialog"),pn=ge("nav");var Mo=ge("iframe");var Co=R("textarea");function Pr(e,t){let n=me(e);if(!n.ok)return I(n.error.kind==="invalid-selector"?wt("E101",`${t}() got an invalid selector "${e}". Pass a valid CSS selector or an HTMLElement.`,n.error.cause):wt("E101",`${t}() found no element for "${e}". Check the selector, and call ${t}() after the element exists.`));if(!(n.value instanceof HTMLElement))return I(wt("E102",`${t}() needs an HTMLElement, not an SVG or text node.`));return J(n.value)}function Fr(e,t){if(!e)throw Error(ke("E101",`${t}() found no element for "${String(e)}". Check the selector, and call ${t}() after the element exists.`));if(!(e instanceof HTMLElement))throw Error(ke("E102",`${t}() needs an HTMLElement, not an SVG or text node.`));return e}function Wo(e,t){return Dn((n)=>{Ae(e);let a;try{a=t()}finally{Ee()}if(a.parentNode!==e)e.appendChild(a);let o=!0;return()=>{if(!o)return;o=!1,n(),a.remove()}})}function Po(e,t=document.body){if(typeof t==="string"){let a=Pr(t,"mount");if(!a.ok)return a;return a.value.innerHTML="",J(Wo(a.value,e))}let n=Fr(t,"mount");return n.innerHTML="",Wo(n,e)}var mn="http://www.w3.org/2000/svg",Rr="http://www.w3.org/1999/xlink",Lr={fillOpacity:"fill-opacity",fillRule:"fill-rule",strokeOpacity:"stroke-opacity",strokeWidth:"stroke-width",strokeLinecap:"stroke-linecap",strokeLinejoin:"stroke-linejoin",strokeDasharray:"stroke-dasharray",strokeDashoffset:"stroke-dashoffset",strokeMiterlimit:"stroke-miterlimit",clipPath:"clip-path",clipRule:"clip-rule",colorInterpolation:"color-interpolation",colorInterpolationFilters:"color-interpolation-filters",fontFamily:"font-family",fontSize:"font-size",fontStyle:"font-style",fontWeight:"font-weight",fontVariant:"font-variant",fontStretch:"font-stretch",textAnchor:"text-anchor",dominantBaseline:"dominant-baseline",letterSpacing:"letter-spacing",wordSpacing:"word-spacing",textDecoration:"text-decoration",shapeRendering:"shape-rendering",textRendering:"text-rendering",imageRendering:"image-rendering",pointerEvents:"pointer-events",transformOrigin:"transform-origin",vectorEffect:"vector-effect",markerStart:"marker-start",markerMid:"marker-mid",markerEnd:"marker-end",stopColor:"stop-color",stopOpacity:"stop-opacity",floodColor:"flood-color",floodOpacity:"flood-opacity",lightingColor:"lighting-color"},$r=Lr,Ir={begin:"beginEvent",end:"endEvent",repeat:"repeatEvent"};function Fo(e,t){for(let[n,a]of Object.entries(t)){if(n.startsWith("on")&&typeof a==="function"){let r=n.slice(2).toLowerCase();e.addEventListener(Ir[r]??r,a);continue}let o=$r[n]??(/^aria[A-Z]/.test(n)?`aria-${n.slice(4).toLowerCase()}`:n),s=(r)=>{if(r===null||r===void 0)e.removeAttribute(o);else e.setAttributeNS(n.startsWith("xlink:")?Rr:null,o,String(r))};if(ce(a))re(()=>s(a.value));else s(a)}}function Vr(e,t,n){let a=[],o={appendChild:(s)=>(a.push(s),s)};if(n)k?.share(o,e);Ae(o);try{t()}finally{Ee()}for(let s of a)e.appendChild(s)}function Gr(e){return(t,n)=>{let a=k!==void 0?k.claim(e,mn):null,o=a??document.createElementNS(mn,e),s=null,r=null;if(typeof t==="function")r=t;else if(t){if(s=t,typeof n==="function")r=n}if(s)Fo(o,s);if(r)Vr(o,r,a!==null);if(a===null)z().appendChild(o);else k?.close(o);return o}}function Or(e){return(t)=>{let n=k!==void 0?k.claim(e,mn):null,a=n??document.createElementNS(mn,e);if(t)Fo(a,t);if(n===null)z().appendChild(a);else k?.close(a);return a}}var sa=Gr("svg");var ra=Or("path");var Dr=new Set(["const","let","var","import","from","export","default","function","return","if","else","for","while","do","switch","case","break","continue","new","delete","typeof","instanceof","class","extends","implements","interface","type","enum","async","await","yield","throw","try","catch","finally","true","false","null","undefined","void","this","super","of","in","as","keyof","readonly","declare","satisfies","infer","is"]),Nr=new Set(["string","number","boolean","object","any","never","unknown","bigint","symbol"]),jr=/\/\/[^\n]*|\/\*[\s\S]*?\*\/|`(?:[^`\\]|\\[\s\S])*`|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\b\d[\d_]*(?:\.\d+)?\b|[A-Za-z_$][\w$]*|=>|[{}()[\];,.<>:?|&=+\-*/%!~^@]|\s+|./g;function Hr(e){let t=e.match(jr)??[],n=[];for(let a=0;a<t.length;a++){let o=t[a],s="";if(o.startsWith("//")||o.startsWith("/*"))s="c";else if(o[0]==='"'||o[0]==="'"||o[0]==="`")s="s";else if(/^\d/.test(o))s="n";else if(/^[A-Za-z_$]/.test(o)){let r=a+1;while(r<t.length&&/^\s+$/.test(t[r]))r++;let i=t[r],h=t[a-1];if(Dr.has(o)&&h!==".")s="k";else if(Nr.has(o))s="t";else if(i==="("||i==="<"&&/^[a-z$]/.test(o)&&t[r+2]!=="=")s="f";else if(/^[A-Z]/.test(o))s="t"}else if(!/^\s/.test(o))s="o";n.push({text:o,cls:s})}return n}function Kr(e){let t=[];for(let n of e.split(/(\n)/)){if(n===`
`){t.push({text:n,cls:""});continue}let a=/^(\s*)(#.*)$/.exec(n);if(a){t.push({text:a[1],cls:""},{text:a[2],cls:"c"});continue}let o=n.match(/"[^"]*"|'[^']*'|\s+|[^\s"']+/g)??[],s=!0;for(let r of o)if(/^\s+$/.test(r))t.push({text:r,cls:""});else t.push({text:r,cls:s?"f":r[0]==='"'||r[0]==="'"?"s":r.startsWith("-")?"k":""}),s=!1}return t}function Ro(e,t){if(["ts","typescript","js","javascript","tsx","jsx","vue","json"].includes(t))return Hr(e);if(["bash","sh","shell","console"].includes(t))return Kr(e);return[{text:e,cls:""}]}var $o=/^(\s*)(`{3,}|~{3,})\s*([\w+-]*)\s*(.*)$/,Io=/^(#{1,4})\s+(.*?)\s*(?:\{#([\w$-]+)\})?\s*$/,fn=/^(\s*)([-*]|\d+\.)\s+(.*)$/,Lo=/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/,Vo=/^:::demo\s+([\w-]+)\s*$/,Go=/^\s*(-{3,}|\*{3,}|_{3,})\s*$/;function zr(e){return xe(e).toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu,"").trim().replace(/\s+/g,"-").replace(/-+/g,"-")}function xe(e){return e.replace(/`([^`]*)`/g,"$1").replace(/\[([^\]]*)\]\([^)]*\)/g,"$1").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/(^|[^\w*])\*([^*\s][^*]*)\*/g,"$1$2")}var la=(e)=>e.length-e.trimStart().length;function Oo(e){return $o.test(e)||Io.test(e)||fn.test(e)||Go.test(e)||Vo.test(e)||/^\s*>/.test(e)}function ia(e){let t=e.trim();if(t.startsWith("|"))t=t.slice(1);if(t.endsWith("|")&&!t.endsWith("\\|"))t=t.slice(0,-1);let n=[],a="",o=!1;for(let s=0;s<t.length;s++){let r=t[s];if(r==="`")o=!o;if(r==="\\"&&t[s+1]==="|"){a+="|",s++;continue}if(r==="|"&&!o){n.push(a.trim()),a="";continue}a+=r}return n.push(a.trim()),n}function Do(e){let t=new Map,n=(a)=>{let o=t.get(a)??0;return t.set(a,o+1),o===0?a:`${a}-${o}`};return da(e.replace(/\r\n?/g,`
`).split(`
`),0,n)}function da(e,t,n){let a=[],o=0;while(o<e.length){let s=e[o];if(!s.trim()||/^<!--.*-->$/.test(s)){o++;continue}let r=$o.exec(s);if(r){let y=r[1].length,b=r[2],u=o,m=[];o++;while(o<e.length&&!e[o].trimStart().startsWith(b)){let w=e[o];m.push(w.slice(Math.min(y,la(w)))),o++}o++,a.push({type:"code",lang:r[3].toLowerCase(),meta:r[4].trim(),code:m.join(`
`),line:t+u+1});continue}let i=Io.exec(s);if(i){let y=i[2];a.push({type:"heading",level:i[1].length,text:y,id:n(i[3]??zr(y))}),o++;continue}if(Go.test(s)){a.push({type:"hr"}),o++;continue}let h=Vo.exec(s);if(h){a.push({type:"demo",name:h[1]}),o++;continue}if(/^\s*>/.test(s)){let y=o,b=[];while(o<e.length&&/^\s*>/.test(e[o]))b.push(e[o].replace(/^\s*> ?/,"")),o++;let u=null,m=/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/i.exec(b[0]??"");if(m)u=m[1].toLowerCase(),b.shift();a.push({type:"quote",callout:u,blocks:da(b,t+y+(m?1:0),n)});continue}if(s.includes("|")&&o+1<e.length&&Lo.test(e[o+1])){let y=ia(s),b=ia(e[o+1]).map((m)=>m.startsWith(":")&&m.endsWith(":")?"center":m.endsWith(":")?"right":m.startsWith(":")?"left":"");o+=2;let u=[];while(o<e.length&&e[o].includes("|")&&e[o].trim())u.push(ia(e[o])),o++;a.push({type:"table",head:y,align:b,rows:u});continue}if(fn.exec(s)){o=Br(e,o,t,n,a);continue}let f=[s.trim()];o++;while(o<e.length&&e[o].trim()&&!Oo(e[o])&&!(e[o].includes("|")&&o+1<e.length&&Lo.test(e[o+1])))f.push(e[o].trim()),o++;a.push({type:"paragraph",text:f.join(" ")})}return a}function Br(e,t,n,a,o){let s=fn.exec(e[t]),r=s[1].length,i=/\d/.test(s[2]),h=[];while(t<e.length){let g=fn.exec(e[t]);if(!g||g[1].length!==r||/\d/.test(g[2])!==i)break;let f=r+g[2].length+1,y=t,b=[g[3]];t++;while(t<e.length){let u=e[t];if(!u.trim()){let w=t;while(w<e.length&&!e[w].trim())w++;if(w<e.length&&la(e[w])>=f){for(;t<w;t++)b.push("");continue}break}let m=la(u);if(m>=f)b.push(u.slice(f));else if(m>r)b.push(u.slice(m));else if(!Oo(u))b.push(u.trim());else break;t++}h.push(da(b,n+y,a))}return o.push({type:"list",ordered:i,start:i?parseInt(s[2],10):1,items:h}),t}var Ur=/(`+)([\s\S]*?[^`]|[^`])\1(?!`)|\*\*([\s\S]+?)\*\*|(?<![\w*])\*(?!\s)([^*]+?)\*(?![\w*])|\[([^\]]+)\]\(([^)\s]+)\)/g;function Et(e){let t=[],n=0,a=new RegExp(Ur.source,"g");for(let o=a.exec(e);o;o=a.exec(e)){if(o.index>n)t.push({type:"text",text:e.slice(n,o.index)});if(o[1])t.push({type:"code",text:o[2].replace(/^ (.*) $/,"$1")});else if(o[3]!==void 0)t.push({type:"strong",children:Et(o[3])});else if(o[4]!==void 0)t.push({type:"em",children:Et(o[4])});else t.push({type:"link",href:o[6],children:Et(o[5])});n=a.lastIndex}if(n<e.length)t.push({type:"text",text:e.slice(n)});return t}var qr=new Set(["ts","typescript"]);function _r(e){let t=e.trim();return t.startsWith("// @ts-expect-error")||/\/\/\s*@hide\s*$/.test(t)}function Mt(e,t="ts"){if(!qr.has(t))return e;return e.split(`
`).filter((n)=>!_r(n)).join(`
`)}var No,jo=new WeakMap;function Jr(e){let t=e.scrollWidth>e.clientWidth||e.scrollHeight>e.clientHeight;if(t===e.hasAttribute("tabindex"))return;if(t)e.tabIndex=0,e.setAttribute("role","group"),e.setAttribute("aria-label",jo.get(e)??"");else for(let n of["tabindex","role","aria-label"])e.removeAttribute(n)}function Ct(e,t){if(typeof ResizeObserver>"u")return;jo.set(e,t),No??=new ResizeObserver((n)=>{for(let{target:a}of n)Jr(a)}),No.observe(e)}var Ho={ts:"TypeScript",typescript:"TypeScript",js:"JavaScript",bash:"Terminal",sh:"Terminal",html:"HTML",json:"JSON",text:"Text"};function ca(e,t="Copy"){let n=l(S(!1));return T({type:"button",class:"copy",textContent:l(()=>n.value?"Copied":t),onclick:()=>{navigator.clipboard?.writeText(typeof e==="function"?e():e).then(()=>{n.value=!0,setTimeout(()=>n.value=!1,1500)})}})}function yt(e,t,n){for(let a of Ro(t,n))if(!a.cls)e.append(a.text);else{let o=document.createElement("span");o.className=`tok-${a.cls}`,o.textContent=a.text,e.append(o)}}function gn(e,t,n){let a=Mt(e,t).replace(/\n+$/,"");return c({class:"code"},()=>{c({class:"code-head"},()=>{x({class:"code-lang",textContent:n??Ho[t]??t??""}),ca(a)}),Tt((o)=>{let s=document.createElement("code");yt(s,a,t),o.append(s),Ct(o,`${n??Ho[t]??"Code"} sample`)})})}function Ko(e){return Tt({class:"code-lines"},(t)=>{Ct(t,"Code sample"),Ye(()=>{for(let n of e.trimEnd().split(`
`))x({class:"line"},(a)=>yt(a,`${n}
`,"ts"))})})}var Yr=(e)=>document.execCommand("insertText",!1,e);function zo(e){return c({class:"code-lines editor"},()=>{Ye({ariaHidden:!0},(t)=>{K(()=>{let n=e.text.value.split(`
`).map((a)=>{let o=document.createElement("span");return o.className="line",yt(o,`${a}
`,"ts"),o});t.replaceChildren(...n)})}),Co({ariaLabel:e.label,ariaKeyShortcuts:"Control+Enter Meta+Enter",value:e.text,spellcheck:!1,autocomplete:"off",autoCapitalize:"off",oninput:(t)=>e.text.value=t.currentTarget.value,onkeydown:(t)=>{if(t.key!=="Enter"||t.isComposing)return;if(t.ctrlKey||t.metaKey){t.preventDefault(),e.onrun();return}let{value:n,selectionStart:a}=t.currentTarget,o=/^ */.exec(n.slice(n.lastIndexOf(`
`,a-1)+1,a))?.[0]??"";if(o&&Yr(`
${o}`))t.preventDefault()}})})}function Wt(){return c({class:"live count"},()=>{let e=l(S(0));p(e),T("Add one",()=>e.value++)})}function Pt(){return c({class:"live"},()=>{function e(t){let n=l(S(0)),a=l(()=>`${t.name}: ${n.value}`);return T(a,()=>n.value++)}p("Tea or coffee?"),e({name:"Tea"}),e({name:"Coffee"})})}function Ft(){return c({class:"live"},()=>{let e=l(S("Hello")),t=l(()=>40-e.value.length);B({type:"text",ariaLabel:"Message",maxLength:40,value:e,oninput:(n)=>e.value=n.currentTarget.value}),p(l(()=>`${t.value} characters left`))})}function Rt(){return c({class:"live"},()=>{let t=l({planets:["Venus","Earth","Mars"]},"planets");ft(()=>{te(()=>t.planets,(n)=>N(n))}),T("Reverse",()=>{t.planets=[...t.planets].reverse()})})}function Lt(){return c({class:"live"},()=>{let e=l(S(0)),t=l(S(!1));K(()=>{if(!t.value)return;let a=setInterval(()=>e.value++,1e3);H(()=>clearInterval(a))}),p(l(()=>`${e.value} s`));let n=l(()=>t.value?"Stop":"Start");T(n,()=>t.value=!t.value)})}function $t(){return c({class:"live"},()=>{let e=["Mix","Rest","Fry"];he("Pancakes"),p("Ready in 20 minutes."),U(()=>{for(let t of e)N(t)}),F("#/guide/elements","More about elements")})}function It(){return c({class:"live"},()=>{let e=["red","amber","green"],t=l(S("red"));ne(t,{red:()=>p("Stop"),amber:()=>p("Slow down"),green:()=>p("Go")});for(let n of e)T(n,()=>t.value=n)})}function Vt(){return c({class:"live"},()=>{let e=(s)=>typeof s==="object"&&s!==null&&"name"in s&&typeof s.name==="string",t=(s)=>s.kind==="status"&&s.status===404?"Nobody has this number.":"That didn't work.",n=l(S(1)),a=l(()=>`assets/people/${n.value}.json`),o=jn(a,(s,r)=>Ut(s,e,{signal:r}));c({role:"status"},()=>{ne(o,"status",{loading:()=>p("Loading…"),ready:(s)=>p(l(()=>s.value.data.name)),error:(s)=>p(l(()=>t(s.value.error)))})}),T("Next person",()=>n.value=n.value%4+1)})}function Gt(){return c({class:"live"},()=>{let e=l(S(!1));p("What does a signal update?"),T("Answer",{ariaExpanded:e,onclick:()=>e.value=!e.value}),Y(e,()=>{p("Only the text that reads it.")})})}function Ot(){return c({class:"live"},()=>{let e=l({price:3,cups:1},"cups");p(l(()=>`${e.cups} × tea`)),p(l(()=>`Total: €${e.cups*e.price}`)),T("Add a cup",()=>e.cups++),T("Start over",()=>e.cups=1)})}function Bo(e){let t=e.split(`
`),n=t.findIndex((o)=>o.includes("return div(")),a=t.findIndex((o)=>o==="  });");return{code:t.slice(n+1,a).map((o)=>o.slice(4)).join(`
`),cls:/class: "([^"]*)"/.exec(t[n]??"")?.[1]??""}}var Uo=(e)=>typeof e==="object"&&e!==null;var Xr=(e)=>Uo(e)&&typeof e.message==="string"&&(e.line===null||typeof e.line==="number");var qo=(e)=>Uo(e)&&(e.kind==="ready"||e.kind==="ran"&&(e.problem===null||Xr(e.problem)));var _o="fia-theme",Zr=()=>We(Oe(()=>localStorage.getItem(_o)),null),Qr=()=>{let e=Zr();if(e==="light"||e==="dark")return e;return matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"},Se=l(S(Qr()));function Jo(){K(()=>{document.documentElement.dataset.theme=Se.value})}function Yo(){if(Se.value=Se.value==="dark"?"light":"dark",!Oe(()=>localStorage.setItem(_o,Se.value)).ok);}var ei=2e4,Xo=3e3,ti=/\b(?:alert|confirm|prompt)\s*\(/;function Zo(e){let t=Mo({class:"ide-frame",title:e.title,sandbox:"allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox",src:`run.html#${Se.peek()}`}),n=(r)=>t.contentWindow?.postMessage(r,"*"),a=(r)=>()=>{t.remove(),e.onresult({message:r,line:null})},o=setTimeout(a("The preview didn't load. Check your connection and press Run again."),ei),s=(r)=>{if(r.source!==t.contentWindow||!qo(r.data))return;if(clearTimeout(o),r.data.kind==="ran"){e.onresult(r.data.problem);return}if(n({kind:"run",code:e.code,cls:e.cls,theme:Se.peek()}),!ti.test(e.code))o=setTimeout(a(`Stopped: the code was still busy after ${Xo/1e3} seconds. Does a loop never end?`),Xo)};return addEventListener("message",s),H(()=>{clearTimeout(o),removeEventListener("message",s)}),K(()=>{n({kind:"theme",theme:Se.value})}),t}var Qo='# Introduction\n\nFia is a small library for building reactive user interfaces in TypeScript. You describe the DOM with plain functions (`div`, `button`, `ul`, …), keep state in signals, and Fia updates exactly the nodes that read the state that changed.\n\n```ts\nimport { $, Mut, button, div, p } from "fia";\n\nconst count = $(Mut(0));\n\ndiv(() => {\n  p($(() => `Clicked ${count.value} times`));\n  button("Click me", () => count.value++);\n});\n```\n\nThere\'s no JSX to compile, no virtual DOM to diff and no component re-render. The `p` above holds one binding to `count`; a click updates that one text node and nothing else runs.\n\n> [!WARNING]\n> Fia is under active development. APIs may change between minor versions until 1.0.\n\n## Why Fia\n\n- **Plain functions.** Elements are functions, components are functions, and static structure is ordinary `if` and `for`. Nothing to compile, nothing to learn twice.\n- **Fine-grained reactivity.** `$()` creates signals, computed values and stores. Effects track what they read and re-run only when that changes.\n- **Immutable by default.** State is read-only until you opt in, with `Mut()` or by naming the keys that may change. The types and the runtime both enforce it. See [Stores and immutability](guide/stores.md).\n- **Error-first by default.** Expected failures return `Result<T, E>` (`ok`, `err`, `tryCatch`, `tryAsync`, `fetchJson`, `query`) instead of throwing, and `resource` carries typed errors straight into exhaustive `Match`. `fia-analyzer` and the VS Code extension catch discarded `Result` values (`W109`), `throw` (`W110`), `try`/`catch` (`W111`) and a `fetch()` whose failures nothing checks (`W126`) at compile time. See [Type safety](guide/type-safety.md#result).\n- **A typed DOM.** Props, attributes, ARIA, CSS values, `<head>` metadata (`title`, `base`, `link`, `meta`, `style`, `script`), non-empty headings (`h1`–`h6`), `textarea`, `colgroup({ span })` and event handlers are typed per element. In an `input`\'s `oninput`, `e.currentTarget` is an `HTMLInputElement`.\n- **Zero-overhead DOM & nesting validation.** `fia-analyzer` enforces valid HTML5/SVG parent–child and ancestor–descendant nesting (`W114`), implicit `<head>` scopes (`W113`), heading order (`W210`), and nested interactive controls (`W223`) at compile time — including through helper functions — preventing parser rewrites, hydration mismatches (`W108`), and broken markup with zero production runtime cost.\n- **Exhaustive control flow.** `Match` checks at compile time that every member of a union is handled.\n- **Accessible by default.** The types reject images without `alt`, empty headings, and invalid ARIA; development builds audit every render against WCAG 2.2 AA (including page `<h1>` via `W234`); and `expectAccessible()` turns accessibility into a test. See [Accessibility](guide/accessibility.md).\n- **Small, with no dependencies.** About 14.5 KB gzipped for everything and under 3 KB for signals alone. CI fails if a bundle outgrows its budget.\n\n## How it works\n\nThree ideas carry the library:\n\n1. **Signals hold state.** Reading `signal.value` inside an effect, a computed value or a reactive prop subscribes to it; writing it notifies the subscribers.\n2. **Elements append themselves.** Calling `div()` creates a `<div>` and appends it to the current parent. A children callback, `div(() => { … })`, makes the new element the parent of everything created inside it, so nesting in code is nesting in the DOM.\n3. **Bindings, not re-renders.** When you pass a signal as text or as a prop, Fia binds that one property to it. Your component function runs once.\n\n## Compared with other libraries\n\n| | Fia | React | Solid | Svelte |\n|---|---|---|---|---|\n| Templates | Function calls | JSX | JSX | Compiled templates |\n| Updates | Fine-grained signals | Re-render and diff a virtual DOM | Fine-grained signals | Compiled fine-grained updates |\n| Build step | None required | JSX transform | JSX compiler | Compiler |\n| Changing state | Read-only unless opted in | `setState` with new values | Setter functions | Assigning to `$state` |\n| Error handling | `Result<T, E>` + compile-time `W109`–`W111`, `W126` | Exceptions + ErrorBoundary | Exceptions + ErrorBoundary | Exceptions + `<svelte:boundary>` |\n| DOM nesting checks | Compile-time `W113`–`W114`, `W210`, `W223` (0 B runtime) | Dev-only runtime warnings | None built in | Limited compiler checks |\n\n## Where to go next\n\n- New to Fia? Start the [tutorial](tutorial/1-first-app.md): it builds a small app in six steps.\n- Setting up a project? See [Installation](installation.md).\n- Coming from another framework? There is a guide for [React](migrate/from-react.md), [Vue](migrate/from-vue.md) and [Solid](migrate/from-solid.md): what each thing is called here, which habits to drop, and how to move an app piece by piece.\n- Looking for a function? The [API reference](../../../docs/api.md) lists every export.\n';var es=`# Installation

Fia is published on [JSR](https://jsr.io/@fia/core) as \`@fia/core\`. It ships as TypeScript source and works with Deno, Bun and any Node-based bundler.

## Requirements

- Deno 2.9+, Bun 1.5+ or Node.js 26+
- TypeScript in \`strict\` mode. Fia's types (immutability, typed events, exhaustive \`Match\`) assume it.

## Start a new app

The starter template sets up a Bun app with strict TypeScript, a component and its tests (using the [test harness](guide/testing.md)), dev diagnostics, and an \`AGENTS.md\` with the rules for coding agents. It has no HTML file: \`src/main.ts\` describes the whole page.

\`\`\`bash
bun create fia my-app
cd my-app
bun install
bun run dev     # dev server with hot reload
bun run check   # type-check and test
bun run build   # prerender and bundle into dist/
\`\`\`

To add Fia to an existing project instead, install the package.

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

### Packages made for Fia

A package such as [\`@fia/ui\`](https://o-sofos.github.io/fia-ui/) must use the same copy of Fia as your app. Bun and npm install a second copy for it by default, and then its components land in the wrong place and don't see your app's state. Tell them to share one, then install again:

\`\`\`toml title="bunfig.toml"
[install]
linker = "isolated"
\`\`\`

With npm, put \`install-strategy=linked\` in \`.npmrc\`. pnpm shares one copy already. Apps made with \`create-fia\` 0.20.1 or later have the setting.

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

A Fia app can be one file. At the top level of \`main.ts\`, \`html()\`, \`head()\` and \`body()\` render the page itself, so there's no HTML to write:

\`\`\`ts title="main.ts"
import { $, Mut, body, button, h1, head, html, main, title } from "fia";

const count = $(Mut(0));

html({ lang: "en" }, () => {
  head(() => title("Hello, Fia!"));
  body(() => {
    main(() => {
      h1("Hello, Fia!");
      button({ textContent: $(() => \`Clicked \${count.value} times\`), onclick: () => count.value++ });
    });
  });
});
\`\`\`

In a starter app, \`bun run dev\` serves it and \`bun run build\` prerenders it into \`dist/index.html\`. [Dev server and build](guide/dev-and-build.md) shows how they work and how to add them to an existing project.

Without them, Bun can serve a small HTML file that loads \`main.ts\`:

\`\`\`html title="index.html"
<!doctype html>
<meta charset="utf-8">
<script type="module" src="./main.ts"><\/script>
\`\`\`

\`\`\`bash
bun ./index.html
\`\`\`

Vite works the same way: create a \`vanilla-ts\` project with \`npm create vite@latest\`, install Fia, and replace \`src/main.ts\`.

## Mounting

\`mount(component, target)\` clears \`target\`, renders the component inside its own scope and returns a function that unmounts it. Unmounting removes the app's element and disposes every effect, computed value and control-flow block the app created. Passing an \`HTMLElement\` returns \`unmount\` directly; passing a CSS selector string returns a [\`Result\`](guide/type-safety.md#result) (\`E101\`/\`E102\` if the selector fails).

\`\`\`ts
declare const App: () => HTMLElement; // @hide
const mounted = mount(App, "#app");
if (mounted.ok) {
  // Later, e.g. in a test or before hot-reloading
  mounted.value();
}
\`\`\`

\`mount\` renders into a container that's already in the page. When \`main.ts\` owns the whole page, use [\`body()\`](guide/elements.md#the-page-html-head-and-body) instead, which renders into \`<body>\` the same way.

## Entry points

\`fia\` exports everything. Smaller entry points exist to say what a module uses:

| Import | Contains | Use it for |
|---|---|---|
| \`fia\` | Everything | Apps |
| \`fia/signals\` | \`$\`, \`$e\`, \`batch\`, \`Mut\`, \`untrack\`, \`onCleanup\`, \`root\`, \`selector\`, context and \`resource\` | Reactive state without the DOM |
| \`fia/result\` | \`ok\`, \`err\`, \`isOk\`, \`isErr\`, \`mapResult\`, \`mapErr\`, \`andThen\`, \`unwrapOr\`, \`tryCatch\`, \`tryAsync\`, \`Result\`, \`Ok\`, \`Err\`, \`FiaError\` | Error-first values without DOM or signals |
| \`fia/elements\` | Signals, HTML elements and \`mount\` | UI code that doesn't need control flow |
| \`fia/control\` | Signals and \`Show\`, \`Each\`, \`Match\`, \`Catch\`, \`Portal\` | Control-flow helpers |
| \`fia/svg\` | SVG elements, under their tag names (\`svgTitle\`, \`svgMask\`, \`svgFilter\`, \`svgSwitch\`, \`svgSet\` keep a prefix) | Graphics |
| \`fia/testing\` | \`render\`, \`fire\`, \`expectAccessible\`, \`expectNoLeaks\`, \`checkProperty\` and the rest of the [test harness](guide/testing.md) | Tests |
| \`fia/dev\` | \`enableDiagnostics\` ([dev diagnostics](errors.md#dev-diagnostics), including the live accessibility audit) | Development builds only |
| \`fia/a11y\` | \`audit\`, \`accessibleName\`, \`contrastRatio\`, \`A11Y_RULES\` ([accessibility](guide/accessibility.md)) | Tests, CI scripts, development tools |
| \`fia/server\` | \`renderToString\`, \`renderToStringAsync\` ([server rendering](guide/server-rendering.md)) | Rendering HTML on the server |
| \`fia/analyzer\` | \`run\` (the [\`fia-analyzer\` command](guide/type-safety.md#fia-check-command)), \`check\`, \`checkProject\`, \`formatProblem\`, \`formatSummary\`, \`applyEdits\`; for editors \`checkFile\`, \`explain\`, \`CheckCache\` ([what types can't see](guide/type-safety.md#fia-check)) | fia-analyzer, a build step after \`tsc\`: fails on mistakes that type-check but misbehave, and on what it can't prove accessible |
| \`fia/build\` | \`dev\`, \`build\`, \`run\` ([dev server and build](guide/dev-and-build.md)) | Serving and building an app with no HTML file, in Bun |
| \`fia/devtools\` | \`startInspector\` (the reactive graph and owner tree as JSON, see [Debugging](guide/debugging.md)) | Development builds only |

\`\`\`ts nocheck
import { $, $e, batch } from "fia/signals";
import { svg, circle } from "fia/svg";
\`\`\`

All entry points tree-shake the same way: a bundle contains only what you use, whichever one you import from.

## TypeScript settings

A \`tsconfig.json\` for a Fia app. \`strict\` is required; the flags after it are what Fia itself and \`bun create fia\` projects compile with, and each turns a class of runtime errors into compile errors:

\`\`\`json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noPropertyAccessFromIndexSignature": true,
    "noImplicitOverride": true,
    "noImplicitReturns": true,
    "allowUnreachableCode": false,
    "noEmit": true
  }
}
\`\`\`

| Flag | What it catches |
|---|---|
| \`noUncheckedIndexedAccess\` | \`items[i]\` and \`record[key]\` read as possibly \`undefined\`, so an out-of-range read is handled before it crashes |
| \`exactOptionalPropertyTypes\` | An optional prop can be left out, but not set to \`undefined\` unless its type says so |
| \`noPropertyAccessFromIndexSignature\` | \`record.key\` on an index signature must be written \`record["key"]\`, so a typo in a known property isn't silently a lookup |
| \`noImplicitOverride\` | A method that replaces an inherited one says \`override\` |
| \`noImplicitReturns\`, \`allowUnreachableCode: false\` | Every path returns a value, and dead code is an error |
`;var ts=`# 1. Your first app

In this tutorial you'll build a small task list, one idea at a time: elements, signals, stores, lists, components and effects. Each step ends with the complete code running live, so you can compare it with yours.

You need a project with Fia installed; [Installation](../installation.md#your-first-page) sets one up in two files. Then open \`main.ts\`.

## Elements are functions

Every HTML tag has a function with the same name. Calling it creates the element and appends it to the current parent:

\`\`\`ts
import { body, h1, main, p } from "fia";

body(() => {
  main(() => {
    h1("My tasks");
    p("Nothing is reactive yet.");
  });
});
\`\`\`

\`body()\` renders into the page's own \`<body>\`. Everything created inside its callback is appended to it, and every element takes a callback the same way: pass a **children callback** to nest, as \`main()\` does here, and everything created inside it is appended to the new element.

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

const mounted = mount(App, "#app");
if (!mounted.ok) console.error(mounted.error.message);
\`\`\`

\`mount\` clears the target, renders \`App\` and returns a \`Result\` of the unmount function when given a CSS selector (or the unmount function directly when given an \`HTMLElement\`). Unmounting removes the app and disposes everything it set up.

## The result

:::demo tutorial-1

Next, the list needs state: [2. State with signals](2-signals.md).
`;var ns=`# 2. State with signals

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

p(draft);                                 // text follows the signal
input({ ariaLabel: "Task", value: draft }); // so does the value property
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
  ariaLabel: "New task",
  value: draft,
  oninput: (e) => (draft.value = e.currentTarget.value), // e.currentTarget: HTMLInputElement
});
\`\`\`

Together, \`value: draft\` and \`oninput\` form a two-way binding: explicit, and no magic.

## The result

The input below drives two computed values. Only the two paragraphs update as you type; \`App\` itself ran once.

:::demo tutorial-2

Next: one signal per value doesn't scale to a whole app. [3. Stores and immutability](3-stores.md) groups state into an object.
`;var as=`# 3. Stores and immutability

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
`;var os="# 4. Lists and conditions\n\nSo far the structure of the page never changed. A task list does: tasks come and go, and an empty list needs a message. That's what Fia's three control-flow helpers are for.\n\n| Helper | Renders | Instead of |\n|---|---|---|\n| `Each` | One block per item, kept in sync with an array | `for` |\n| `Show` | One of two blocks, by a condition | `if` / `else` |\n| `Match` | The block for the current case of a value | `switch` |\n\nUse them only when the structure depends on state that changes. Static structure stays plain `for` and `if`.\n\n## Render a list with `Each`\n\n`Each` takes the items (an array, or a function or signal that returns one) and a function that renders one item:\n\n```ts\ninterface Task { id: number; title: string; done: boolean } // @hide\nconst state = $({ tasks: [] as Task[] }, \"tasks\"); // @hide\nul(() => {\n  Each(() => state.tasks, (task) => {\n    li(task.title);\n  });\n});\n```\n\nWhen the array changes, `Each` reconciles by key: items that stayed keep their DOM nodes (and their input state); only new items render and only removed items are destroyed. Objects are keyed by identity and unique primitives by value, so you rarely need a key function. See [Control flow](../guide/control-flow.md#each).\n\n## Update items immutably\n\nTo toggle a task, replace it with a new object. Its old row is removed and a fresh row renders with the new state; every other row is untouched.\n\n```ts\ninterface Task { id: number; title: string; done: boolean } // @hide\nconst state = $({ tasks: [] as Task[] }, \"tasks\"); // @hide\nconst toggle = (id: number) => {\n  state.tasks = state.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));\n};\nconst remove = (id: number) => {\n  state.tasks = state.tasks.filter((t) => t.id !== id);\n};\n```\n\nUse the task's `id`, not its index: the `index` argument `Each` passes is the position when the row rendered, and it doesn't change when rows move.\n\n## Filter with a computed list\n\n`Each` also accepts a signal, so a computed list is all a filter needs:\n\n```ts\ninterface Task { id: number; title: string; done: boolean } // @hide\nconst state = $({ tasks: [] as Task[] }, \"tasks\"); // @hide\ntype Filter = \"all\" | \"active\" | \"done\";\nconst filter = $(Mut<Filter>(\"all\"));\n\nconst visible = $(() => {\n  const f = filter.value;\n  return state.tasks.filter((t) => f === \"all\" || t.done === (f === \"done\"));\n});\n\nul(() => Each(visible, (task) => li(task.title)));\n```\n\nRead `filter.value` once, before `filter()`, not inside the callback: the callback runs once per task, and each signal read runs dependency tracking again. The computed still depends on `filter` either way; `fia-analyzer` reports the slow version as [P302](../errors.md#p302).\n\n## Conditions with `Show`\n\n`Show` renders its block while the condition is true, and removes it (disposing its bindings) when it turns false. Pass `{ then, else }` for two branches.\n\n```ts\ndeclare const visible: Signal<readonly unknown[]>; // @hide\nShow(() => visible.value.length === 0, () => {\n  p(\"No tasks yet.\");\n});\n```\n\n## Cases with `Match`\n\nThe empty message should depend on the filter. `Match` picks a case by value, and because `Filter` is a union, it must handle every member: leave one out and it's a compile error.\n\n```ts\ntype Filter = \"all\" | \"active\" | \"done\"; // @hide\nconst filter = $(Mut<Filter>(\"all\")); // @hide\np(\n  Match(filter, {\n    all: () => \"No tasks yet.\",\n    active: () => \"Nothing left to do.\",\n    done: () => \"Nothing finished yet.\",\n  }),\n);\n```\n\n`Match` returns a signal of the case's result, so here it's simply the paragraph's text.\n\n## The result\n\nAdd a few tasks, tick them off, and switch filters. Watch the empty message change with the filter.\n\n:::demo tutorial-4\n\n`App` is getting long. Next: [5. Components](5-components.md).\n";var ss=`# 5. Components

A component in Fia is a function that creates elements. There's no base class, no special return type and no hooks to order correctly: the function runs once, and the bindings it creates keep the DOM up to date.

## Extract a component

Move a piece of UI into a function and pass what it needs as an argument. Typing the argument gives you a typed "props" object for free:

\`\`\`ts
interface Task { id: number; title: string; done: boolean } // @hide
function TaskItem(props: { task: Task; onToggle: () => void; onRemove: () => void }) {
  const { task } = props;
  return li({ class: task.done ? "done" : "" }, () => {
    input({ type: "checkbox", ariaLabel: \`Done: \${task.title}\`, checked: task.done, onchange: props.onToggle });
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
      input({ type: "text", ariaLabel: "New task", value: draft, oninput: (e) => (draft.value = e.currentTarget.value) });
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
`;var rs=`# 6. Effects and cleanup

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
`;var is='# Elements\n\nEvery HTML tag has a function of the same name: `div`, `button`, `input`, `table`, … Calling one creates the element, applies its props, renders its children and appends it to the current parent.\n\n## Call shapes\n\nElements that hold children accept four shapes (void elements, below, take props only):\n\n```ts\nsection();                                 // empty\nsection({ id: "intro", class: "card" });   // props\nsection(() => {                            // children\n  h2("Title");\n});\nsection({ class: "card" }, () => {         // props, then children\n  h2("Title");\n});\n```\n\nA children callback makes the new element the parent of everything created inside it. It also receives the element itself and an `onMount` helper (see [Lifecycle](#lifecycle)).\n\n### Text first\n\nElements that usually hold text (`h1`–`h6`, `p`, `span`, `div`, `li`, `td`, `label`, `strong`, `code`, …) also take text as the first argument, followed by props and children:\n\n```ts\nconst count = $(Mut(0)); // @hide\nh1("Hello");                                   // text\nh1($(() => `Count: ${count.value}`));          // reactive text\nh1("Hello", { class: "title" });               // text, props\nh1("Main title", { class: "hero" }, () => {    // text, props, children\n  span(" subtitle");\n});\n```\n\nThe text can be a signal of a string or a number, and it stays in front of the props. A signal after the props is a compile error, because that is where the children callback goes:\n\n```ts\nconst name = $(Mut("Ada")); // @hide\np(name, { class: "greeting" });                // right\np({ class: "greeting", textContent: name });   // right, too\n// p({ class: "greeting" }, name);             // doesn\'t compile\n```\n\nFor a signal of anything else, say what people should read: `` p($(() => (online.value ? "Online" : "Offline"))) ``. `p(online)` doesn\'t compile, as it would show "true".\n\n### Buttons and click handlers\n\n`button`, `summary`, `option` and `optgroup` add one more shape: text followed by a click handler, with or without props in between.\n\n```ts\nconst count = $(Mut(0)); // @hide\nbutton("Increment", () => count.value++);\nbutton("Reset", { class: "secondary" }, () => (count.value = 0));\n```\n\nThe handler receives the click event, typed for the element:\n\n```ts\nbutton("Save", { type: "button" }, (e) => {\n  e.currentTarget.disabled = true;\n});\n```\n\n> [!NOTE]\n> On these four elements, a function after text is always the **click handler**. To give a button children, use the props form, with the text in props or inside the callback: `button({ class: "icon", ariaLabel: "Close" }, () => { … })`. Text elements like `p` and `div` have no handler shorthand, so a function after their text is always children.\n\n> [!WARNING]\n> Deprecated: `button(text, (el, onMount) => …)` and `button(text, props, (el, onMount) => …)` still render children, told apart from a handler only by the parameter count. They\'ll be removed before 1.0, and [dev diagnostics](../errors.md#w105) flag them as W105.\n\n### Void elements\n\nElements that can\'t have children (`input`, `img`, `br`, `hr`, `meta`, `link`, …) take props only:\n\n```ts\ninput({ type: "email", ariaLabel: "Email", autocomplete: "email", required: true });\nimg({ src: "/photo.jpg", alt: "A photo", loading: "lazy" });\nhr();\n```\n\n`img` requires `alt`, in the props and in the `img(src, alt)` shorthand: describe what the image shows or does, or pass `""` for a decorative image. See [Accessibility](accessibility.md).\n\n## Props\n\nProps set DOM properties or attributes, by name. Fia knows which names are properties (`value`, `checked`, `textContent`, …) and which are attributes.\n\n- `class` takes a string, an array of names (`["card", wide && "wide"]`: what is `false`, `null` or `undefined` is left out), or an object of class names to booleans. The element [knows its classes](type-safety.md#dom).\n- `style` takes an object of CSS properties, typed per property.\n- `aria*` props (`ariaLabel`, `ariaExpanded`, …) become `aria-*` attributes, with typed values.\n- `on*` props are event handlers (see below).\n\n```ts\nconst active = $(Mut(false)); // @hide\nsection({\n  id: "panel",\n  class: { panel: true, active },\n  style: { display: "flex", gap: "1rem" },\n  ariaLabel: "Settings",\n});\n```\n\n### Reactive props\n\nAny prop can be a signal. Fia binds it, and updates only that property when the signal changes:\n\n```ts\nconst progress = $(Mut(40));\nconst error = $(Mut(""));\n\ndiv({\n  class: $(() => (error.value ? "field invalid" : "field")),\n  style: { width: $(() => `${progress.value}%`) },\n  title: $(() => error.value || undefined), // undefined removes the attribute\n});\n```\n\nA signal that yields `null` or `undefined` removes the attribute (or resets the property).\n\n### The value of a `select`\n\n`value` picks the option that has it, and follows a signal like any other prop:\n\n```ts\nconst size = $(Mut("m"));\n\nselect({ ariaLabel: "Size", value: size, onchange: (e) => (size.value = e.currentTarget.value) }, () => {\n  option("Small", { value: "s" });\n  option("Medium", { value: "m" });\n});\n```\n\nThe options can come later, from an `Each` over data that is still loading: the `select` picks the right one when it arrives, or when an option gets the value from a signal. If your code doesn\'t store what the user picks, their option stays picked, even when its value changes. While no option has the value, it shows nothing instead of the first option, so the page never shows a choice your state doesn\'t hold. For a choice of several (`multiple`), set `selected` on each option instead.\n\n## Events\n\nEvent handlers are props named `on` + the event name, in lower case:\n\n```ts\ninput({\n  type: "text",\n  ariaLabel: "Search",\n  oninput: (e) => console.log(e.currentTarget.value), // e.currentTarget: HTMLInputElement\n  onkeydown: (e) => {\n    if (e.key === "Escape") e.currentTarget.blur();\n  },\n});\n```\n\nHandlers are typed for the element, so `e.currentTarget` needs no cast. A handler is a function, never a signal: `onclick: open` doesn\'t compile when `open` is a signal. Write what the click does: `onclick: () => (open.value = true)`.\n\nCommon events (click, input, keydown, …) are **delegated**: Fia keeps one listener per event type on the document instead of one per element. See [Performance](performance.md#event-delegation).\n\nThat has two consequences:\n\n- Listeners you add yourself with `addEventListener` run before all of Fia\'s, and one that calls `stopPropagation()` keeps the event from every Fia handler inside its element ([W116](../errors.md#w116)). Prefer the `on*` props.\n- Handlers on SVG elements are native listeners, so they run before the handlers on the HTML around them.\n\nIn a form, a `button` submits unless you say otherwise. Give the ones that only run a handler `type: "button"` ([W120](../errors.md#w120)). To handle clicks for a whole list, put one `onclick` on the `ul` and ask `event.target` which button it was: [`fia-analyzer` follows the event](type-safety.md#events) and reports a handler that can\'t work.\n\n## Lifecycle\n\nA children callback receives the element and `onMount`. Callbacks passed to `onMount` run after the element is in the document, when layout can be measured. Return a function to clean up when the element\'s scope is disposed.\n\n```ts\ndiv((el, onMount) => {\n  p("Measured after mount");\n  onMount(() => {\n    console.log(el.offsetHeight); // layout is available here\n  });\n});\n```\n\nFor resources tied to a component rather than an element, use [`onCleanup`](reactivity.md#cleanup).\n\n## The page: `html()`, `head()` and `body()`\n\nAt the top level of `main.ts`, `html`, `head` and `body` don\'t create new elements: they render into the page\'s own. The page\'s language, title, metadata and content all come from TypeScript:\n\n```ts\nimport { $, Mut, html, head, body, title, meta, main, h1, button } from "fia";\n\nconst count = $(Mut(0));\nconst label = $(() => `Clicked ${count.value} times`);\n\nhtml({ lang: "en" }, () => {\n  head(() => {\n    title(label); // the tab title follows the count\n    meta({ name: "description", content: "A counter" });\n    meta({ property: "og:title", content: "A counter" });\n  });\n  body({ class: "app" }, () => {\n    main(() => {\n      h1("Counter");\n      button({ textContent: label, onclick: () => count.value++ });\n    });\n  });\n});\n```\n\n- `html(props, children)` sets attributes on `<html>` (`lang` is how screen readers pick a voice) and runs its children with `<html>` as the parent. It\'s optional: `head()` and `body()` work at the top level on their own.\n- `body()` replaces the body\'s content, as `mount()` replaces its target\'s, and applies its props to `<body>`.\n- `head()` adds its tags to `<head>`. A `<title>` or `<base>`, a `<meta>` with the same `name` (plus `media`, so light and dark `theme-color` pairs both stay), `property`, `http-equiv`, `itemprop` or `charset`, and a `<link>` with the same `rel` and `href` replace the tag already in the page, so an HTML file can keep a fallback title. `<style>` and `<script>` are always added. Keep `<meta charset>` in the HTML file: the browser reads it from the first bytes of the page, before any script runs.\n- Each renders under a root of its own, so effects inside have an owner, and each returns the page\'s element. Calling one again (when hot reload re-runs the module) disposes what the last call rendered and renders afresh.\n- `bun run build` runs `main.ts` once to write the page\'s HTML ahead of time, and the browser\'s run of `main.ts` takes it over: see [Dev server and build](dev-and-build.md).\n- Inside any other parent they\'re ordinary element functions: in a [server render](server-rendering.md), `html(() => { head(...); body(...) })` builds a whole document.\n\n`fia-analyzer` and `fia/dev` don\'t report these three at the top level of a module: [W103](../errors.md#w103) is for the other elements.\n\n### Head metadata elements\n\nAll eight elements valid inside `<head>` are strictly typed and narrowed:\n\n```ts\nhead(() => {\n  title("Prices | Acme"); // text-only, required (WCAG 2.4.2)\n  base("https://example.com/", { target: "_blank" });\n  link({ rel: "stylesheet", href: "/app.css" });\n  link({ rel: "preload", as: "font", href: "/inter.woff2", crossOrigin: "anonymous" });\n  meta({ name: "color-scheme", content: "light dark" });\n  meta({ name: "theme-color", content: "#ffffff", media: "(prefers-color-scheme: light)" });\n  meta({ name: "theme-color", content: "#111111", media: "(prefers-color-scheme: dark)" });\n  meta({ httpEquiv: "content-security-policy", content: "default-src \'self\'" });\n  style({ body: { margin: 0, padding: "1rem" } }, { media: "screen" });\n  script({ type: "importmap" }, { imports: { fia: "/esm/fia.js" } });\n  script({ type: "application/ld+json" }, { "@context": "https://schema.org", "@type": "WebSite", name: "My app" });\n  noscript("Enable JavaScript to use this app.");\n  template(() => span("Reusable inert markup")); // renders into template.content\n});\n```\n\n- `title` requires text (or `textContent`) that isn\'t an empty literal, and rejects element children.\n- `base` requires `href`, `target`, or both, and accepts `base(href)` as shorthand.\n- `link` is discriminated by `rel`: `stylesheet` / `alternate stylesheet` (requires `title`), `preload` (requires `as`, which decides the rest: see below), `modulepreload` (`as` optional), `icon` / `apple-touch-icon` (every size in `sizes` is checked), `mask-icon` (`color`), `preconnect` / `dns-prefetch`, `expect`, `alternate`, and the other link relations of [MDN\'s table](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel), such as `canonical`, `manifest` and `me`. `shortcut icon` is rejected, because browsers ignore `shortcut`: write `icon`. `prerender` still compiles but is deprecated: use speculation rules (`script`, below).\n- `meta` requires exactly one of `charset` (`"utf-8"`), `name`, `httpEquiv`, `property`, or `itemProp`. Known `name`, `httpEquiv`, and `property` values narrow `content` (e.g. `color-scheme`, `referrer`, `robots`, `format-detection`, `twitter:card`, `refresh`, `og:type`), and `media` is restricted to `name: "theme-color"`. In a literal `robots`, `googlebot`, `viewport` or `format-detection`, every directive is checked, not only the first.\n- `style` accepts CSS text, a reactive string signal, or a validated CSS rule object (supporting nested at-rules, custom properties, color objects, and auto-px numbers), plus props; child element callbacks are rejected.\n- `script` separates external (`src`) from inline scripts, forbids `defer` and `noModule` on `type: "module"`, and accepts typed payloads for `importmap` (`ImportMap`), `speculationrules` (`SpeculationRules`: a rule either lists `urls` or matches the document\'s links with `where`), `application/ld+json` (`JsonLd`), and `application/json` (`JsonValue`), escaping `<` as `\\u003c`.\n- `noscript` accepts text shorthand, props, or children.\n- `template` renders children into `element.content` (the inert `DocumentFragment`) so cloning and hydration work in real browsers, and requires `shadowRootMode` for declarative Shadow DOM attributes.\n\nOne prop decides which others are allowed, so tags the browser would silently ignore don\'t compile:\n\n```ts\ndeclare const viewport: string; // @hide\nhead(() => {\n  // @ts-expect-error fonts are requested with CORS: without crossOrigin the font downloads twice\n  link({ rel: "preload", as: "font", href: "/inter.woff2" });\n  // @ts-expect-error type contradicts as\n  link({ rel: "preload", as: "style", type: "font/woff2", href: "/app.css" });\n  // @ts-expect-error only stylesheet and expect links can block rendering\n  link({ rel: "canonical", href: "/", blocking: "render" });\n  // @ts-expect-error "nofolow" isn\'t a directive\n  meta({ name: "robots", content: "noindex, nofolow" });\n\n  meta({ name: "viewport", content: viewport }); // a string known only at run time isn\'t checked\n});\n```\n\n- A preload\'s `as` must be something browsers preload: `font` and `fetch` require `crossOrigin`, `image` allows `imageSrcset` (and `imageSizes` with it), and `type` must match `as`.\n- `integrity` is for `stylesheet`, `preload` and `modulepreload`. `blocking` is for `stylesheet` and `expect`, which requires it. `canonical` takes no `media`, `hreflang` or `type`, because search engines ignore a canonical link that has them.\n- For a wrong directive, the compile error lists the ones allowed at that place.\n\n## Media queries in `media`\n\n`link`, `style`, `source` and `meta({ name: "theme-color" })` take a media query in `media`. Editors suggest common ones, and a literal is parsed: a browser never applies a query it can\'t read, and nothing says so.\n\n```ts\ndeclare const query: string; // @hide\nhead(() => {\n  link({ rel: "stylesheet", href: "/print.css", media: "print" });\n  link({ rel: "stylesheet", href: "/wide.css", media: "screen and (width >= 60rem)" });\n  style({ body: { color: "white" } }, { media: "(prefers-color-scheme: dark)" });\n\n  // @ts-expect-error it\'s "prefers-color-scheme"\n  link({ rel: "stylesheet", href: "/dark.css", media: "(prefer-color-scheme: dark)" });\n  // @ts-expect-error a length needs a unit: 600px\n  link({ rel: "stylesheet", href: "/wide.css", media: "(min-width: 600)" });\n  // @ts-expect-error "and" needs a space before the parenthesis\n  link({ rel: "stylesheet", href: "/wide.css", media: "screen and(min-width: 600px)" });\n\n  link({ rel: "stylesheet", href: "/wide.css", media: query }); // known only at run time: not checked\n});\n```\n\nThe compile error names the fix: for `(min-width: 600)` it\'s `(min-width: 600px)`. Features and values are those of [Media Queries Level 5](https://www.w3.org/TR/mediaqueries-5/) and a few newer ones. Vendor-prefixed features, `env()` and `calc()` pass without a check. For a feature Fia doesn\'t know yet, pass a `string`: `const query: string = "(new-feature: on)"`.\n\n## `rel` on links and forms\n\n`a`, `area` and `form` take a list of words in `rel`, and every word of a literal is checked. A misspelled one does nothing in the browser, and nothing says so:\n\n```ts\ndeclare const fromCms: string; // @hide\na({ href: "https://example.com", rel: "noopener nofollow", textContent: "Example" });\nform({ action: "/search", rel: "search" }, () => {});\n\n// @ts-expect-error "nofolow" isn\'t a link type\na({ href: "https://example.com", rel: "noopener nofolow", textContent: "Example" });\n// @ts-expect-error a stylesheet is loaded with link()\na({ href: "/app.css", rel: "stylesheet", textContent: "Styles" });\n// @ts-expect-error a form can\'t be a bookmark\nform({ action: "/search", rel: "bookmark" }, () => {});\n\na({ href: "https://example.com", rel: fromCms, textContent: "Example" }); // known only at run time: not checked\n```\n\nEach element takes the values [MDN lists for it](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel). `a` and `area` also take `ugc` and `sponsored`, which search engines read. For a value from another vocabulary, such as a microformat, pass a `string`: `const rel: string = "webmention"`.\n\n## How nesting works\n\nFia keeps a stack of parents. An element function appends its element to the top of the stack; a children callback pushes the new element, runs, and pops it, and only then is the element appended to its parent. That\'s why code nesting is DOM nesting, and why an element created outside any callback lands in `document.body` (reported as [W103](../errors.md#w103): at the top level, put it in `body()`). (While the callback runs, its children are in the element but the element isn\'t in the document yet, so a layout read like `el.offsetHeight` belongs in `onMount`.) `fragment(fn)` gives the same batching to siblings created outside a children callback. When nesting surprises you, `debugContext()` logs the current stack to the console.\n\n## Element types at a glance\n\n| Kind | Examples | Extra shapes |\n|---|---|---|\n| Standard | `section`, `nav`, `form`, `ul`, `table`, `dialog` | none |\n| Text | `h1`–`h6`, `p`, `div`, `span`, `li`, `td`, `label`, `code`, `noscript` | text first (`h1`–`h6` require text, children, or `textContent`) |\n| Interactive | `button`, `summary`, `option`, `optgroup` | text + click handler |\n| Void | `input`, `img`, `br`, `hr`, `meta`, `link`, `base` | props only (`base(href)`, `img(src, alt)`) |\n| Metadata | `title`, `style`, `script`, `template` | text / CSS rules / JSON payloads / inert `content` |\n| Document | `html`, `head`, `body` | the page\'s own at the top level |\n\nThe [API reference](../../../../docs/api.md#html-elements) lists every element function.\n';var ls=`# Reactivity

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

## Selection: one value, many keys

A selected row, an active tab, a hovered item: one value, and many places asking "is it me?". Written as \`$(() => selected.value === row.id)\` in every row, each change re-checks every row. \`selector(source)\` answers the same question at O(1) per change: it returns \`is(key)\`, and a binding that calls \`is(key)\` depends on that key alone, so only the rows that gain or lose the selection update.

\`\`\`ts
interface Row { id: number; label: string } // @hide
const state = $({ rows: [] as Row[], selected: 0 }, "rows", "selected"); // @hide
const isSelected = selector(() => state.selected);

tbody(() => {
  Each(() => state.rows, (row) => {
    tr({ class: $(() => (isSelected(row.id) ? "danger" : "")) }, () => {
      td(() => button(row.label, () => { state.selected = row.id; }));
    });
  }, (row) => row.id);
});
\`\`\`

\`source\` is a signal or a function that reads signals; keys compare with \`Object.is\`. The selector belongs to the scope it's created in and stops with it.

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
interface User { readonly name: string }
const isUser = (value: unknown): value is User =>
  typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";
const userId = $(Mut(1));

const user = resource(userId, (id, signal) => fetchJson(\`/api/users/\${id}\`, isUser, { signal }));

Match(user, "status", {
  loading: () => p("Loading…"),
  ready: (u) => h2($(() => u.value.data.name)),
  error: () => p("Couldn't load the user"),
});

userId.value = 2; // aborts request 1 and loads user 2
\`\`\`

- [\`fetchJson\`](type-safety.md#requests) sends the request and checks the answer. An error status, a lost connection and data of another shape all end in \`error\`, which has the type of everything that can go wrong. \`fetch()\` itself would give a 500 as \`ready\` ([W126](../errors.md#w126)).
- With a source (a signal or a function), the fetcher runs again when the source changes. The fetcher's own reads aren't tracked.
- Only the latest request counts. The previous one is aborted through the \`AbortSignal\` the fetcher receives, and its result is ignored if it still arrives.
- When the scope that created the resource is disposed, the request in flight is aborted.
- \`user.refetch()\` runs the fetcher again.
- Return a [\`Result<T, E>\`](type-safety.md#result) (from \`fetchJson\`, or via \`tryAsync\`) from the fetcher to get a strictly typed \`error: E\` in \`Match\`. Pass \`ResourceOptions\` (\`{ onThrow: "panic" }\`) to route unexpected throws to the nearest \`Catch\` from the first run.

## Signals in props and text

Anywhere an element accepts a value, it accepts a signal of that value. Fia then binds that one spot:

\`\`\`ts
const name = $(Mut("Ada"));
p(name);                                       // text
p($(() => \`Hello, \${name.value}!\`));           // derived text
input({ ariaLabel: "Name", value: name, oninput: (e) => (name.value = e.currentTarget.value) });
\`\`\`

Pass the signal itself, not \`name.value\`: \`p(name.value)\` reads once and renders a constant.

A signal is a value, not a function that renders or handles an event, so it can't stand where one goes: \`Show(open, name)\` doesn't compile, \`Show(open, () => p(name))\` does.
`;var ds='# Stores and immutability\n\nPass an object or array to `$()` and you get a **store**: a proxy whose properties are each reactive. Reading `store.key` inside a binding, computed value or effect subscribes to that key alone.\n\n```ts\nconst user = $({ name: "Ada", role: "admin" });\n\np($(() => `${user.name} (${user.role})`)); // subscribes to name and role\n```\n\nThere\'s no `.value` on a store: read and write its properties directly.\n\n## Immutable by default\n\nFia makes state read-only until you opt in. This is deliberate: every place that changes state is visible in the code, and TypeScript catches accidental writes before they ship.\n\n| You write | You get | Writable |\n|---|---|---|\n| `$({ a: 1, b: 2 })` | A frozen store | Nothing |\n| `$({ a: 1, b: 2 }, "a")` | A store with named mutable keys | `a` only |\n| `$(Mut({ a: 1, b: 2 }))` | A fully mutable store | Every top-level key, and array methods |\n| `$([1, 2, 3])` | A read-only array store | Nothing |\n| `$(Mut([1, 2, 3]))` | A mutable array store | Items, `push`, `splice`, … |\n| `$(Shallow([1, 2, 3]))` | A shallow writable signal (no deep `Proxy`) | `.value` reference |\n\nWrites to read-only keys are compile errors. At runtime they throw, and the message says how to opt in:\n\n```ts\nconst config = $({ theme: "dark", version: 1 });\n// @ts-expect-error\nconfig.theme = "light"; // ❌ [Fia] Cannot mutate immutable store property "theme". Opt in with $(obj, "theme") or wrap the value in Mut().\n```\n\n### Named mutable keys\n\nList the keys that may change. Everything else stays read-only, which documents the shape of your state:\n\n```ts\nconst form = $({ email: "", password: "", submittedAt: 0 }, "email", "password");\n\nform.email = "ada@example.com"; // ✅\n// @ts-expect-error\nform.submittedAt = Date.now();   // ❌ not listed\n```\n\n### Fully mutable stores\n\n`Mut` makes every top-level key writable and enables in-place array methods:\n\n```ts\nconst todos = $(Mut({ items: [] as string[] }));\n\ntodos.items.push("Buy milk");  // reactive: readers of its items and length update\ntodos.items.splice(0, 1);\n```\n\n## Two ways to update\n\n**Replace values** (the default style in these docs): assign a new object or array to a mutable key.\n\n```ts\nconst state = $({ items: [] as string[] }, "items");\nstate.items = [...state.items, "Buy milk"];\nstate.items = state.items.filter((item) => item !== "Buy milk");\n```\n\nReplacing is explicit and works with `Each`\'s keying out of the box: a replaced object is a new item.\n\n**Mutate in place** with a `Mut` store: `push`, `splice` and item assignments are reactive. It\'s convenient for forms and large collections where copying would be wasteful. Prefer one style per piece of state.\n\n## Nested objects\n\nNested objects and arrays are reactive too: they\'re wrapped lazily, when first read, and within a store the same object always yields the same proxy, so `===` comparisons work.\n\nA nested object follows the same rule as the store: its own keys are read-only. To change it, **replace it**: assign a plain object of its type to a mutable key. Readers of any of its fields update.\n\n```ts\nconst state = $({ user: { name: "Ada", address: { city: "London" } } }, "user");\n\nstate.user = { name: "Grace", address: { city: "Arlington" } }; // ✅ replace the object\n// @ts-expect-error\nstate.user.name = "Grace"; // ❌ its own keys are read-only\n\n// Objects inside an array: replace the array\ninterface Todo { id: number; done: boolean } // @hide\nconst todos = $({ items: [] as Todo[] }, "items");\ntodos.items = todos.items.map((t) => (t.id === 1 ? { ...t, done: true } : t));\n\n// Or make one object\'s keys writable with Mut()\nconst prefs = $({ settings: Mut({ theme: "dark" }) });\nprefs.settings.theme = "light";\n```\n\nLiteral types widen at a mutable key, as they do for primitives: `state.user.name` is a `string`, so any name can be assigned. A declared union of literals is kept.\n\n## Unions\n\nA store is typed like the plain object it wraps, so a field that holds a union keeps each member\'s fields and narrows on its tag:\n\n```ts\ntype Load =\n  | { status: "loading" }\n  | { status: "ready"; items: string[] }\n  | { status: "error"; message: string };\n\nconst page = $({ load: { status: "loading" } as Load }, "load");\n\nif (page.load.status === "ready") {\n  console.log(page.load.items.length); // narrowed: items exists here\n}\npage.load = { status: "error", message: "Offline" }; // replace the whole value\n```\n\nChange a union by replacing the value, never by writing its tag: a member\'s keys are read-only, so `page.load.status = "ready"` is a compile error. `Match` reads a union straight from a store field; see [discriminated unions](control-flow.md#discriminated-unions).\n\n## Snapshots and raw values\n\nSpreading a store gives a non-reactive snapshot of its top-level values. Nested objects in it are still the store\'s proxies:\n\n```ts\nconst user = $({ name: "Ada", age: 36 });\nconst snapshot = { ...user };     // plain object, not reactive\nconst copy = $({ ...user });      // a new store over the same values\n```\n\n`store.$raw` returns the object the store wraps. A fully read-only store (`$(obj)` with no mutable keys) **freezes the object you pass in** and replaces its nested objects with read-only proxies, so its `$raw` still contains proxies. Stores with mutable keys leave the object as it is, and write through to it: a store made from a shared object changes that object. Make it from a copy:\n\n```ts\nconst DEFAULTS = { fontSize: 16, dark: false };\n\nconst settings = $({ ...DEFAULTS }, "fontSize", "dark"); // ✅ DEFAULTS stays 16\nsettings.fontSize = 18;\n// ❌ $(DEFAULTS, "fontSize", "dark"): the write would change DEFAULTS too, so the next store made from it starts at 18\n```\n\nFor a plain deep copy to hand to other code, use `JSON.parse(JSON.stringify(store))`.\n\n## Pitfalls\n\n> [!WARNING]\n> **Destructuring breaks reactivity.** `const { name } = user` copies the current value once. Read `user.name` where you need it, inside the binding or effect.\n\n- A store tracks **keys**, not deep equality. Assigning an equal-but-new object notifies readers.\n';var cs='# Control flow\n\n`Show`, `Each` and `Match` change the **structure** of the page when state changes. Each drops a marker into the DOM and re-renders only its own region.\n\n> [!TIP]\n> Use them only for structure that depends on reactive state. For structure that\'s fixed once rendered, plain `if`, `for` and `forEach` are simpler and faster.\n\n```ts\nconst items = ["Apple", "Banana", "Cherry"];\nconst showFooter = true;\n\nul(() => items.forEach((item) => li(item))); // static list: plain loop\nif (showFooter) p("Thanks for visiting");     // static condition: plain if\n```\n\n## Show\n\n`Show(when, render)` renders `render` while `when()` is truthy. With `{ then, else }`, it switches between two branches:\n\n```ts\nconst loggedIn = $(Mut(false));\n\nShow(loggedIn, () => p("Welcome back"));\n\nShow(() => loggedIn.value, {\n  then: () => button("Log out", () => (loggedIn.value = false)),\n  else: () => button("Log in", () => (loggedIn.value = true)),\n});\n```\n\nA branch re-renders only when the condition flips between truthy and falsy. Changes inside a branch flow through that branch\'s own bindings. When a branch is removed, its effects and cleanups are disposed.\n\n### The shown value\n\nThe branch receives a signal of the value, **narrowed**: `null`, `undefined`, `false`, `0` and `""` are removed from its type, so a nullable value needs no `!`:\n\n```ts\ntype User = { name: string; role: "admin" | "member" };\nconst session = $({ user: null as User | null }, "user");\n\nShow(() => session.user, (user) => {\n  p($(() => `Signed in as ${user.value.name}`)); // user: Signal<User>\n});\n```\n\nIt\'s a signal rather than a plain value because the branch doesn\'t re-render while the value stays truthy: when `session.user` changes to another user, bindings that read `user.value` update. After the branch is removed, the signal keeps its last value.\n\n### Narrowing with a type predicate\n\nPass a type predicate before the branches to show only values it accepts, narrowed to the type it guards:\n\n```ts\ntype User = { name: string; role: "admin" | "member" }; // @hide\nconst session = $({ user: null as User | null }, "user"); // @hide\ntype Admin = User & { role: "admin" };\nconst isAdmin = (u: User | null): u is Admin => u?.role === "admin";\n\nShow(() => session.user, isAdmin, {\n  then: (admin) => p($(() => `${admin.value.name} can manage users`)), // admin: Signal<Admin>\n  else: () => p("Ask an admin for access"),\n});\n```\n\n## Each\n\n`Each(items, render, key?)` renders one block per item and keeps the blocks in sync with the array. `items` can be an array, a function that returns one, or a signal.\n\n```ts\ninterface Todo { id: number; text: string } // @hide\nconst todos = $({ items: [] as Todo[] }, "items");\n\nul(() => {\n  Each(() => todos.items, (todo) => {\n    li(todo.text);\n  });\n});\n```\n\n### Keys\n\n`Each` reconciles by key. Items whose key is still present keep their DOM nodes and aren\'t re-rendered, so their input state and running transitions are kept. Only new items render, and only removed items are disposed. A kept row that moves is re-inserted, which in browsers can drop focus inside it; rows that stay in place keep focus and scroll position.\n\nKeys are automatic:\n\n- **Objects** are keyed by identity. A new object (for example after `{ ...todo, done: true }`) is a new item.\n- **Primitives** are keyed by value: `"apple"` and `42` are their own keys.\n\nPass a key function when the automatic keys collide: duplicate primitive values, or the same object listed more than once. Keys must be unique.\n\n```ts\ninterface Todo { id: number; text: string } // @hide\nconst todos = $({ items: [] as Todo[] }, "items"); // @hide\nEach(\n  () => todos.items,\n  (todo) => li(todo.text),\n  (todo) => todo.id,\n);\n\nconst tags = ["new", "sale", "new"]; // duplicate primitive values\nEach(tags, (tag) => span(tag), (tag, index) => `${tag}-${index}`);\n```\n\nThe key function isn\'t tracked: `Each` re-runs when the array changes, not when a field the key reads changes. Key by something that stays the same for the item\'s lifetime, such as an id.\n\nWith a key function, an item whose key matches but whose object changed is re-rendered, so rows never show stale data. This means a key function doesn\'t keep rows for refetched data: objects recreated from a server response re-render even when their ids match. To keep those rows, keep the objects that didn\'t change (reuse the previous object for an id whose fields are the same).\n\n> [!NOTE]\n> The `index` argument is the item\'s position when its row rendered. Rows that are kept aren\'t re-rendered when they move, so don\'t use `index` to identify an item later; use the item or its id.\n\n| Good keys | Bad keys |\n|---|---|\n| `(item) => item.id` | `(item, index) => index` (rows follow positions, not items) |\n| `(item) => item.uuid` | `() => Math.random()` (nothing is ever reused) |\n| `(item) => item.category + "/" + item.slug` | `(item) => item.category` (collides) |\n\nReconciliation moves the fewest nodes it can (it keeps the longest run of items already in order). Adding or removing one item among thousands touches one row.\n\nTo highlight the selected row of a long list, use [`selector`](reactivity.md#selection-one-value-many-keys): a selection change then updates two rows, not every row.\n\n## Match\n\n`Match(value, cases)` renders the case that matches the current value, and returns a signal of that case\'s result. `value` is a signal or a function. Matching is checked like a `switch` over a union:\n\n- Case names must be values of the matched type. A misspelled case is a compile error.\n- A finite union (`"a" | "b"`, `boolean`, `0 | 1 | 2`, `T | null`) must handle every value, unless `_` handles the rest. A missing case is a compile error that names it.\n- Open types (`string`, `number`) always need `_`.\n- The result type is the union of what the cases return.\n\n### Unions\n\n```ts\ntype Status = "idle" | "loading" | "error";\nconst status = $(Mut<Status>("idle"));\n\nMatch(status, {\n  idle: () => p("Ready"),\n  loading: () => p("Loading…"),\n  error: () => p("Something went wrong"),\n});\n\n// @ts-expect-error\nMatch(status, { idle: () => p("Ready"), loading: () => p("…") }); // ❌ property \'error\' is missing\n```\n\n### Strings\n\nA plain `string` is open, so `_` is required:\n\n```ts\ndeclare function Home(): HTMLElement; // @hide\ndeclare function Docs(): HTMLElement; // @hide\ndeclare function NotFound(): HTMLElement; // @hide\nconst route = $(Mut("#home"));\n\nMatch(route, {\n  "#home": () => Home(),\n  "#docs": () => Docs(),\n  _: () => NotFound(),\n});\n```\n\n### Booleans\n\nBooleans are matched by name:\n\n```ts\nconst online = $(Mut(true));\n\nconst label = Match(online, {\n  true: () => "Online",\n  false: () => "Offline",\n}); // Signal<string>\n```\n\n### Numbers and ranges\n\nBesides exact values, number cases can be comparisons (`"<18"`, `">=65"`) or ranges: `"18..64"` is inclusive, and interval notation picks each end with `[`/`]` (inclusive) or `(`/`)` (exclusive). Exact values are tried first, then patterns in the order written. A malformed pattern is a compile error.\n\n```ts\nconst age = $(Mut(25));\n\nMatch(age, {\n  "<13": () => "Child",\n  "[13..18)": () => "Teen",\n  "[18..65)": () => "Adult",\n  _: () => "Senior",\n});\n```\n\n### Discriminated unions\n\nPass the name of the tag field before the cases. Each case receives a signal of its own member, so its fields are typed without casts:\n\n```ts\ntype Load =\n  | { status: "loading" }\n  | { status: "ready"; items: string[] }\n  | { status: "error"; message: string };\n\ndeclare const load: Signal<Load>; // @hide\nMatch(load, "status", {\n  loading: () => p("Loading…"),\n  ready: (s) => ul(() => s.value.items.forEach((item) => li(item))),\n  error: (s) => p(s.value.message),\n});\n```\n\n`load` can be any signal or function that returns a `Load`, including a store field: `Match(() => page.load, "status", { … })`, where `page.load` holds the union ([Unions](stores.md#unions)). [Loading data](../examples.md#loading-data) shows the pattern.\n\nWhen the value changes to a different tag, the case switches. Replace the value to change its tag (`page.load = { status: "ready", items }`); don\'t change the tag of an object in place.\n\n### The case\'s value\n\nEvery case receives a signal of the matched value, narrowed to that case (`_` receives the full type). A case re-renders only when the **matched case** changes, so read the signal inside a binding to follow changes within the same case:\n\n```ts\nconst age = $(Mut(25)); // @hide\nMatch(age, {\n  "[18..65)": (a) => p($(() => `Adult, ${a.value}`)), // updates as age changes within 18..64\n  _: (a) => p(a),\n});\n```\n\n### Match as a value\n\nBecause `Match` returns a signal, it works anywhere a reactive value does. It still drops its markers into the current parent where it\'s called, so call it inside the element it belongs to:\n\n```ts\nconst score = $(Mut(10));\n\np({\n  textContent: Match(score, {\n    10: () => "Perfect score!",\n    0: () => "Maybe next time…",\n    _: (s) => `Score: ${s.value}`,\n  }),\n});\n```\n\n## Catch\n\n`Catch(render, fallback)` is an error boundary. If `render` throws, or an effect, binding or control-flow block inside it throws later, the content is disposed and `fallback(error, reset)` renders in its place. `reset()` tries the content again:\n\n```ts\ntype Point = { x: number; y: number };\ndeclare function Chart(points: Point[]): void; // @hide\nconst data = $({ points: [] as Point[] }, "points");\n\nCatch(\n  () => Chart(data.points),\n  (error, reset) =>\n    div({ class: "error" }, () => {\n      p(`The chart failed: ${String(error)}`);\n      button("Try again", reset);\n    }),\n);\n```\n\n- The nearest boundary handles the error. An error thrown by a fallback goes to the next `Catch` up.\n- Without a boundary, an error thrown during an update propagates to the code that wrote the signal, as before.\n- Event handlers, timers and promise callbacks run outside the render tree, so `Catch` doesn\'t see their errors. Handle those where they happen; for requests, [`resource`](reactivity.md#async-data) turns failures into its `error` state.\n- [`fia-analyzer`](type-safety.md) checks the content and the fallback, and takes them for two states of the page that are never there together. What has to be there always, such as a label or the button in a clickable card, may be in the content, but then the fallback needs its own.\n\n## Portal\n\n`Portal(target, render)` renders content into another element, typically `document.body` for modals, toasts and menus that must escape `overflow: hidden` or a stacking context. The content still belongs to the component that rendered it: it sees that component\'s [context](components.md#context), and it\'s removed when the component is. Events are the exception: they go up through the document, so a handler around the `Portal` doesn\'t hear them. Put the handler inside ([W117](../errors.md#w117)).\n\n```ts\nconst ui = $({ open: false }, "open");\n\nbutton("Open", () => (ui.open = true));\nShow(() => ui.open, () => {\n  Portal(document.body, () =>\n    div({ class: "modal", role: "dialog", ariaModal: true, ariaLabel: "Example" }, () => {\n      p("Rendered at the end of <body>");\n      button("Close", () => (ui.open = false));\n    }),\n  );\n});\n```\n\n`target` can also be a selector string, in which case `Portal` returns a `Result<void, FiaError<"E103">>` ([E103](../errors.md#e103) when nothing matches). Passing an `Element` returns `void`.\n';var hs=`# Components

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
- **Accept signals for values that change**, and plain values for those that don't. The type says which: \`Signal<T>\` to read, \`WritableSignal<T>\` to read and write. Passing a read-only signal where a \`WritableSignal<T>\` is asked for is a compile error.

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

A layout component takes a callback and calls it where the content goes, just like the element functions do. [\`fia-analyzer\`](type-safety.md#fia-check) follows it, so content that isn't allowed where the component puts it is an error at compile time:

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
    button("−", { ariaLabel: "One less", onclick: () => set(count.value - 1) });
    span(count);
    button("+", { ariaLabel: "One more", onclick: () => set(count.value + 1) });
  });
}
\`\`\`

Shared state can live in a module, a store passed down as a prop, or a signal created by the parent. For values many components deep in the tree need (the signed-in user, a theme, a service), use context.

## Context

\`createContext\` makes a typed key. \`provide(key, value, fn)\` sets the value for everything \`fn\` renders, however deep, and \`useContext(key)\` reads the nearest one:

\`\`\`ts
type User = { name: string };
const UserContext = createContext<User>("User");                        // returns User | undefined
const ThemeContext = createContext<"light" | "dark">("Theme", "light"); // has a default

function Greeting() {
  const user = useContext(UserContext); // User | undefined
  return p(user ? \`Hello, \${user.name}\` : "Hello, guest");
}

provide(UserContext, { name: "Ada" }, () => {
  div(() => {
    Greeting();
    p(useContext(ThemeContext)); // "light": nothing provides it, so the default
  });
});
\`\`\`

- A context with a default always returns \`T\`. A context without a default returns \`T | undefined\`, so a missing provider is handled in the types rather than throwing at run time.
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

## Components in a package

Components are functions, so sharing them takes nothing special: export them, and publish the package. Its declaration files don't say what a component renders, though, so publish the [summary](type-safety.md#fia-check-packages) that \`fia-analyzer --components\` writes too. Then a mistake in how an app calls your component, such as a button without a name, fails the app's check instead of reaching its users.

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

const mounted = mount(App, "#app");
if (!mounted.ok) console.error(mounted.error.message);
\`\`\`
`;var us="# Accessibility\n\nFia checks accessibility at every stage: the types reject inaccessible markup as you write it, development builds audit the rendered page after every change, and tests fail when the UI breaks WCAG. The standard is **WCAG 2.2 level AA**, the level the European Accessibility Act, the ADA and Section 508 point to.\n\n| Stage | What checks it | What it catches |\n|---|---|---|\n| Writing code | The types | Images without `alt`, frames without a title, pages without a language, roles and ARIA props an element can't have, invalid ARIA values, roles missing a required name or state |\n| Writing code | [`fia-analyzer`](type-safety.md#names) | Buttons, links, fields, headings and dialogs that aren't sure to have a name, through your components |\n| Developing | `enableDiagnostics()` from `fia/dev` | Every rule below, live in the console, after each DOM change |\n| Building | [`fia build`](dev-and-build.md#fia-build) | Most rules below, on the prerendered page: the build stops |\n| Testing | `expectAccessible()` from `fia/testing` | Every rule below, as a failing test |\n| Anywhere | `audit()` from `fia/a11y` | Every rule below, as data |\n\nNone of it reaches production: the audit lives in its own entry point, so it adds nothing to your bundle.\n\n## In the types\n\nMany accessibility mistakes are compile errors in Fia.\n\n`img` requires `alt` in every form. Say what the image shows or does, or pass `\"\"` for a purely decorative image so screen readers skip it:\n\n```ts\nimg({ src: \"/team.jpg\", alt: \"The team at the 2025 offsite\" });\nimg(\"/avatar.png\", \"Your profile picture\");\nimg({ src: \"/divider.svg\", alt: \"\" }); // decorative\n\n// @ts-expect-error - an image needs alt text\nimg({ src: \"/team.jpg\" });\n```\n\nThese don't compile either:\n\n```ts\n// @ts-expect-error - a button needs content or a name\nbutton();\n// @ts-expect-error - so does a link\na(\"/pricing\");\n// @ts-expect-error - a frame needs a title\niframe({ src: \"/map\" });\n// @ts-expect-error - a page needs a language\nhtml({ class: \"dark\" });\n// @ts-expect-error - a positive tabIndex breaks the focus order\nbutton(\"Next\", { tabIndex: 2 });\n// @ts-expect-error - sound may not start by itself: add muted\nvideo({ src: \"/intro.mp4\", autoplay: true });\n```\n\nEach element takes only the roles it may have and the ARIA props its role supports, with the values the spec allows. A role gets the attributes it requires: a `listbox`, `dialog` or `slider` without a name doesn't compile, nor does a `checkbox` role without `aria-checked`.\n\n```ts\n// @ts-expect-error - a plain div can't have a name: give it a role\ndiv({ ariaLabel: \"Tools\" });\n// @ts-expect-error - only the button that opens a panel is expanded\ndiv({ role: \"region\", ariaLabel: \"Filters\", ariaExpanded: true });\n// @ts-expect-error - a button can't be a heading\nbutton(\"Details\", { role: \"heading\", ariaLevel: 2 });\n```\n\n See [Type safety](type-safety.md#aria).\n\n## At compile time\n\nTypes see one call at a time. Whether a field has a label often depends on the component around it, so [`fia-analyzer`](type-safety.md#names) works out what your components render and checks it there: names and labels, roles and what belongs in them, ids and what points at them, headings, tables, landmarks, the page itself, and whether everything [a mouse can do](type-safety.md#keyboard) works from the keyboard too. It rejects what it can't prove: a button whose only text may be empty, or is there only some of the time, is an error, and the message says which value to fix. Apps made with `bun create fia` run it in `bun run check`, and the [VS Code extension](type-safety.md#fia-check-editor) shows its errors as you type.\n\nIt also checks what isn't written with Fia's functions:\n\n- **Markup in strings**, in `innerHTML` and `insertAdjacentHTML()`: templates, `rows.map(...).join(\"\")`, and functions of your project that return markup. A problem is reported at the tag, inside the string.\n- **Elements made by hand**, with `document.createElement()`, `append()` and `setAttribute()`.\n- **The `index.html` your app is mounted into.** It is found by itself, next to the entry, above it, or in `public/`, and checked with the app inside, so `main` can be in either file. `<!-- @fia-allow W231: reason -->` on the line above allows a rule there.\n\n```ts\nconst list = ul();\nlist.innerHTML = `<li><button><svg viewBox=\"0 0 8 8\"></svg></button></li>`; // ❌ W203: the button has no name\n```\n\nWhat it can't follow is markup from somewhere else, such as a Markdown renderer or a package's component. The audit covers those when they are on the page.\n\n## While you develop\n\n`enableDiagnostics()` from `fia/dev` audits the page after every render and DOM change, and logs each problem once, with the element, so you can reveal it in the browser's inspector:\n\n```ts\nimport { enableDiagnostics } from \"fia/dev\";\n\nif (location.hostname === \"localhost\") enableDiagnostics();\n```\n\n```text\n[Fia W219] <div class=\"card\"> (\"Project Apollo\") has a click handler but isn't a control, so keyboard and screen-reader users can't use it. Use button() for actions and a() for navigation: they take focus and fire click on Enter and Space by themselves. ... (WCAG 2.1.1) See https://o-sofos.github.io/fia/#/errors#w219\n```\n\nThe audit is on by default. The `a11y` option takes the same options as `audit()`, or `false` to turn it off:\n\n```ts\nimport { enableDiagnostics } from \"fia/dev\"; // @hide\nenableDiagnostics({ a11y: { level: \"AAA\" } });           // stricter contrast\nenableDiagnostics({ a11y: { disable: [\"heading-order\"] } });\nenableDiagnostics({ a11y: false });\n```\n\nProjects made with `bun create fia` turn diagnostics on in development already.\n\n## In tests\n\n`expectAccessible()` from `fia/testing` fails the test with every violation, each with its fix. Check each state of a component, not only the first render:\n\n```ts\nimport { expectAccessible, fire, render } from \"fia/testing\";\ndeclare function test(name: string, fn: () => void): void; // @hide\ndeclare function App(): HTMLElement; // @hide\n\ntest(\"the todo list is accessible\", () => {\n  const view = render(() => App());\n  expectAccessible(view);\n\n  fire.input(view.get(\"input[type=text]\"), \"Write tests\");\n  fire.submit(view.get(\"form\"));\n  expectAccessible(view); // with a todo in the list\n\n  view.dispose();\n});\n```\n\nPass `document` instead of a render result to add the page-level rules (`<html lang>`, `<title>`, zoom, landmarks, focus styles in stylesheets).\n\n## Running the audit yourself\n\n`audit(root, options)` from `fia/a11y` returns the violations as data, for a custom report, a CI script, or a browser extension of your own. Each `A11yViolation` has the `code`, `rule` id, `wcag` criterion, `level`, `element` and the full `message`:\n\n```ts\nimport { audit } from \"fia/a11y\";\n\nfor (const v of audit(document)) {\n  console.warn(`${v.code} ${v.rule} (WCAG ${v.wcag})`, v.element);\n}\n```\n\n`AuditOptions` has three settings:\n\n- `level`: a `WcagLevel`, `\"A\"`, `\"AA\"` (the default) or `\"AAA\"`. AAA raises the contrast minimum to 7:1.\n- `bestPractices`: run the rules marked as best practice below. Default `true`.\n- `disable`: rule ids or codes to skip, such as `[\"color-contrast\"]` or `[\"W224\"]`.\n\n`A11Y_RULES` lists every rule as an `A11yRule` with its code, id, criterion, level and title. Two helpers are exported too. `contrastRatio(foreground, background)` measures a colour pair the way WCAG does, so you can check a palette before it ships. `accessibleName(element)` returns what a screen reader announces for an element.\n\n```ts\nimport { accessibleName, contrastRatio } from \"fia/a11y\";\nimport { query } from \"fia\";\n\ncontrastRatio(\"#767676\", \"#ffffff\"); // 4.54: passes AA for body text\nconst close = query(\"dialog button\");\nif (close.ok) accessibleName(close.value); // \"Close dialog\"\n```\n\n## The rules\n\nEach rule links to its entry on the [errors page](../errors.md#accessibility), which explains the problem and the fix. The page also lists [which of them fail the build](../errors.md#caught-by) before the page ever renders.\n\n| Code | Rule | WCAG | What it requires |\n|---|---|---|---|\n| [W201](../errors.md#w201) | `img-alt` | 1.1.1 A | Images, image buttons, image-map areas, objects, embeds and `role=\"img\"` have a text alternative; drawings have one or are hidden |\n| [W202](../errors.md#w202) | `alt-text-quality` | 1.1.1 A | Alt text isn't a file name or a placeholder word |\n| [W203](../errors.md#w203) | `button-name` | 4.1.2 A | Buttons and `summary` have an accessible name |\n| [W204](../errors.md#w204) | `link-name` | 2.4.4 A | Links have an accessible name |\n| [W205](../errors.md#w205) | `form-label` | 3.3.2 A | Form fields have a label; a placeholder isn't one |\n| [W206](../errors.md#w206) | `frame-title` | 4.1.2 A | Frames have a title |\n| [W207](../errors.md#w207) | `html-lang` | 3.1.1 A | The page declares a valid language |\n| [W208](../errors.md#w208) | `lang-valid` | 3.1.2 AA | `lang` attributes are valid language tags |\n| [W209](../errors.md#w209) | `document-title` | 2.4.2 A | The page has a title |\n| [W210](../errors.md#w210) | `heading-order` | 1.3.1, best practice | Heading levels go down one at a time |\n| [W211](../errors.md#w211) | `empty-heading` | 2.4.6 AA | Headings have text |\n| [W212](../errors.md#w212) | `list-structure` | 1.3.1 A | Lists contain list items, and list items sit in lists |\n| [W213](../errors.md#w213) | `table-headers` | 1.3.1 A | Data tables have header cells with text and a valid scope, and a `caption` for a title |\n| [W214](../errors.md#w214) | `duplicate-id` | 4.1.2 A | Ids are unique |\n| [W215](../errors.md#w215) | `aria-valid` | 4.1.2 A | Roles and ARIA attributes exist and have valid values |\n| [W216](../errors.md#w216) | `aria-required` | 4.1.2 A | Roles have the states they require |\n| [W217](../errors.md#w217) | `aria-idref` | 1.3.1 A | ARIA, `label for` and `headers` references point at existing ids |\n| [W218](../errors.md#w218) | `aria-hidden-focus` | 4.1.2 A | Content hidden from screen readers can't take focus |\n| [W219](../errors.md#w219) | `keyboard-click` | 2.1.1 A | Anything with a click handler is a control, or contains one |\n| [W220](../errors.md#w220) | `tabindex-positive` | 2.4.3 A | No positive `tabindex` |\n| [W221](../errors.md#w221) | `role-focusable` | 2.1.1 A | Elements with a widget role can take focus |\n| [W222](../errors.md#w222) | `focus-visible` | 2.4.7 AA | Focus outlines aren't removed without a replacement |\n| [W223](../errors.md#w223) | `nested-interactive` | 4.1.2 A | Buttons and links don't contain other controls |\n| [W224](../errors.md#w224) | `color-contrast` | 1.4.3 AA (1.4.6 AAA) | Text contrasts enough with its background |\n| [W225](../errors.md#w225) | `media-captions` | 1.2.2 A | Videos have captions |\n| [W226](../errors.md#w226) | `media-autoplay` | 1.4.2 A | Nothing plays sound by itself |\n| [W227](../errors.md#w227) | `meta-viewport` | 1.4.4 AA | The page can be zoomed |\n| [W228](../errors.md#w228) | `meta-refresh` | 2.2.1 A | The page doesn't refresh or redirect on a timer |\n| [W229](../errors.md#w229) | `no-blink` | 2.2.2 A | Nothing blinks or scrolls without a way to stop it |\n| [W230](../errors.md#w230) | `autocomplete-valid` | 1.3.5 AA | `autocomplete` uses valid autofill tokens |\n| [W231](../errors.md#w231) | `landmark-main` | 2.4.1, best practice | The page has a main landmark |\n| [W232](../errors.md#w232) | `aria-name` | 4.1.2 A | Dialogs and custom widgets have an accessible name |\n| [W233](../errors.md#w233) | `label-in-name` | 2.5.3 A | A control's accessible name contains its visible label |\n| [W234](../errors.md#w234) | `page-has-heading-one` | 1.3.1, best practice | The page has a level-1 heading |\n| [W235](../errors.md#w235) | `multiple-h1` | 1.3.1, best practice | The page has at most one level-1 heading |\n| [W236](../errors.md#w236) | `aria-allowed-role` | 4.1.2, best practice | Elements have a role they may have, and one ARIA still has |\n| [W237](../errors.md#w237) | `aria-name-allowed` | 4.1.2 A | Only elements that can have a name are given one |\n| [W238](../errors.md#w238) | `aria-allowed-attr` | 4.1.2 A | ARIA attributes fit the element's role |\n| [W239](../errors.md#w239) | `aria-required-parent` | 1.3.1 A | Roles such as `tab` and `option` are inside the role they belong to |\n| [W240](../errors.md#w240) | `aria-required-children` | 1.3.1 A | Roles such as `tablist` and `menu` contain what they are made of |\n| [W241](../errors.md#w241) | `label-control` | 1.3.1 A | Labels label a control |\n| [W242](../errors.md#w242) | `link-href` | 4.1.2, best practice | Links go somewhere, a skip link too |\n| [W243](../errors.md#w243) | `landmark-unique` | 1.3.1, best practice | Landmarks of a kind have different names |\n| [W250](../errors.md#w250) | `landmark-content` | 1.3.1, best practice | Content is in a landmark |\n| [W251](../errors.md#w251) | `alt-repeats-text` | 1.1.1, best practice | Alt text doesn't repeat the text next to it |\n| [W252](../errors.md#w252) | `scroll-focus` | 2.1.1 A | A keyboard can scroll what scrolls |\n| [W254](../errors.md#w254) | `aria-conflict` | 4.1.2 A | ARIA doesn't contradict the element |\n| [W264](../errors.md#w264) | `password-manager` | 3.3.8 AA | Password managers can fill in passwords |\n| [W267](../errors.md#w267) | `field-contrast` | 1.4.11 AA | People can see where a field is |\n| [W268](../errors.md#w268) | `link-in-text` | 1.4.1 A | More than color tells links in text apart |\n| [W273](../errors.md#w273) | `visual-order` | 2.4.3 A | Tab follows the order people see |\n| [W275](../errors.md#w275) | `target-size` | 2.5.8 AA | What people press is large enough |\n\nThese depend on what a handler does, which the rendered page doesn't show. `fia-analyzer` reads it from the source:\n\n| Code | WCAG | What it requires |\n|---|---|---|\n| [W244](../errors.md#w244) | 2.1.1 A | What hovering does, focus or a press does too |\n| [W245](../errors.md#w245) | 2.5.2 A | Actions wait for the release, so people can slide off to cancel |\n| [W246](../errors.md#w246) | 2.1.4 A | One-character shortcuts for the whole page can be turned off |\n| [W247](../errors.md#w247) | 2.5.7 AA | What dragging does, a button or key does too |\n| [W248](../errors.md#w248) | 2.1.1, best practice | Custom widgets have the keys their role promises |\n| [W253](../errors.md#w253) | 4.1.2 A | A control that turns something on and off says which it is |\n| [W254](../errors.md#w254) | 4.1.2 A | A control that says it is disabled doesn't act |\n| [W255](../errors.md#w255) | 2.4.3 A | A button that is gone once pressed hands focus on |\n| [W256](../errors.md#w256) | 2.4.3 A | Dialogs take focus and close on Escape |\n| [W257](../errors.md#w257) | 3.3.1 A | A field says when it is wrong, and points at its error |\n| [W258](../errors.md#w258) | 4.1.3 AA | Messages that come up are read out |\n| [W259](../errors.md#w259) | 2.1.2 A | Tab leaves every element |\n| [W260](../errors.md#w260) | 2.2.1 A | No timer leaves the page, or takes a control away |\n| [W261](../errors.md#w261) | 2.2.2 A | What moves by itself can be paused |\n| [W262](../errors.md#w262) | 2.5.1 A | What two fingers do, a button does too |\n| [W263](../errors.md#w263) | 3.2.1 and 3.2.2 A | Focus and changes don't leave the page |\n| [W264](../errors.md#w264) | 3.3.8 AA | Passwords can be pasted and filled in |\n| [W265](../errors.md#w265) | 1.4.13 AA | What shows on hover can be closed and pointed at |\n\nAnd these it reads from your CSS, in `style`, `style()` and the files your app imports. The page shows them only at some sizes or in some states:\n\n| Code | WCAG | What it requires |\n|---|---|---|\n| [W266](../errors.md#w266) | 2.1.1 A | What `:hover` shows, focus shows too |\n| [W269](../errors.md#w269) | 1.4.4 AA | Text grows when people zoom in |\n| [W270](../errors.md#w270) | 1.4.10 AA | Content fits a screen of 320 pixels |\n| [W271](../errors.md#w271) | 1.4.12 AA | Text isn't cut off when it takes more room |\n| [W272](../errors.md#w272) | 2.3.1 A | Nothing flashes more than three times a second |\n| [W274](../errors.md#w274) | 2.4.11 AA | Bars don't cover what has focus |\n\nIt also reports the words a quick fix left for you to replace, which on the page look like any other text:\n\n| Code | WCAG | What it requires |\n|---|---|---|\n| [W249](../errors.md#w249) | 2.4.6 AA, 1.1.1 A | Names, labels and headings are your words, not a quick fix's |\n\nLast, it [asks about](type-safety.md#review) what no tool can judge. These are questions for you, and never fail a build:\n\n| Code | WCAG | What it asks for |\n|---|---|---|\n| [W276](../errors.md#w276) | 2.4.4 A | Links say where they go |\n| [W277](../errors.md#w277) | 2.4.6 AA, 2.4.4 A | Controls that do different things have different names |\n| [W278](../errors.md#w278) | 2.4.6 AA | Names are words that say what a control does |\n| [W279](../errors.md#w279) | 3.1.2 AA | Words in another language say which |\n| [W280](../errors.md#w280) | 1.1.1 A | Alt text says what the image shows |\n| [W281](../errors.md#w281) | 1.1.1, 1.2.1 and 1.2.2 A | Drawings, sound and video have an alternative |\n| [W282](../errors.md#w282) | 1.3.1 A | What looks like a heading, list or paragraph is one |\n| [W283](../errors.md#w283) | 1.3.1 A | Choices say what they are for |\n| [W284](../errors.md#w284) | 3.3.2 and 2.5.3 A | A field and its label agree |\n| [W285](../errors.md#w285) | 1.3.5 AA | Browsers can fill in what they know about people |\n| [W286](../errors.md#w286) | 1.3.3 A | Instructions don't take seeing the page |\n| [W287](../errors.md#w287) | 2.4.3 A | Tab stops only where there is something to do |\n| [W288](../errors.md#w288) | 2.2.1 A | People have time to read messages |\n| [W289](../errors.md#w289) | 2.4.2 A | Titles tell pages apart |\n\nContent that is hidden (`hidden`, `display: none`, `aria-hidden=\"true\"`, `inert`) is skipped wherever the rule allows. Fia registers every `on*` handler itself, so the audit knows which elements react to clicks (W219). A handler on a container that holds a real control is [event delegation](../errors.md#w219), and passes.\n\n## What no tool can check {#by-hand}\n\nAn automated audit catches the mistakes a machine can see. Many WCAG criteria need a person's judgement, and passing the audit is where testing starts, not where it ends. Before you ship, check by hand:\n\n- **Alt text is accurate.** The audit can tell that alt text exists, not that it describes the image. `fia-analyzer` [asks](type-safety.md#review) when it has a reason to doubt it.\n- **Keyboard flow.** Tab through every screen: the order follows the reading order, focus is always visible, nothing traps it, and dialogs move focus in and give it back when they close.\n- **Screen reader.** Use the main tasks with VoiceOver, NVDA or TalkBack. Listen for changes that happen silently, and announce them with `role: \"status\"` or `ariaLive: \"polite\"`.\n- **Zoom and reflow.** At 200% zoom and at a 320px-wide viewport, nothing is cut off and nothing needs scrolling in two directions.\n- **Colour alone.** Errors, required fields and states are not shown by colour alone.\n- **Motion.** Animations respect `prefers-reduced-motion`.\n- **Errors and help.** Form errors say what is wrong and how to fix it, next to the field, and link to it with `ariaDescribedBy`.\n- **Contrast the audit can't measure**, such as text over images and gradients, and the contrast of icons and focus rings against what's next to them (3:1, WCAG 1.4.11).\n\n## Patterns\n\nPrefer native elements: `button`, `a`, `input`, `select`, `dialog` and `details` come with focus, keyboard support and screen-reader semantics. Use an ARIA role only when no element fits.\n\n```ts\nconst open = $(Mut(false));\n\nbutton({\n  textContent: \"Menu\",\n  ariaExpanded: $(() => (open.value ? \"true\" : \"false\")),\n  ariaControls: \"main-menu\",\n  onclick: () => (open.value = !open.value),\n});\nnav({ id: \"main-menu\", ariaLabel: \"Main\", hidden: $(() => !open.value) }, () => {\n  ul(() => {\n    li(() => a(\"/\", \"Home\"));\n    li(() => a(\"/docs\", \"Docs\"));\n  });\n});\n```\n\nAnnounce changes that happen without a page load, such as a saved form or a filtered list, in a status region that exists before the change:\n\n```ts\nconst results = $(Mut(12));\np($(() => `${results.value} results`), { role: \"status\" });\n```\n";var ps=`# Performance

Fia is fast by construction: updates touch only the DOM that depends on what changed, and creating DOM is batched. This page explains the mechanisms, and the few habits that keep an app fast.

## Fine-grained updates

A component function runs once. What re-runs is each **binding**: the small effect that keeps one text node, attribute or property in sync with the signals it reads.

\`\`\`ts
const count = $(Mut(0));

div(() => {
  p($(() => \`Count: \${count.value}\`)); // the only thing that updates
  button("Add one", () => count.value++); // created once, never touched again
});
\`\`\`

There's no tree to diff, so the cost of an update is proportional to what changed, not to the size of the page.

## Batched DOM creation

An element is attached to its parent only after its children callback has run, so a whole subtree is built off the page and inserted in one operation: one layout, not one per element. The children go straight into their element while it's detached, which costs the browser no style or layout work. \`fragment(fn)\` gives the same single insertion to siblings rendered outside a children callback:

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

5. **Select with \`selector\`.** In a long list, \`$(() => selected.value === row.id)\` in every row re-checks every row on each change; [\`selector\`](reactivity.md#selection-one-value-many-keys) updates only the two rows that changed.

6. **Keep bindings narrow.** Bind the property that changes (\`textContent\`, one \`style\` property) rather than rebuilding an element in an effect.

## Measuring

The repository's benchmark suite compares builds against any git ref (\`bun run bench --against <ref>\`). See [Contributing](../contributing.md).

The comparison with other frameworks on the home page comes from [js-framework-benchmark](https://github.com/krausest/js-framework-benchmark), run in Chrome. The [benchmark folder](https://github.com/o-sofos/fia/tree/main/bench/frameworks) has every sample, how they were taken, and the command to run it yourself. It measures creating and changing a large table on one computer, so measure your own app before you decide anything on it.
`;var ms=`# Type safety

Fia is designed so that the compiler catches UI mistakes: a typo in a prop, a write to state that shouldn't change, a missing case, an event handler that assumes the wrong element. This page tours what's checked.

## Typed elements and props

Each element function knows its tag, so props are checked against that element's attributes and properties:

\`\`\`ts
input({ type: "email", ariaLabel: "Email", autocomplete: "email", required: true, maxLength: 120 });
a({ href: "/docs", target: "_blank", rel: "noopener", textContent: "Docs" });

// @ts-expect-error
img({ src: "/a.png", href: "/b" }); // ❌ img has no href
\`\`\`

An editor offers what the types accept: \`html({ })\` suggests \`lang\` and \`class\` but no ARIA props, because a page takes none, and \`div({ })\` has no \`href\` and no \`onload\`.

What you have written decides what comes next. An input's \`type\`, a link's \`rel\` and a button's \`type\` each bring their own props, and rule out the others':

\`\`\`ts
input({ type: "number", min: 0, max: 10, ariaLabel: "Guests" });
button({ type: "submit", textContent: "Save", formMethod: "post" });

// @ts-expect-error
input({ type: "checkbox", ariaLabel: "Agree", maxLength: 3 }); // ❌ a checkbox has no text to limit
// @ts-expect-error
button({ type: "button", textContent: "Save", formMethod: "post" }); // ❌ this button submits nothing
// @ts-expect-error
link({ rel: "stylesheet", href: "/app.css", sizes: "32x32" }); // ❌ sizes is for icons
\`\`\`

When a signal decides, only the props that every possible value allows compile:

\`\`\`ts
const shown = $(Mut(false)); // @hide
input({ type: $(() => (shown.value ? "text" : "password")), minLength: 8, ariaLabel: "Password" });
\`\`\`

To pass props through a component, type them with \`ElementProps\`:

\`\`\`ts
import { section, h2, type ElementProps } from "fia";

interface CardProps extends ElementProps<"section"> { heading: string }

const Card = ({ heading, ...rest }: CardProps, children: () => void) =>
  section(rest, () => {
    h2(heading);
    children();
  });
\`\`\`

The element functions return the specific element type (\`HTMLInputElement\`, \`HTMLAnchorElement\`, …), so references need no casts.

## Typed events

An element takes handlers for the events that reach it: its own, and those that bubble up from what is inside it. A \`div\` has \`onsubmit\`, since a form in it may be submitted, but not \`onload\`.

Handlers are typed for the element they're on. \`e.currentTarget\` is that element, and the event is the right subtype:

\`\`\`ts
input({
  ariaLabel: "Search",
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

\`aria*\` props take the values the ARIA spec allows, and roles are checked against their requirements. A role that needs an accessible name, such as \`progressbar\` or \`dialog\`, must get one:

\`\`\`ts
const open = $(Mut(false)); // @hide
button({ textContent: "Menu", ariaExpanded: $(() => (open.value ? "true" : "false")), ariaHasPopup: "menu" });
div({ role: "progressbar", ariaLabel: "Upload", ariaValueNow: 40 });
\`\`\`

Each element takes only the roles [ARIA in HTML](https://www.w3.org/TR/html-aria/) allows on it, and the ARIA props its role supports. Write the role first, and the editor offers the rest:

\`\`\`ts
declare function toggle(): void; // @hide
button("Dark mode", { role: "switch", ariaChecked: true }, toggle);

// @ts-expect-error
button("Dark mode", { role: "switch", ariaChecked: true, ariaPressed: true }, toggle); // ❌ a switch isn't pressed
// @ts-expect-error
button("Bold", { ariaChecked: true }); // ❌ a toggle button has ariaPressed
// @ts-expect-error
a({ href: "/", role: "heading", textContent: "Home" }); // ❌ a link can't be a heading
\`\`\`

\`img\` requires \`alt\` the same way. The types catch what can be known from one call. [\`fia-analyzer\`](#names) follows names and labels through your components, and the [accessibility audit](accessibility.md) checks the rendered page for the rest, such as contrast.

## Classes, attributes and lookups {#dom}

The props say how an element starts. From there you can change its classes and attributes as in the DOM. Only the \`id\` stays, because labels, links and lookups refer to it:

\`\`\`ts
declare const wide: boolean; // @hide
main({ id: "page", class: ["main", wide && "wide"], ariaBusy: false }, (el) => {
  el.classList.add("ready"); // any class
  el.classList.remove("wide");
  el.setAttribute("aria-busy", "true");
  el.title = "Loading";
  el.getAttribute("id"); // "page"
  // @ts-expect-error
  el.setAttribute("id", "other"); // ❌ an id stays
});
\`\`\`

A name with a part known at run time keeps its pattern, so ids that count along with a list are checked too:

\`\`\`ts
for (let i = 0; i < 3; i++) {
  li({ id: \`item-\${i}\`, class: \`item item-\${i}\` }, (el) => {
    if (el.id === "item-2") el.classList.add("last"); // ✅ \`item-\${number}\`
    // @ts-expect-error
    if (el.id === "item-x") return; // ❌ not a number
  });
}
\`\`\`

\`class\` takes a string, an array or an object, whichever reads best. They say where the element starts, and \`classList\` and \`className\` change it from there:

\`\`\`ts
main({ class: "card old" }, (el) => {
  el.classList.add("new");
  el.classList.remove("old");
  button("Seen", () => { el.classList.remove("new"); });
  button("Rename", () => {
    if (el.classList.contains("new")) el.title = "New"; // suggested: "card" and "new"
  });
});
\`\`\`

Inside the quotes, the [VS Code extension](#fia-check-editor) suggests the classes the element has by then. It follows what your code did before: \`classList\`, \`className\` and \`setAttribute("class", …)\`, in branches and handlers too. So \`contains()\` and \`remove()\` offer the classes the element has or may have, and \`add()\` those it doesn't have now but has elsewhere in your code. Without the extension the editor suggests none, since no type can follow what ran before.

A class name isn't empty and has no spaces. The browser throws at \`add("")\` and \`add("card new")\`, so neither compiles:

\`\`\`ts
div({ class: "card" }, (el) => {
  el.classList.add("new", "wide"); // ✅ each one by itself
  // @ts-expect-error
  el.classList.add("new wide"); // ❌ has a space
});
\`\`\`

When a signal decides the classes or an attribute, change the signal. It writes the whole value again each time, so what you changed by hand would be lost, and that doesn't compile:

\`\`\`ts
const open = $(Mut(false));
div({ class: { card: true, open } }, (el) => {
  open.value = true; // ✅ now "card open"
  // @ts-expect-error
  el.classList.add("open"); // ❌ a signal decides these classes: change the signal
  // @ts-expect-error
  el.classList.contains("opne"); // ❌ not one the signal can give
});
\`\`\`

Asking for a class the element can't have by then, or always has, is a mistake the types can't see. [\`fia-analyzer\`](#fia-check) follows the element and reports it ([W123](../errors.md#w123)):

\`\`\`ts
main({ class: "card old" }, (el) => {
  el.classList.remove("old");
  if (el.classList.contains("old")) return; // ❌ W123: always false, it was just removed
  if (el.classList.contains("card")) el.title = "Card"; // ❌ W123: always true, nothing takes it away
});
\`\`\`

What can change is typed as the DOM has it: \`getAttribute("title")\` is \`string | null\`, also when a prop gave the title. An \`id\`, and what a signal decides, are as precise as what you wrote: with \`ariaBusy: busy\`, a signal of booleans, \`getAttribute("aria-busy")\` is \`"true" | "false"\`. What the browser or a person changes isn't, even with a signal: an input's \`value\`, a checkbox's \`checked\`, a \`dialog\`'s \`open\`, and an \`href\` or \`src\`, which reads back as a full address.

Elements with different ids or attributes have different types. A list or a \`let\` that holds several kinds needs the plain one: \`const tabs: HTMLElement[] = [...]\`.

A form gives its controls as members, \`el.email\`, but the DOM's type for that is \`any\`, for every name. Fia leaves it out, so a misspelled member is an error. Look the control up instead: \`query("input[name=email]", el)\`.

### Looking something up {#query}

\`query()\`, \`queryAll()\` and \`closest()\` return a [\`Result\`](#result): you can't reach the element without handling that it isn't there. The selector decides its type:

\`\`\`ts
const settings = query("dialog.settings"); // Result<HTMLDialogElement, QueryError>
if (settings.ok) settings.value.showModal();

const fields = queryAll("form input, form select"); // (HTMLInputElement | HTMLSelectElement)[]

ul({
  onclick: (e) => {
    const row = closest("li", e.target); // Result<HTMLLIElement, QueryError>
    if (row.ok) console.log(row.value.dataset["id"]);
  },
}, () => { li({ "data-id": "a" }, () => button("Open")); });

// @ts-expect-error
query("buton.save"); // ❌ there is no <buton>
\`\`\`

A selector with no tag, such as \`"#save"\`, gives an \`Element\`. Name the tag, \`"button#save"\`, to get a \`HTMLButtonElement\`: there is no cast to write, and none to get wrong. [\`fia-analyzer\`](#fia-check) then checks that something in your project creates such an element, and reports a lookup that can never find one ([W124](../errors.md#w124)). It also follows when elements come and go, through timers, frames, promises and \`await\`: a lookup after the last one was removed is reported too ([W127](../errors.md#w127)).

### What is written in a prop {#grammars}

Many attributes take text with rules of its own. When it is written in the source, or put together from parts with known shapes, it is checked:

\`\`\`ts
input({ id: "born", type: "date", autocomplete: "bday", min: "1900-01-01", ariaLabel: "Born" });
time("Launch", { dateTime: "2026-03-01" });

// @ts-expect-error
div({ id: "my panel" }); // ❌ an id has no spaces
// @ts-expect-error
a({ href: "/", target: "_blnk", textContent: "Docs" }); // ❌ _blank
// @ts-expect-error
time("Launch", { dateTime: "March 1" }); // ❌ not a date a browser can read
\`\`\`

This covers ids and the props that refer to them, languages, dates, colours, MIME types, \`autocomplete\`, \`sandbox\`, \`srcset\`, \`sizes\`, \`integrity\` and an SVG \`viewBox\`. Text known only at run time passes. URLs, \`pattern\` and SVG path data aren't checked.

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

A read-only signal can't be passed to code that writes it either. A function that takes a \`WritableSignal<T>\` accepts only signals made with \`Mut\` or \`Shallow\`:

\`\`\`ts
const add = (signal: WritableSignal<number>) => { signal.value += 1; };

add($(Mut(0))); // ✅
// @ts-expect-error
add($(0)); // ❌ read-only
\`\`\`

## Exhaustive matching

\`Match\` checks case names against the matched type, requires every member of a finite union, and infers the result type. See [Control flow](control-flow.md#match).

## Error-first values: \`Result\` {#result}

Expected failures don't have to throw. Fia ships a small \`Result<T, E>\` union (\`Ok<T> | Err<E>\`) from \`fia\` and \`fia/result\` whose values carry both \`ok: true | false\` (for \`if (r.ok)\` narrowing) and \`status: "ok" | "err"\` (for exhaustive \`Match\`):

\`\`\`ts
import { $, Match, Mut, err, ok, p, type Result } from "fia";
type ParseError = "empty" | "not-a-number";

function parseCount(raw: string): Result<number, ParseError> {
  if (raw.trim() === "") return err("empty");
  const n = Number(raw);
  return Number.isFinite(n) ? ok(n) : err("not-a-number");
}

const current = $(Mut<Result<number, ParseError>>(parseCount("42")));
Match(current, "status", {
  ok: (r) => p($(() => \`Count: \${r.value.value}\`)),
  err: (r) => p($(() => \`Error: \${r.value.error}\`)),
});
\`\`\`

- Construct values with \`ok(value)\` (or \`ok()\` for \`Ok<void>\`) and \`err(error)\`, and filter arrays with \`isOk\` and \`isErr\`.
- Transform or chain without throwing using \`mapResult\`, \`mapErr\`, \`andThen\`, and \`unwrapOr\`.
- Wrap throwing JS, DOM, or third-party APIs at the boundary with \`tryCatch\` and \`tryAsync\`:

\`\`\`ts
const parsed = tryCatch(() => JSON.parse('{"port":3000}') as { port: number }, () => "bad-json" as const);
const port = unwrapOr(mapResult(parsed, (cfg) => cfg.port), 8080);

const copied = await tryAsync(() => navigator.clipboard.readText(), String);
const summary = mapErr(andThen(copied, (text) => (text ? ok(text) : err("empty"))), (e) => \`Failed: \${e}\`);
const all = [ok(1), err("x")];
const values = all.filter(isOk);
const errors = all.filter(isErr);
\`\`\`

Fia's own fallible APIs return \`Result<..., FiaError<...>>\` when their target can fail at run time: \`mount\`/\`hydrate\` with a CSS selector (\`E101\`/\`E102\`), \`Portal\` with a selector (\`E103\`), \`renderToString\`/\`renderToStringAsync\` without \`{ window }\` (\`E104\`), and \`fia/build\`'s \`dev\`/\`build\` (\`E105\`/\`E106\`). Passing an \`HTMLElement\`, \`Element\`, or \`{ window }\` stays infallible. [\`query()\`, \`queryAll()\` and \`closest()\`](#query) find elements without a \`null\` or a thrown \`SyntaxError\`. \`Catch\` remains as the render-tree boundary for unexpected defects and third-party widget crashes.

## Requests: \`fetchJson\` and \`fetchOk\` {#requests}

\`fetch()\` hides most of its failures. A 404 or a 500 is a normal answer to it, \`json()\` is \`any\`, and what it throws has no type. \`fetchJson\` and \`fetchOk\` send the same request and return a \`Result\`, so the compiler asks about every failure before you get to the data:

\`\`\`ts
interface User { readonly name: string }
const isUser = (value: unknown): value is User =>
  typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";

const user = await fetchJson("/api/users/1", isUser);
if (user.ok) console.log(user.value.name);
else console.error(user.error.kind);

const saved = await fetchOk("/api/draft", { method: "PUT", body: "Dear Ada" });
if (!saved.ok) console.error(saved.error.kind);
\`\`\`

Use \`fetchJson\` for JSON, and \`fetchOk\` for the rest: an answer you don't read, text, a file, a stream. \`fetchOk\` gives an \`OkResponse\`, a \`Response\` whose \`json()\` is \`unknown\`. [\`fia-analyzer\`](#fia-check) reports a plain \`fetch()\` as [W126](../errors.md#w126).

### The shape of the data {#shapes}

What a server sends is \`unknown\` until something checks it, so \`fetchJson\` takes a \`Shape<T>\` and gives you a \`T\`. A shape is a type predicate, as above, or a schema of any library that follows [Standard Schema](https://standardschema.dev), such as Zod, Valibot or ArkType:

\`\`\`ts nocheck
import { z } from "zod";

const User = z.object({ name: z.string() });
const user = await fetchJson("/api/users/1", User); // Result<{ name: string }, …>
\`\`\`

\`fetchJson<User>("/api/me")\` doesn't compile, and neither does a function that returns a plain \`boolean\`: neither proves anything about the type. TypeScript doesn't check what a predicate looks at, though. One that says \`value is User\` and returns \`true\` lets anything through, so check every field you use, or use a schema.

\`Array.isArray\` proves a list and nothing about its items, so \`fetchJson(url, Array.isArray)\` gives \`readonly unknown[]\`. Written as \`(value) => Array.isArray(value)\` it is TypeScript's \`any[]\`, which nothing checks: check the items too, \`(value): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string")\`.

A shape that throws is a mistake in the shape, not a failed request: the promise rejects. In a \`resource\`, \`{ onThrow: "panic" }\` hands that to the nearest \`Catch\`.

After a 204 or 205, which have no body, the shape gets \`undefined\`.

### What can go wrong {#fetch-errors}

\`FetchError\` is a union told apart by \`kind\`:

| \`kind\` | When | It holds |
|---|---|---|
| \`"status"\` | the server answered with an error status | \`status\`, \`code\`, \`headers\`, \`body\` |
| \`"network"\` | no answer, or one that broke off: offline, an unknown host, a bad certificate, CORS, a content security policy, an ad blocker | \`cause\` |
| \`"timeout"\` | an \`AbortSignal.timeout()\` ran out | |
| \`"aborted"\` | the \`signal\` was aborted | \`reason\`, whatever \`abort()\` was given |
| \`"invalid-request"\` | the request can't be sent: a URL that isn't one | \`cause\` |
| \`"not-json"\` | the answer isn't JSON, often a login page or a proxy's error | \`code\`, \`contentType\`, \`text\` |
| \`"wrong-shape"\` | it is JSON of another shape | \`code\`, \`issues\`, \`value\` |

Browsers don't tell a page why there was no answer, so that other sites can't be probed. That is why those causes share \`"network"\`.

The type has only what can happen to that request. Without a \`signal\` there is no \`"aborted"\` and no \`"timeout"\`, and \`fetchOk\` has no \`"not-json"\` and no \`"wrong-shape"\`. \`Match\` and \`switch\` make you handle the rest:

\`\`\`ts
const saved = await fetchOk("/api/draft", { method: "PUT", body: "Dear Ada" });

function message(): string {
  if (saved.ok) return "Saved";
  const { error } = saved;
  switch (error.kind) {
    case "status": return error.status === 409 ? "Somebody else changed it" : \`The server said \${error.code}\`;
    case "network": return "Check your connection";
    case "invalid-request": return "Something is wrong on our side";
  }
}
\`\`\`

A function that explains the failure of any request takes a \`FetchError\`: every narrower one fits it. [Loading data](../examples.md#loading-data) has one.

### Status codes {#status-codes}

\`status\` is a union of the registered error codes, \`HttpErrorStatus\`, so one that doesn't exist is a compile error. Servers do send others, such as Cloudflare's 520: their \`status\` is \`"other"\`, and so is a 304 after your own \`If-None-Match\`. \`code\` is always the number, for a range:

\`\`\`ts
const saved = await fetchOk("/api/draft");
if (!saved.ok && saved.error.kind === "status") {
  const { error } = saved;
  if (error.status === 404) console.log("No such draft");
  if (error.code >= 500) console.log("The server has a problem");
  // 429 and 503 may say when to try again, in milliseconds
  if (error.status === 429) console.log(error.retryAfter ?? 1000);
  // @ts-expect-error
  if (error.status === 440) console.log("Sign in again"); // ❌ not a status
}
\`\`\`

In a component, match on either. \`Match\` rejects a code that doesn't exist here too:

\`\`\`ts
declare const failure: Signal<StatusFailure>; // @hide
Match(() => failure.value.status, {
  401: () => a("/login", "Sign in"),
  404: () => p("There is no such page"),
  _: () => p("Try again later"),
});

Match(() => failure.value.code, {
  "[500..600)": () => p("The server has a problem"),
  _: () => p("That didn't work"),
});
\`\`\`

### Errors an API describes {#declared-errors}

Many APIs send details with an error. Say what comes with which status in \`errors\`, and that failure has it as \`data\`, checked like any other:

\`\`\`ts
interface Invalid { readonly fields: readonly string[] }
declare const isInvalid: (value: unknown) => value is Invalid; // @hide
declare const isId: (value: unknown) => value is number; // @hide
const added = await fetchJson("/api/users", isId, {
  method: "POST",
  body: JSON.stringify({ name: "Ada" }),
  errors: { 422: isInvalid },
});

if (!added.ok && added.error.kind === "status" && added.error.status === 422) {
  console.log(added.error.data.fields.join(", ")); // readonly string[]
}
\`\`\`

A 422 with another body is \`"wrong-shape"\` or \`"not-json"\`, with \`code\` 422. Every other status has its text in \`body\`.

### Options

They are \`fetch()\`'s, minus some that can't work: \`method\` is one of \`HttpMethod\` (\`fetch()\` sends \`"patch"\` as it is, and servers don't know it), a \`GET\` has no \`body\`, and \`fetchJson\` takes neither \`mode: "no-cors"\` nor \`redirect: "manual"\`, whose answers nobody can read. A stream as a \`body\` needs \`duplex: "half"\`, as in \`fetch()\`.

Options you keep in a variable need their type, or \`method\` is any \`string\`:

\`\`\`ts
const options: FetchOptions = { method: "POST", body: "Dear Ada" };
const saved = await fetchOk("/api/draft", options);
\`\`\`

For a time limit, pass a signal. In a \`resource\`, join it with the one the fetcher gets:

\`\`\`ts
declare const isUser: (value: unknown) => value is { name: string }; // @hide
const user = resource((signal) =>
  fetchJson("/api/me", isUser, { signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) }),
);
\`\`\`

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

Use \`"strict": true\`: Fia's guarantees about \`null\`, read-only state and narrowing depend on it. Add the flags Fia itself compiles with, \`noUncheckedIndexedAccess\` and \`exactOptionalPropertyTypes\` above all, so reading past the end of an array or setting an optional prop to \`undefined\` is a compile error rather than a runtime one. Projects from \`bun create fia\` have them on. See [Installation](../installation.md#typescript-settings) for the full list and what each catches.

Fia's own types are tested under the same flags. A store holding an array is typed as an array, so its reads are \`T | undefined\` too:

\`\`\`ts
const tags = $(["fia", "signals"]);
const first = tags[0]; // string | undefined
p(first ?? "no tags");
\`\`\`

## What types can't see: \`fia-analyzer\` {#fia-check}

Some mistakes have the right types and still misbehave, because the problem is *when* the code runs. \`p(count.value)\` passes a valid string, but the string is read once, so the paragraph shows the first count forever. \`fia-analyzer\` finds these at compile time. It reads your project with the TypeScript compiler's own type information, and reports each mistake with the code the runtime would warn with ([how many it catches, measured](../measured.md)):

| Code | It reports |
|---|---|
| [W101](../errors.md#w101) | an effect that nothing owns or disposes: created at the top level of a module, in a timer, promise or event callback, in a computed or after an \`await\`, itself or by a function called there |
| [W102](../errors.md#w102) | a computed \`$(() => ...)\` that writes a signal or a store, itself or in a function it calls |
| [W103](../errors.md#w103) | an element, \`Show\`, \`Each\` or \`Match\` with no parent: created at the top level of a module, in a timer, promise, event or \`onMount\` callback, or after an \`await\`, itself or by a function called there |
| [W104](../errors.md#w104) | a signal, computed or store property read once while rendering, where the page shows it or depends on it: \`p(count.value)\`, \`const { name } = store; p(name)\`, \`if (open.value) p(...)\`, \`store.items.forEach(...)\` |
| [W106](../errors.md#w106) | an effect that writes a signal or a store key it has read in the same run, itself or in a function it calls |
| [W109](../errors.md#w109) | a \`Result\` or \`Promise<Result>\` discarded without handling (including \`void\`) |
| [W110](../errors.md#w110) | a \`throw\` statement (return \`err(...)\` as a \`Result\` instead), unless the types prove it can't run |
| [W111](../errors.md#w111) | a \`try\`/\`catch\` statement (use \`tryCatch\` or \`tryAsync\` at the boundary instead); \`try\`/\`finally\` is fine |
| [W112](../errors.md#w112) | a button on a page that nothing listens to |
| [W113](../errors.md#w113) | a \`<head>\`-only element (\`title\`, \`base\`, \`meta\`, \`link\`) called outside \`head()\`, directly or via a helper function, or illegal \`head()\`/\`body()\`/\`html()\` nesting |
| [W114](../errors.md#w114) | invalid HTML5/SVG parent–child, ancestor–descendant, namespace, or ordering nesting (including through helper functions) |
| [W115](../errors.md#w115) | a handler whose event can't start on its element or anything inside it: \`onfocus\` on a \`div\`, \`onclick\` on a disabled button |
| [W116](../errors.md#w116) | a native listener whose \`stopPropagation()\` keeps events from Fia's handlers inside it |
| [W117](../errors.md#w117) | a handler that waits for events from a \`Portal\`, which renders somewhere else in the document |
| [W118](../errors.md#w118) | \`closest()\` or \`matches()\` in a handler, with a selector nothing it covers matches |
| [W119](../errors.md#w119) | two click handlers on one button |
| [W120](../errors.md#w120) | a button in a form that runs its click handler and submits too |
| [W121](../errors.md#w121) | a \`document\` or \`window\` listener a component never removes |
| [W122](../errors.md#w122) | an \`@fia-allow\` comment with no reason, or with nothing to allow |
| [W123](../errors.md#w123) | \`className.includes("main")\`, which finds text and not a class, and \`classList.contains()\` whose answer is always the same |
| [W124](../errors.md#w124) | \`query()\`, \`queryAll()\` or \`closest()\` for an element, id or class nothing in the project creates |
| [W125](../errors.md#w125) | \`querySelector()\`, \`getElementById()\` and the DOM's other lookups, whose \`null\` is easy to miss |
| [W126](../errors.md#w126) | \`fetch()\`, which gives a 404 or a 500 as a normal answer |
| [W127](../errors.md#w127) | \`query()\` or \`queryAll()\` at a time when nothing it looks for is on the page: it was removed before, or isn't there yet |
| [W128](../errors.md#w128) | \`remove()\` on an element in its own children callback, before it has its place |
| [W129](../errors.md#w129) | anything read from, changed in or listened to on an element that was removed and is never put back |
| [W201](../errors.md#w201), [W202](../errors.md#w202) | an image, image button, drawing, \`object\` or \`embed\` with no text alternative, or with a file name as one |
| [W251](../errors.md#w251) | alt text that repeats the link, button or caption it is in |
| [W249](../errors.md#w249) | words a quick fix wrote for you to replace, such as \`"Say what it does"\` |
| [W203](../errors.md#w203), [W204](../errors.md#w204) | a button, \`summary\` or link that has, or may have, no accessible name |
| [W205](../errors.md#w205) | a form field that has, or may have, no label |
| [W206](../errors.md#w206), [W211](../errors.md#w211), [W232](../errors.md#w232) | a frame, heading, dialog or custom widget that has, or may have, no name |
| [W207](../errors.md#w207)–[W209](../errors.md#w209), [W231](../errors.md#w231), [W234](../errors.md#w234) | a page without a title, \`main\` or \`h1\`, or a \`lang\` that isn't a language; for an app that calls \`mount()\`, its \`index.html\` |
| [W215](../errors.md#w215), [W216](../errors.md#w216), [W220](../errors.md#w220), [W226](../errors.md#w226), [W229](../errors.md#w229) | in markup and elements made by hand, what the types reject in Fia's own: a role or ARIA attribute that doesn't exist, a role without its state, a positive \`tabindex\`, sound that starts by itself, \`marquee\` |
| [W250](../errors.md#w250) | content of a page outside \`main\`, \`header\`, \`nav\`, \`aside\` and \`footer\` |
| [W210](../errors.md#w210) | heading order (\`h2\`–\`h6\` before \`h1\`, or skipped levels like \`h1\` → \`h3\`), across nested elements, control flow, and imported helpers |
| [W223](../errors.md#w223) | an interactive control nested inside \`<a>\` or \`<button>\`, directly or through helper functions |
| [W213](../errors.md#w213), [W225](../errors.md#w225), [W227](../errors.md#w227), [W228](../errors.md#w228) | a table without headers or with an empty one, a video without captions, a page that can't be zoomed or refreshes itself |
| [W214](../errors.md#w214), [W217](../errors.md#w217), [W241](../errors.md#w241) | an id used twice, a reference to an id nothing has, a label for nothing |
| [W236](../errors.md#w236), [W242](../errors.md#w242) | a role the element can't have or ARIA has withdrawn, a link to nowhere or to an id nothing has |
| [W218](../errors.md#w218) | a control that can take focus while hidden from screen readers |
| [W252](../errors.md#w252) | a box that scrolls and has nothing in it a keyboard can get to |
| [W253](../errors.md#w253), [W254](../errors.md#w254) | a control that doesn't say whether it is on, or says it is disabled and still acts |
| [W255](../errors.md#w255), [W256](../errors.md#w256) | a button that takes focus with it when it goes, a dialog that doesn't take focus or close on Escape |
| [W257](../errors.md#w257), [W258](../errors.md#w258) | an error its field doesn't point at, a message no screen reader reads out |
| [W259](../errors.md#w259), [W260](../errors.md#w260), [W261](../errors.md#w261) | Tab that doesn't leave an element, a timer that leaves the page or takes a control away, something that moves and can't be paused |
| [W262](../errors.md#w262), [W263](../errors.md#w263) | a gesture for two fingers only, a field that leaves the page or sends the form on focus or change |
| [W264](../errors.md#w264), [W265](../errors.md#w265) | a password that can't be pasted or filled in, something shown on hover that Escape doesn't close |
| [W222](../errors.md#w222), [W224](../errors.md#w224) | CSS that removes the focus outline, or makes text unreadable |
| [W266](../errors.md#w266), [W273](../errors.md#w273), [W274](../errors.md#w274) | content only \`:hover\` shows, controls shown in another order than Tab goes through them, a bar over what has focus |
| [W267](../errors.md#w267), [W268](../errors.md#w268), [W275](../errors.md#w275) | a field whose edges can't be seen, a link in a text that only its color tells apart, something too small to press |
| [W269](../errors.md#w269), [W270](../errors.md#w270), [W271](../errors.md#w271) | text that zooming doesn't make larger, a box wider than a small screen, text that is cut off |
| [W272](../errors.md#w272) | an animation that flashes |
| [W233](../errors.md#w233) | an accessible name that leaves out the text people see |
| [W235](../errors.md#w235) | more than one guaranteed level-1 heading (\`<h1>\`, or \`role: "heading"\` with \`ariaLevel: 1\`) rendered together across nested elements and imported helpers |

The error-first rules (\`W109\`, \`W110\`, \`W111\`, \`W125\`, \`W126\`) are on by default. Set \`"strictErrors": false\` in [\`fia-analyzer.json\`](#fia-check-config) to allow \`throw\`, \`try\`/\`catch\`, \`fetch()\` and the DOM's own lookups.

\`\`\`text
src/App.ts:12:7 - error W104: [Fia W104] count.value is read once while rendering, so p() shows its first value and never updates. Pass the signal itself (count), or derive the value: $(() => ...count.value...). See https://o-sofos.github.io/fia/#/errors#w104
\`\`\`

The \`W1xx\` and \`P3xx\` rules only report what they can prove from the source, so correct code never fails them. The accessibility rules are [stricter](#names). A read in a handler, a computed, an effect, \`Show\`'s condition or \`untrack\` isn't reported, because those run later or again, or read once on purpose; a function is judged by where it is called. All \`fia-analyzer\` rules run strictly at compile time with **zero runtime overhead** in production bundles; \`enableDiagnostics()\` from \`fia/dev\` still catches the cases the source alone can't show.

### Valid DOM nesting & implicit scopes {#dom-nesting}

Fia validates HTML5 and SVG 2 structure at compile time without requiring explicit scope parameters or changing your code:

- **Implicit \`<head>\` scopes (\`W113\`).** \`title()\`, \`base()\`, \`meta()\`, and \`link()\` are only valid inside \`head(() => ...)\` (microdata \`itemProp\` is allowed in \`body()\`), and \`head()\`, \`body()\`, and \`html()\` cannot be illegally nested. Extracted helper functions (e.g. \`function seo() { title(...); }\`) are inferred automatically via call-graph propagation, with no error on the helper itself.
- **Parent–child, ancestor–descendant & namespace rules (\`W114\`, \`W223\`).** \`fia-analyzer\` enforces direct-child allowlists (\`ul\`/\`ol\`/\`dl\`/\`table\`/\`tr\`/\`select\`/\`optgroup\`/\`picture\`/\`hgroup\`/\`head\`/\`svgFilter\`/\`svgClipPath\`), orphan checks (\`li\`, \`td\`, \`th\`, \`option\`, \`summary\`, \`legend\`, \`source\`, \`stop\`, \`feMergeNode\`, …), phrasing-only and \`<p>\` auto-closing rules (including transparent \`<a>\`/\`<ins>\`/\`<del>\` pass-through), forbidden ancestors (\`form\`, \`a\`, \`button\`, headings, \`label\`, \`header\`/\`footer\`/\`main\`), nested interactive controls (\`W223\`), HTML↔SVG boundaries (\`svg()\` vs \`svgForeignObject()\`), and ordering/cardinality (\`summary\`, \`legend\`, \`figcaption\`, \`source\`/\`img\`, \`caption\`/\`thead\`/\`tfoot\`). Checks propagate through helper functions and reset cleanly at \`Portal()\`, \`template()\`, and \`svgForeignObject()\`.
- **Project-wide heading order & single \`<h1>\` (\`W210\`, \`W235\`).** Tracks heading hierarchy across nested elements (\`mount\`, \`body\`, \`main\`, \`div\`, …), control flow (\`Show\`, \`Match\`, \`Each\`, \`Catch\`, \`if/else\`, \`switch\`, ternaries), static \`role: "heading"\` + \`ariaLevel\`, and imported helpers across files. Catches \`h2\`–\`h6\` before \`h1\`, skipped levels (\`h1\` → \`h3\`), and duplicate guaranteed \`<h1>\`s without flagging mutually exclusive branches.
- **Strict element-level type locks.** \`textarea\`, \`title\`, \`style\`, and \`script\` reject child callbacks directly in \`tsc\`, \`colgroup\` rejects children when \`span\` is set, and \`h1\`–\`h6\` reject empty calls.

Because invalid HTML is silently rewritten by the browser parser during SSR/prerendering, catching these at compile time prevents \`W108\` hydration mismatches, broken layouts, and inaccessible controls before the code runs.

### Events that can't work {#events}

For every handler, \`fia-analyzer\` works out where it is attached, how its event travels, and which rendered elements it can start on. It follows components, their callbacks, branches, lists and portals, and it runs the handler's own code to see which events it stops and which elements it looks for. So it knows that this is right, with one handler for every item:

\`\`\`ts
declare function remove(id: string): void; // @hide
const items = $(Mut(["a", "b"]));
ul({
  onclick: (event) => {
    const hit = closest("button", event.target);
    if (hit.ok) remove(hit.value.dataset["id"] ?? "");
  },
}, () => {
  Each(() => items, (id) => li(() => button("Delete", { ariaLabel: \`Delete \${id}\`, "data-id": id })));
});
\`\`\`

and reports a handler nothing can reach (\`W115\`), one an inner listener silences (\`W116\`), one whose events come from a \`Portal\` (\`W117\`), and one that looks for an element that isn't there (\`W118\`). Buttons get three more checks: that something handles the click (\`W112\`), that only one handler does (\`W119\`), and that it doesn't submit a form by accident (\`W120\`).

### Names and labels {#names}

Every button, link, field, image, frame, heading and dialog needs a name that assistive technology can announce. For these rules \`fia-analyzer\` doesn't wait for a proven mistake: it asks for proof that the name is there. TypeScript treats \`undefined\` the same way. Code passes when the source shows the name, and otherwise the error says what is missing:

\`\`\`ts
declare const user: { name: string; nickname?: string }; // @hide
declare function open(): void; // @hide
const photo = () => img("/ada.png", ""); // @hide
button(user.name, open); // ✅ a string is your text
button({ ariaLabel: user.nickname ?? "", onclick: open }, photo); // ❌ W203: silences the compiler, not the problem
button({ ariaLabel: user.nickname ?? user.name, onclick: open }, photo); // ✅
\`\`\`

\`\`\`text
src/Card.ts:4:1 - error W203: [Fia W203] Can't prove that button() has an accessible name: aria-label may be empty. Give it text (button("Save", save)), or ariaLabel when it shows only an icon. (WCAG 4.1.2) ...
\`\`\`

It computes names as browsers do, from labels, \`ariaLabelledBy\`, \`ariaLabel\`, alt text and content, and follows them through your components. When a component leaves the name to its caller, the call that doesn't give one is reported, not the component:

\`\`\`ts
function IconButton(name: string, onPress: () => void) {
  button({ ariaLabel: name, onclick: onPress }, () => span("×", { ariaHidden: true }));
}
function SearchBox() {
  input({ type: "search" });
}
function App() {
  IconButton("Close", () => {});
  IconButton("", () => {}); // ❌ W203: no name
  label(() => { span("Search"); SearchBox(); });
  SearchBox(); // ❌ W205: no label around this one
}
\`\`\`

An empty string is a mistake, except as the \`alt\` of a decorative image. A \`string\` counts as text, because no compiler can tell whether it is a good name: [check that by hand](accessibility.md#by-hand).

Sometimes you know something the source can't show. Say so in a comment on the line above, with the rule and the reason:

\`\`\`ts
declare const iconFont: (el: Element) => void; // @hide
declare function save(): void; // @hide
// @fia-allow W203: the icon font gives each icon an accessible name
button({ onclick: save }, (el) => iconFont(el));
\`\`\`

An \`@fia-allow\` with no reason, or with nothing left to allow, is an error itself ([W122](../errors.md#w122)). To adopt the rules step by step in an existing app, pass \`accessibility: "proven"\` to \`check()\`: it then reports only names that are certainly missing.

### What only you can judge {#review}

A tool can see that a link has text, and not whether "click here" helps anyone. With \`"review": true\` in [\`fia-analyzer.json\`](#fia-check-config), it also points at places where a person should look:

| Code | Asks about |
|---|---|
| [W276](../errors.md#w276), [W277](../errors.md#w277), [W278](../errors.md#w278) | a link that says "click here", controls that all have the same name, a name that is only a symbol |
| [W279](../errors.md#w279) | words in another language than the page |
| [W280](../errors.md#w280), [W281](../errors.md#w281) | alt text that may not describe the image, a canvas, sound or video with no alternative |
| [W282](../errors.md#w282), [W283](../errors.md#w283) | text that only looks like a heading or a list, choices with no question |
| [W284](../errors.md#w284), [W285](../errors.md#w285) | a label and a field that disagree, a field that browsers could fill in |
| [W286](../errors.md#w286), [W287](../errors.md#w287) | instructions that take seeing the page, a Tab stop at plain text |
| [W288](../errors.md#w288), [W289](../errors.md#w289) | a message that is gone in seconds, a title any page could have |

\`\`\`text
src/Files.ts:9:5 - review W277: [Fia W277] button() is called "Delete" for every item of a list, so by ear, or by voice, one can't be told from the next. ...
\`\`\`

These are questions, never errors, so the check passes with them. Apps made with \`bun create fia\` have the setting on. To make one count, give its code a level in \`rules\`. If your own script calls \`check()\`, turn the option on and fail only on the rest:

\`\`\`ts nocheck
const problems = await check({ api, SyntaxKind, project: "tsconfig.json", review: true });
for (const problem of problems) console.error(formatProblem(problem, process.cwd()));
if (problems.some((problem) => problem.review !== true)) process.exit(1);
\`\`\`

When the answer is "it's fine", an \`@fia-allow\` comment with the reason settles the question for the next reader too.

### Roles, ids and pages {#structure}

The same strictness holds for structure. A \`tab\` must be in a \`tablist\`, a \`listbox\` must have options, an ARIA attribute must fit its element's role, and everything \`ariaControls\`, \`ariaDescribedBy\` or \`htmlFor\` points at must exist. The rules come from [WAI-ARIA 1.2](https://www.w3.org/TR/wai-aria-1.2/) and [ARIA in HTML](https://www.w3.org/TR/html-aria/). Ids are compared by what they are made of, so tabs and their panels may come from two lists:

\`\`\`ts
declare const tabs: readonly { id: string; name: string }[]; // @hide
declare function select(id: string): void; // @hide
declare function moveWithArrows(e: KeyboardEvent): void; // @hide
div({ role: "tablist", ariaLabel: "Account", onkeydown: moveWithArrows }, () => {
  Each(tabs, (t) => button(t.name, { role: "tab", id: \`tab-\${t.id}\`, ariaControls: \`panel-\${t.id}\` }, () => select(t.id)));
});
Each(tabs, (t) => div({ role: "tabpanel", id: \`panel-\${t.id}\`, ariaLabelledBy: \`tab-\${t.id}\` }, () => p(t.name)));
\`\`\`

### Mouse and keyboard {#keyboard}

Every handler is run for each element its event can start on, following \`closest()\`, \`matches()\` and the functions it calls, to see what it changes. If a pointer can change something and no key, focus or submitted form can, that is an error. Event delegation passes, because Enter on a button is a click that bubbles:

\`\`\`ts
declare const files: readonly { id: string; name: string }[]; // @hide
declare function open(id: string): void; // @hide
ul({
  onclick: (e) => {
    const row = closest("li", e.target);
    if (row.ok) open(row.value.id);
  },
}, () => {
  Each(files, (file) => {
    li({ id: file.id }, () => {
      button(file.name); // without a button here, no key opens the row: W219
    });
  });
});
\`\`\`

The same analysis finds actions that need a hover ([W244](../errors.md#w244)), a press with no way back ([W245](../errors.md#w245)) or a drag ([W247](../errors.md#w247)), one-letter shortcuts for the whole page ([W246](../errors.md#w246)), and custom widgets without their arrow keys ([W248](../errors.md#w248)). A click listener on \`document\` isn't checked: the source rarely says what it is about.

### Colours and focus {#colours}

Colours, sizes and focus outlines mostly live in CSS. The check reads your \`style\` props, your \`style()\` rules, and the CSS files your app imports (\`import "./style.css"\`) or links to with a relative path, when your own script gives \`check()\` a \`readFile\`: the command always does. It works out what applies to each element: which rule wins, nesting, \`@layer\`, \`@media\`, custom properties and dark mode. An element with a class none of that CSS mentions, as with Tailwind, is left to the [audit](accessibility.md), which looks at the rendered page.

### Code that works but is slow {#fia-check-performance}

\`fia-analyzer\` also fails the build on code that is correct but provably slow, and says what to change:

| Code | It reports |
|---|---|
| [P301](../errors.md#p301) | \`delete obj.key\` on a property the type declares: V8 then stores the object as a dictionary, and every later property access on it is slower |
| [P302](../errors.md#p302) | a signal or store property read on every iteration of a loop, or every call of a \`.map()\`-style callback, inside an effect or computed, though nothing the loop runs could write a signal |

Each rule is there because the slowdown was measured, in V8 (Chrome, Edge, Node) and JavaScriptCore (Safari, Bun), not because a style guide says so; the errors page gives the numbers. Most engine slowdowns depend on values the source can't show (whether a number stays a small integer, how many object shapes reach one call), so \`fia-analyzer\` doesn't guess at those.

### The \`fia-analyzer\` command {#fia-check-command}

Apps made with \`bun create fia\` run it in \`bun run check\`, between \`tsc\` and the tests, and on its own with \`bun run analyze\`. To add it to another project, save this script:

\`\`\`ts nocheck
// scripts/fia-analyzer.ts: run with \`bun scripts/fia-analyzer.ts\` after \`tsc --noEmit\`
import * as fs from "node:fs/promises";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { run } from "@fia/core/analyzer";

process.exitCode = await run({ API, SyntaxKind, fs, cwd: process.cwd(), argv: process.argv.slice(2) });
\`\`\`

| Option | What it does |
|---|---|
| \`--fix\` | Makes every change that is safe without a second look (the ones printed as \`fix:\`), then checks again |
| \`--project <tsconfig>\` | Checks this project instead of \`tsconfig.json\`; repeat it for several |
| \`--config <file>\` | Reads the [settings](#fia-check-config) from another file |
| \`--format text\\|json\\|sarif\` | Prints the problems for people, for a program, or for [code scanning](#fia-check-ci) |
| \`--output <file>\` | Writes that format to a file, and prints text |
| \`--update-baseline\` | Accepts today's problems, so that [only new ones fail](#fia-check-baseline) |
| \`--no-baseline\` | Reports the accepted ones too |
| \`--components\` | For a package: writes the [summary of its components](#fia-check-packages) that the apps using it need |

It ends with \`0\` when there are no errors, \`1\` when there are, and \`2\` when it couldn't check, as for an unknown option or a mistake in the settings.

\`--fix\` leaves a \`possible fix:\` alone, because it takes your judgement: what an image shows, or which of two changes you meant. Two safe fixes that touch the same code are made one after the other, never half of each.

### Settings {#fia-check-config}

Without settings, every rule is an error, and [questions](#review) aren't asked. To change that, put a \`fia-analyzer.json\` next to your \`tsconfig.json\`. Its paths are relative to the folder it is in.

\`\`\`json
{
  "projects": ["tsconfig.json", "admin/tsconfig.json"],
  "exclude": ["src/generated", "**/*.stories.ts"],
  "pages": ["index.html"],
  "rules": { "P302": "warning", "W110": "off" }
}
\`\`\`

| Setting | Default | |
|---|---|---|
| \`projects\` | \`["tsconfig.json"]\` | The projects to check |
| \`exclude\` | \`[]\` | Files, folders and patterns to leave out. \`*\` stands for part of a name, \`**\` for any folders |
| \`accessibility\` | \`"strict"\` | \`"proven"\` reports only the accessibility mistakes the source proves |
| \`review\` | \`false\` | \`true\` also [asks about](#review) what only a person can judge. The questions are printed and never fail the check |
| \`strictErrors\` | \`true\` | \`false\` allows \`throw\`, \`try\`/\`catch\`, \`fetch()\` and the DOM's own lookups |
| \`pages\` | \`[]\` | The HTML files your app is mounted into, so that lookups are compared with their elements too ([W124](../errors.md#w124), [W127](../errors.md#w127)) |
| \`components\` | the manifest's \`exports\` | For a package: the TypeScript file of each entry point, for [\`--components\`](#fia-check-packages) |
| \`rules\` | \`{}\` | \`"error"\`, \`"warning"\` or \`"off"\` for single codes. A warning is printed and doesn't fail the check |

A misspelt setting or code is an error, not something that is skipped. And the summary of every run names what is off or left out, so a check that passes says what it passed:

\`\`\`text
fia-analyzer: no problems in 14 files
  off: W110
  excluded: 3 files
\`\`\`

To allow one accessibility problem in one place, use a [\`@fia-allow\` comment](../errors.md#w122) rather than turning the rule off.

### An app that already has problems {#fia-check-baseline}

Turn the check on today and fix the old problems later: \`--update-baseline\` writes the present ones to \`fia-analyzer.baseline.json\`. Commit that file. From then on only new problems fail, and the summary counts the known ones:

\`\`\`text
fia-analyzer: no problems in 212 files
  known: 48 more problems in fia-analyzer.baseline.json
\`\`\`

A problem is known by its file, its code and the source it is about, so it stays known when lines move above it. If a file gets a second problem just like a known one, both are reported, because nothing says which is new. When you have fixed some, the summary says how many are gone: run \`--update-baseline\` again to take them out, so that they can't come back unnoticed.

### Components from a package {#fia-check-packages}

A package ships declaration files, which say what a component takes and not what it renders. \`PrimaryButton("")\` type-checks, and is a button without a name. So that the check can see it, a package can publish a summary of its components, and an app's check then follows them as it follows the app's own: names, nesting, signals read once, events.

**In an app** there is nothing to set up. The command and the editor read the summary of each package you import from. A problem is reported at your call, because that is the code you can change:

\`\`\`text
src/App.ts:12:5 - error W203: [Fia W203] PrimaryButton() → button() has no accessible name. …
\`\`\`

A package without a summary stays [not seen](#fia-check-coverage), and the check says so. So does one whose summary is for another version than the one installed: it is left out rather than trusted.

**In a package of components**, write the summary just before you publish, after the version is set:

\`\`\`json
{
  "scripts": { "prepack": "bun scripts/fia-analyzer.ts --components" },
  "files": ["dist", "fia-analyzer.components.json"]
}
\`\`\`

\`\`\`text
fia-analyzer: no problems in 24 files
  wrote: fia-analyzer.components.json, with 31 exports of 2 entry points
\`\`\`

- It is written only when your own check has no errors, because an app can't fix a mistake inside your component. One you allowed with [\`@fia-allow\`](../errors.md#w122) or accepted in a baseline counts as settled, and the apps don't hear of it. What your component leaves to its caller, such as a label it is passed, is checked in the app.
- The entry points come from the \`exports\` of \`jsr.json\`, \`deno.json\` or \`package.json\`, where those name TypeScript files. If yours name what was built, say which files they come from in \`fia-analyzer.json\`: \`"components": { ".": "src/index.ts", "./icons": "src/icons.ts" }\`.
- Publish the file: add it to \`files\` in \`package.json\`, or to \`publish.include\` in \`jsr.json\`. The command says so when it's missing. No bundle includes it, so it costs your users nothing in the browser.
- It holds the code of your components and of what they use, without comments and types, and no path outside the package. That is about what your compiled files hold, so don't publish it for a package whose code you hide.
- What a package takes from another package is looked up where that one is installed, in its own summary.

For a build script of your own, \`summarizeComponents()\` gives a \`ComponentSummary\` with the text to write. It takes the same compiler API as \`check()\`:

\`\`\`ts
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { summarizeComponents, type SummarizeOptions } from "@fia/core/analyzer";

const api = new API({ cwd: "/ui" });
const options: SummarizeOptions = {
  api, SyntaxKind, project: "tsconfig.json",
  root: "/ui", entries: { ".": "/ui/src/index.ts" }, versions: ["1.4.0"],
};
const { text, components } = await summarizeComponents(options);
await api.close();
console.log(\`\${components.length} components in \${text.length} characters\`);
\`\`\`

### In CI {#fia-check-ci}

\`bun run check\` is enough to stop a mistake. To see the problems on the lines of a pull request, upload them to GitHub's code scanning as [SARIF](https://docs.github.com/en/code-security/reference/code-scanning/sarif-files/sarif-support):

\`\`\`yaml
- run: bun run analyze --format sarif --output fia.sarif
- uses: github/codeql-action/upload-sarif@v4
  if: \${{ !cancelled() }}
  with:
    sarif_file: fia.sarif
\`\`\`

The job needs the \`security-events: write\` permission. Run the command at the root of the repository, with \`--config app/fia-analyzer.json\` for an app in a folder, so that GitHub finds the files. Known problems are in the file too, marked as suppressed.

\`--format json\` is for your own tools. It has every problem with its level, place, message and fixes, and the calls the check couldn't follow. Its \`version\` changes only when a field changes its meaning or goes away.

### From your own code {#fia-check-api}

\`checkProject()\` gives you the problems themselves, for a tool the command doesn't cover:

\`\`\`ts
import { readFile } from "node:fs/promises";
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { checkProject, formatProblem, formatSummary, type CheckCode } from "@fia/core/analyzer";

const stale: CheckCode = "W104";
const api = new API({ cwd: "." });
const report = await checkProject({
  api, SyntaxKind, project: "tsconfig.json",
  exclude: (file) => file.includes("/legacy/"),
  readFile: (file) => readFile(file, "utf8"), // the CSS files your app imports, and its index.html
});
await api.close();

for (const problem of report.problems) if (problem.code === stale) console.error(formatProblem(problem));
console.log(formatSummary(report));
\`\`\`

The command always reads those files. A script of your own that calls \`checkProject()\` without \`readFile\` keeps working, and doesn't check them until you add that line.

The same line lets it follow the components of packages. \`report.packages\` then has a \`CheckPackage\` for each package whose summary it used, or found and couldn't use, with the reason.

### What it didn't see {#fia-check-coverage}

No problems means none in the code it could follow, so the summary says how much that was:

\`\`\`text
fia-analyzer: no problems in 14 files
  not seen: the content of 2 calls the project's source doesn't show: Icon, Chart (first at src/App.ts:12:5)
  not used: the component summary of @acme/ui, which is for version 1.3.0, and 1.4.0 is installed
\`\`\`

Lookups that only an HTML file, content set as \`innerHTML\` or a package could answer are listed too, as \`not checked\` ([W124](../errors.md#w124)). \`report.lookups\` has every one as a \`CheckLookup\`, and [\`pages\`](#fia-check-config) takes the HTML files your app is mounted into, so those are checked as well. An element of an \`index.html\` the check finds by itself counts as created. A lookup that isn't answered there stays listed until you set \`pages\`, as only you know whether there are other pages.

A call is listed when it may render something and its source isn't in the project, such as a component from a package that publishes no [summary](#fia-check-packages), or when the components around it nest more than about sixty deep or render many thousands of elements. A mistake behind such a call isn't reported, so check that part in the running page with the [accessibility audit](accessibility.md). \`report.unfollowed\` has every one, with its place. \`check()\` returns the problems alone.

A \`tsconfig.json\` with no files of its own, only \`references\`, is an error rather than a pass. List the projects it refers to in [\`projects\`](#fia-check-config) instead. A project that has files *and* references is checked for its own files only; the summary's file count shows it.

Before 0.15 the import was \`@fia/core/check\`. That name still works, with the same exports, but new code should use \`@fia/core/analyzer\`.

Fia doesn't depend on TypeScript: you pass in the compiler's API, which your project already has. \`run()\` and \`check()\` take TypeScript 7.0's API (\`typescript/unstable/async\` and \`typescript/unstable/ast\`, as above) or 7.1's, which moved to \`typescript/async\` and \`typescript/ast\`: on 7.1, change the two import paths and nothing else. The [errors page](../errors.md#caught-by) lists, for every code, whether the compiler, \`fia-analyzer\` or only the running app catches it.

### In your editor {#fia-check-editor}

The [Fia extension for VS Code](https://github.com/o-sofos/fia/tree/main/vscode-fia) shows the same problems as you type. Each one is underlined on the exact code, with the fix in the hover and the code linking to its errors-page entry. Accessibility problems are errors, mistakes are warnings and slow spots are information, and so are [questions for you](#review); settings change each, and \`fia.check.review\` turns the questions off. The project's [\`fia-analyzer.json\`](#fia-check-config) applies here too, so what is off for the command is off in the editor. Problems the baseline knows still show, since the file you have open is a good place to fix them.

- **Copy the answer**: the hover of a problem shows your own line with the fix in it, and the example from the code's entry on the [errors page](../errors.md), each with a **Copy** link.
- **Quick fixes** write the change for you: pass the signal instead of its value, put an \`li()\` in a \`ul()\`, remove a listener with its component, move focus between tabs with the arrow keys. Where a fix needs your words, such as alt text, it puts the cursor on them, and the words it wrote are an error ([W249](../errors.md#w249)) until you replace them. \`"source.fixAll.fia"\` in \`editor.codeActionsOnSave\` applies the ones that need no judgement.
- **When only you can decide**, such as what a drag does without a mouse (W247), there is no edit to offer. Every problem's quick fix menu can still copy an example of correct code. For an accessibility rule it can also add the [\`// @fia-allow\`](#names) comment.
- **Related places**: an error about two pieces of code links to the other one, such as the \`form()\` around a button, or the value that may be \`undefined\`.
- **Classes as you type**: a \`classList\` call suggests the classes the element has at that point, or for \`add()\` the ones it doesn't have ([how](#dom)).
- **Hover an element** for its role, its accessible name and where the name comes from: \`<button> · role button · name "Remove …", from its text\`.
- **Hover a handler** (\`onclick\`, the function passed to \`button()\`, or \`addEventListener\`) to see which elements it hears the event from, which control reaches it from the keyboard, and what stops the event on the way.

It runs on the language server of the [TypeScript 7 extension](https://marketplace.visualstudio.com/items?itemName=TypeScriptTeam.native-preview), version 1.1 or later, the server that already gives you completions and type errors. So it sees your unsaved changes and starts no second compiler. TypeScript 7 has no in-editor plugins, which is why this is an extension rather than a \`tsconfig.json\` entry. It needs TypeScript 7.1 or later as the editor's TypeScript version. The TypeScript 7 extension's bundled version is recent enough, and your project can keep building with 7.0.

Every other editor tool can do the same with \`checkFile()\`. It checks one file of a project the language server already has open. Keep a \`CheckCache\` for each project: a check after a keystroke then reads only what the keystroke changed.

\`\`\`ts nocheck
import { API } from "typescript/async";
import { SyntaxKind } from "typescript/ast";
import { CheckCache, checkFile } from "@fia/core/analyzer";

const cache = new CheckCache();
// The pipe comes from the language server's custom/initializeAPISession request
const api = await API.fromLSPConnection({ pipe });
// Naming the file in openFiles brings the editor's latest changes to it into the snapshot
const snapshot = await api.getCurrentLanguageServerSnapshot({ openFiles: [fileName] });
const project = await snapshot.getDefaultProjectForFile(fileName);
const problems = project ? await checkFile({ project, SyntaxKind, file: fileName, cache }) : [];
await snapshot.dispose();
\`\`\`

Each problem has \`line\`, \`column\`, \`endLine\` and \`endColumn\` (1-based, the end just past the code), so an editor can underline exactly the code it is about. \`related\` lists the other code it is about. \`fixes\` lists the changes that settle it as \`CheckFix\` objects, each marked \`"safe"\` to apply as it is or \`"needs-input"\`; \`applyEdits()\` writes them into the file's text. \`explain()\` takes a position and returns what a hover shows, and \`classNamesAt()\` the classes to suggest in a \`classList\` call.
`;var fs='# SVG\n\nSVG elements live in their own entry point, `fia/svg`, because several SVG tag names (`a`, `title`, …) clash with HTML ones. They\'re created in the SVG namespace and take typed SVG attributes. Most are exported under their tag names; five carry an `svg` prefix even here: `svgTitle`, `svgMask`, `svgFilter`, `svgSwitch` and `svgSet`.\n\n```ts\nimport { svg, circle, path } from "fia/svg";\n\nsvg({ width: 120, height: 120, viewBox: "0 0 120 120", role: "img", ariaLabel: "Done" }, () => {\n  circle({ cx: 60, cy: 60, r: 50, fill: "none", stroke: "currentColor", strokeWidth: 4 });\n  path({ d: "M40 60 L55 75 L82 45", fill: "none", stroke: "currentColor", strokeWidth: 6 });\n});\n```\n\n## From the main entry point\n\n`fia` re-exports the most common SVG elements with an `svg` prefix, so they can sit next to HTML elements in one import:\n\n```ts\nimport { div, svg, svgCircle } from "fia";\n\ndiv({ class: "badge" }, () => {\n  svg({ width: 16, height: 16, viewBox: "0 0 16 16", ariaHidden: true }, () => {\n    svgCircle({ cx: 8, cy: 8, r: 6, fill: "currentColor" });\n  });\n});\n```\n\n## Reactive attributes\n\nLike HTML props, any SVG attribute can be a signal:\n\n```ts\nimport { $, Mut } from "fia";\nimport { svg, rect } from "fia/svg";\n\nconst value = $(Mut(40));\n\nsvg({ width: 200, height: 20, viewBox: "0 0 200 20", role: "img", ariaLabel: $(() => `${value.value}%`) }, () => {\n  rect({ x: 0, y: 0, width: 200, height: 20, fill: "#eee" });\n  rect({ x: 0, y: 0, width: $(() => value.value * 2), height: 20, fill: "teal" });\n});\n```\n\nThe `id` and `class` you give an SVG element are part of its type, as on [HTML elements](type-safety.md#dom), and so is a `viewBox` written in the source: `viewBox: "0 0 24"` doesn\'t compile.\n\n## Say what a drawing shows {#accessibility}\n\nA screen reader can\'t tell an icon from a chart, so every `svg()` says which it is. Give one that shows something `role: "img"` and an `ariaLabel`, and one that only decorates `ariaHidden: true`. Inside a button or link, neither is needed: the control\'s own name is what\'s read. [`fia-analyzer`](type-safety.md#names) reports a drawing that says nothing ([W201](../errors.md#w201)).\n\nSVG elements take `role` and every ARIA prop, spelled as on HTML elements (`ariaLabel` or `"aria-label"`).\n\n## Names\n\nAttributes accept both their SVG spelling and camel case: `stroke-width` and `strokeWidth` are the same prop. Text-bearing elements (`text`, `tspan`, `textPath`, `svgTitle`) take their text as an argument. Unlike HTML text elements, props come **first** when you pass both: `text({ x: 10, y: 20 }, "Label")`.\n\nThe [API reference](../../../../docs/api.md#svg-elements) lists every SVG element.\n';var gs=`# Migrate from React

For people who know React and want to move a component, or a whole app, to Fia. The React code here is React 19 with hooks.

The change that matters most: **a Fia component runs once.** React calls your function again on every state change and compares the results. Fia calls it one time, to create the elements, and after that each signal updates the text or attribute it was passed to. So there are no dependency arrays, no \`memo\` and no stale closures, and a value you read while rendering stays what it was.

## One component, both ways

A task list with a form, a list and a count.

\`\`\`tsx title="React"
import { useState, type FormEvent } from "react";

interface Task { id: number; title: string; done: boolean }

export function Tasks({ heading }: { heading: string }) {
  const [draft, setDraft] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);
  const left = tasks.filter((t) => !t.done).length;

  const add = (e: FormEvent) => {
    e.preventDefault();
    setTasks([...tasks, { id: Date.now(), title: draft, done: false }]);
    setDraft("");
  };
  const toggle = (id: number) =>
    setTasks(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));

  return (
    <section>
      <h2>{heading}</h2>
      <p>{left} left</p>
      <form onSubmit={add}>
        <input aria-label="New task" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit">Add</button>
      </form>
      <ul>
        {tasks.map((task) => (
          <li key={task.id}>
            <label>
              <input type="checkbox" checked={task.done} onChange={() => toggle(task.id)} />
              {task.title}
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
\`\`\`

\`\`\`ts title="Fia"
import { $, Each, Mut, button, form, h2, input, label, li, p, section, span, ul } from "fia";
import type { WritableSignal } from "fia";

interface Task { id: number; title: string; done: WritableSignal<boolean> }

export function Tasks(props: { heading: string }) {
  const draft = $(Mut(""));
  const state = $({ tasks: [] as Task[] }, "tasks");
  const left = $(() => state.tasks.filter((t) => !t.done.value).length);

  const add = (e: SubmitEvent) => {
    e.preventDefault();
    state.tasks = [...state.tasks, { id: Date.now(), title: draft.value, done: $(Mut(false)) }];
    draft.value = "";
  };

  return section(() => {
    h2(props.heading);
    p($(() => \`\${left.value} left\`));
    form({ onsubmit: add }, () => {
      input({ type: "text", ariaLabel: "New task", value: draft, oninput: (e) => (draft.value = e.currentTarget.value) });
      button({ type: "submit", textContent: "Add" });
    });
    ul(() => {
      Each(() => state.tasks, (task) => {
        li(() => {
          label(() => {
            input({ type: "checkbox", checked: task.done, onchange: (e) => (task.done.value = e.currentTarget.checked) });
            span(task.title);
          });
        });
      });
    });
  });
}
\`\`\`

\`done\` changes while its row is on the page, so it's a signal, and ticking a task updates one checkbox and the count. [Lists](#lists) explains why.

## What becomes what

| React | Fia |
|---|---|
| \`<div className="card">…</div>\` | \`div({ class: "card" }, () => { … })\` |
| \`<Card title="Hi" />\` | \`Card({ title: "Hi" })\` |
| \`children\` | A callback: \`Card({ title }, () => { … })\` |
| \`<>…</>\` | Nothing: call the elements one after another |
| \`useState(0)\` | \`$(Mut(0))\` |
| \`useState({ … })\` | A store: \`$({ … }, "key")\` |
| \`useMemo(() => a + b, [a, b])\` | \`$(() => a.value + b.value)\` |
| \`useCallback\`, \`memo\` | Nothing: functions are created once |
| \`useReducer\` | A store and plain functions that write it |
| \`useEffect(fn, [a])\` | \`$e(fn)\`, with \`onCleanup\` for the cleanup |
| \`useEffect(fn, [])\` | The component's body, or \`onMount\` when it needs layout |
| \`useRef<HTMLElement>(null)\` | The element function returns the element |
| \`useRef(0)\` for a value | \`let\` in the component's body |
| \`createContext\`, \`useContext\` | \`createContext\`, \`provide\`, \`useContext\` |
| \`cond && <A />\`, \`cond ? <A /> : <B />\` | \`Show\`, or a plain \`if\` when \`cond\` never changes |
| \`items.map((x) => <Row key={x.id} />)\` | \`Each\`, or a plain \`for\` when the list never changes |
| \`<Suspense>\` with \`use(promise)\` | \`resource\` and \`Match\` |
| Error boundary | \`Catch\` |
| \`createPortal(node, target)\` | \`Portal(target, () => { … })\` |
| \`onChange\` on a text field | \`oninput\` |
| \`onDoubleClick\` | \`ondblclick\`: events have their DOM names, in lower case |
| \`onFocus\` on a container | \`onfocusin\`, which bubbles as React's does |
| \`dangerouslySetInnerHTML\` | Set \`el.innerHTML\` in the children callback |
| \`createRoot(el).render(<App />)\` | \`mount(App, el)\` |
| React Testing Library | [\`fia/testing\`](../guide/testing.md) |

## State

\`useState\` gives a value and a setter. A signal is both: read \`count.value\`, write \`count.value\`. The new value is there on the next line, and so is the updated page.

\`\`\`ts
const count = $(Mut(0));

button("Add two", () => {
  count.value++;
  count.value++;            // no updater function needed
  console.log(count.value); // 2, not the old value
});
\`\`\`

\`$(0)\` without \`Mut\` can't be written: state is [read-only until you opt in](../guide/stores.md#immutable-by-default). For an object, name the keys that change. You replace nested values, as in React:

\`\`\`ts
const profile = $({ id: 7, name: "Ada", tags: ["math"] }, "name", "tags");

profile.name = "Grace";
profile.tags = [...profile.tags, "navy"];
\`\`\`

React waits until your handler ends and renders once. Fia updates after every write, so put writes that belong together in [\`batch\`](../guide/reactivity.md#batching).

## Pass signals, not values

This is the mistake React habits cause most. In React, \`<p>{count}</p>\` is run again with the new count. In Fia nothing runs again, so an element needs the signal:

\`\`\`ts
const count = $(Mut(0)); // @hide
p(count);                            // ✅ updates
p($(() => \`Count: \${count.value}\`)); // ✅ updates
p(\`Count: \${count.value}\`);          // ❌ W104: always "Count: 0"
\`\`\`

It also applies to a component's props. A prop that changes has the type \`Signal<T>\`, and the caller passes the signal:

\`\`\`ts
function Price(props: { currency: string; amount: Signal<number> }) {
  return p($(() => \`\${props.amount.value} \${props.currency}\`));
}

const amount = $(Mut(10));
Price({ currency: "EUR", amount });
\`\`\`

[\`fia-analyzer\`](../guide/type-safety.md#fia-check) finds the wrong version at compile time. Turn it on before you start: it catches most of what a React reflex gets wrong.

## Elements appear where you call them

JSX makes a description you can keep in a variable and place later. An element function creates the element and appends it to the current parent, right then. To place something later, or to let a component decide where it goes, pass a function:

\`\`\`tsx title="React"
<Panel icon={<Star />}>
  <p>Hello</p>
</Panel>
\`\`\`

\`\`\`ts title="Fia"
declare function Star(): void; // @hide
function Panel(props: { icon: () => void }, children: () => void) {
  return section(() => {
    props.icon();
    div({ class: "body" }, children);
  });
}

Panel({ icon: () => Star() }, () => {
  p("Hello");
});
\`\`\`

## Conditions

An \`if\` in the component's body is decided once. Use [\`Show\`](../guide/control-flow.md#show) for a condition that changes. Its branch gets the value with \`null\` removed from the type:

\`\`\`ts
type User = { name: string };
const session = $({ user: null as User | null }, "user");

Show(() => session.user, {
  then: (user) => p($(() => \`Signed in as \${user.value.name}\`)),
  else: () => p("Signed out"),
});
\`\`\`

For more than two cases use [\`Match\`](../guide/control-flow.md#match), which doesn't compile until every case is handled.

An early \`return\` is a condition too: \`if (!user) return <Login />\` becomes a \`Show\` with an \`else\`.

## Lists

[\`Each\`](../guide/control-flow.md#each) needs no \`key\`: objects are recognized by identity. That has one consequence. In React, \`{ ...task, done: true }\` keeps the row, because its \`key\` is the same. In Fia a new object is a new row: the old one is removed and a new one is rendered, also when you pass a key function. If the old row had the keyboard focus, the focus is lost.

So decide per field:

- **It changes while the row is shown** (a checkbox, a counter, a text being edited): make the field a signal, like \`done\` in the example above.
- **It doesn't:** leave it a plain value, and replace the object when it does change.

## Effects

Most effects in a React app aren't needed here. Something computed from state is \`$(() => …)\`. Something that happens because of a click belongs in the click's handler. What is left is work outside the page: storage, timers, subscriptions.

\`\`\`tsx title="React"
useEffect(() => {
  const id = setInterval(() => refresh(symbol), 5000);
  return () => clearInterval(id);
}, [symbol, refresh]);
\`\`\`

\`\`\`ts title="Fia"
declare const symbol: Signal<string>; // @hide
declare function refresh(symbol: string): void; // @hide
$e(() => {
  const current = symbol.value;
  const id = setInterval(() => refresh(current), 5000);
  onCleanup(() => clearInterval(id));
});
\`\`\`

- There is no dependency array. The effect runs again when a signal it read changes. To read one without that, use [\`peek()\` or \`untrack\`](../guide/reactivity.md#reading-without-tracking).
- It runs right away, while the component renders, not after paint. Code that measures the page goes in [\`onMount\`](../guide/elements.md#lifecycle).
- There is no Strict Mode, so nothing runs twice.

## Refs

An element function returns the element, typed. Inside its children callback you also get it as the first parameter:

\`\`\`ts
section((el, onMount) => {
  const search = input({ type: "search", ariaLabel: "Search" });
  onMount(() => {
    search.focus();
    console.log(el.offsetHeight);
  });
});
\`\`\`

## Forms

\`value\` and \`checked\` take a signal, and a handler writes it back, as in a controlled input. Three things differ:

- **React's \`onChange\` is \`oninput\`.** In Fia, \`onchange\` is the browser's event: for a text field it fires when the user leaves it.
- **A field isn't put back when the state didn't change.** If you clean up what the user types, write the result to the field too:

  \`\`\`ts
  const digits = $(Mut(""));

  input({
    type: "text",
    ariaLabel: "Amount",
    value: digits,
    oninput: (e) => {
      const clean = e.currentTarget.value.replace(/\\D/g, "");
      e.currentTarget.value = clean; // "12a" → "12", also when digits was "12" already
      digits.value = clean;
    },
  });
  \`\`\`

- **A \`select\` takes \`value\` too**, also when its options load later. If no option has the value, it shows nothing, where React shows the first option:

  \`\`\`ts
  const size = $(Mut("m"));

  select({ ariaLabel: "Size", value: size, onchange: (e) => (size.value = e.currentTarget.value) }, () => {
    for (const s of ["s", "m", "l"]) option(s, { value: s });
  });
  \`\`\`

## Loading data

A fetch in \`useEffect\`, a data library or \`use()\` with \`<Suspense>\` all become [\`resource\`](../guide/reactivity.md#async-data). It aborts the old request when its source changes, and \`Match\` makes you handle loading and errors. [\`fetchJson\`](../guide/type-safety.md#requests) is \`fetch()\` with the \`response.ok\` check and the shape of the data built in; it takes a Zod or Valibot schema too:

\`\`\`ts
interface User { readonly name: string }
const isUser = (value: unknown): value is User =>
  typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";
const id = $(Mut(1));

const user = resource(id, (id, signal) => fetchJson(\`/api/users/\${id}\`, isUser, { signal }));

Match(user, "status", {
  loading: () => p("Loading…"),
  ready: (u) => p($(() => u.value.data.name)),
  error: () => p("Couldn't load the user"),
});
\`\`\`

There is no shared cache between components, as TanStack Query has. Create the resource where its users can all reach it: in a parent, in context or in a module.

## Shared state

Context works the same way, except that the value isn't reactive by itself: provide a signal or a store ([Context](../guide/components.md#context)). What you keep in Redux, Zustand or Jotai is a module that exports a store and the functions that change it:

\`\`\`ts title="cart.ts"
interface Item { name: string; price: number }

export const cart = $({ items: [] as Item[] }, "items");
export const total = $(() => cart.items.reduce((sum, item) => sum + item.price, 0));
export const addItem = (item: Item) => {
  cart.items = [...cart.items, item];
};
\`\`\`

Any component reads \`cart.items\` or \`total\` in a binding and follows it. There is no provider, selector or hook. On a server, a module is shared by every request, so state that belongs to one user goes in context there.

## Starting over with a new key

\`<Profile key={userId} />\` throws the old component away when the id changes. \`Each\` over a list of one does the same:

\`\`\`ts
declare function Profile(props: { id: number }): void; // @hide
const userId = $(Mut(1));

Each(() => [userId.value], (id) => Profile({ id }));
\`\`\`

Often you don't need it: pass the signal, and the parts that depend on it update.

## Move an app piece by piece

React and Fia can be on the same page, so you don't need one big rewrite. Fia needs no build plugin: [install it](../installation.md#install-the-package) next to React and write components in \`.ts\` files.

**1. Start with a leaf**, a component with no React components inside. This wrapper mounts it, and turns a prop into a signal:

\`\`\`tsx title="React"
import { useEffect, useRef, useState } from "react";
import { $, Mut, mount } from "fia";
import { PriceChart } from "./price-chart"; // written in Fia

export function PriceChartHost({ symbol }: { symbol: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [current] = useState(() => $(Mut(symbol)));

  useEffect(() => {
    current.value = symbol;
  }, [current, symbol]);

  useEffect(() => {
    if (host.current) return mount(() => PriceChart({ symbol: current }), host.current);
  }, [current]);

  return <div ref={host} />;
}
\`\`\`

\`mount\` returns the function that unmounts, which is what an effect returns.

**2. Move shared state.** Put it in Fia signals, and let the React components that are left read them through a hook:

\`\`\`tsx title="React"
import { useSyncExternalStore } from "react";
import { $e, untrack, type Signal } from "fia";

export function useSignalValue<T>(signal: Signal<T>): Signal<T>["value"] {
  return useSyncExternalStore(
    (notify) =>
      $e(() => {
        signal.value; // follow this signal
        untrack(notify);
      }),
    () => signal.peek(),
    () => signal.peek(),
  );
}
\`\`\`

**3. Move the parents.** A Fia component can hold a React one that isn't moved yet:

\`\`\`tsx title="React"
import { createRoot } from "react-dom/client";
import { div, onCleanup } from "fia";
import { OldTable } from "./old-table"; // still React

export function OldTableHost() {
  return div((host) => {
    const root = createRoot(host);
    root.render(<OldTable />);
    onCleanup(() => root.unmount());
  });
}
\`\`\`

**4. Mount the app with Fia** when only the root is left, and remove React.

> [!WARNING]
> While both are on the page, React's handlers run before Fia's. A React component that calls \`stopPropagation()\` keeps the event from every Fia handler inside it, because Fia listens on the document. The other way around has no effect: React has already handled the event.

React context doesn't reach into Fia components, or the other way around. Pass what they need as props, or share a module.

## What Fia doesn't have

Check these before you start:

- **A router or a full-stack framework.** A small app can [\`Match\` on the route](../guide/control-flow.md#strings). There is no replacement for Next.js or React Router. [Server rendering](../guide/server-rendering.md) and [hydration](../guide/server-rendering.md#on-the-client) are there, but streaming and server components aren't.
- **React's component libraries.** They only run in React. You can keep one in a host, as in step 3.
- **React Native.** Fia renders to the DOM.
- **Transitions and deferred values.** Updates are small and synchronous, and there is no scheduler.

## Before you're done

1. Search for \`.value\` passed straight to an element, and for destructured stores. [\`fia-analyzer\`](../guide/type-safety.md#fia-check) reports the first.
2. Look at every \`$e\`. If it writes a signal, it should probably be a \`$(() => …)\`.
3. Use the page with a keyboard. Fia's types and analyzer check [accessibility](../guide/accessibility.md) more strictly than React does, so expect them to report problems the old app had.
4. If a coding agent does the work, give it [the instructions for agents](../agents.md) first. Agents write React by habit.
`;var ys=`# Migrate from Vue

For people who know Vue and want to move a component, or a whole app, to Fia. The Vue code here is Vue 3 with \`<script setup>\`. If yours uses the Options API, see [Options API](#options-api) first.

You already know most of the model. A signal is a \`ref\`, a computed is a \`computed\`, and a component's setup runs once in both. What changes is the template: Fia has none. You call functions such as \`div()\` and \`button()\` in TypeScript, and pass a signal wherever the page should follow one.

## One component, both ways

A task list with a form, a list and a count.

\`\`\`vue title="Vue"
<script setup lang="ts">
import { computed, ref } from "vue";

interface Task { id: number; title: string; done: boolean }

defineProps<{ heading: string }>();

const draft = ref("");
const tasks = ref<Task[]>([]);
const left = computed(() => tasks.value.filter((t) => !t.done).length);

function add() {
  tasks.value.push({ id: Date.now(), title: draft.value, done: false });
  draft.value = "";
}
<\/script>

<template>
  <section>
    <h2>{{ heading }}</h2>
    <p>{{ left }} left</p>
    <form @submit.prevent="add">
      <input v-model="draft" aria-label="New task" />
      <button type="submit">Add</button>
    </form>
    <ul>
      <li v-for="task in tasks" :key="task.id">
        <label><input v-model="task.done" type="checkbox" /> {{ task.title }}</label>
      </li>
    </ul>
  </section>
</template>
\`\`\`

\`\`\`ts title="Fia"
import { $, Each, Mut, button, form, h2, input, label, li, p, section, span, ul } from "fia";
import type { WritableSignal } from "fia";

interface Task { id: number; title: string; done: WritableSignal<boolean> }

export function Tasks(props: { heading: string }) {
  const draft = $(Mut(""));
  const state = $({ tasks: [] as Task[] }, "tasks");
  const left = $(() => state.tasks.filter((t) => !t.done.value).length);

  const add = (e: SubmitEvent) => {
    e.preventDefault();
    state.tasks = [...state.tasks, { id: Date.now(), title: draft.value, done: $(Mut(false)) }];
    draft.value = "";
  };

  return section(() => {
    h2(props.heading);
    p($(() => \`\${left.value} left\`));
    form({ onsubmit: add }, () => {
      input({ type: "text", ariaLabel: "New task", value: draft, oninput: (e) => (draft.value = e.currentTarget.value) });
      button({ type: "submit", textContent: "Add" });
    });
    ul(() => {
      Each(() => state.tasks, (task) => {
        li(() => {
          label(() => {
            input({ type: "checkbox", checked: task.done, onchange: (e) => (task.done.value = e.currentTarget.checked) });
            span(task.title);
          });
        });
      });
    });
  });
}
\`\`\`

\`done\` is a signal of its own because it changes while its row is on the page. [State](#state) explains why.

## What becomes what

| Vue | Fia |
|---|---|
| \`ref(0)\` | \`$(Mut(0))\` |
| \`reactive({ … })\` | A store: \`$({ … }, "key")\` |
| \`shallowRef(value)\` | \`$(Shallow(value))\` |
| \`readonly(state)\` | The default: leave \`Mut\` out |
| \`computed(() => …)\` | \`$(() => …)\` |
| \`watchEffect(fn)\` | \`$e(fn)\` |
| \`watch(source, fn)\` | See [Watchers](#watchers) |
| \`onMounted\` | \`onMount\`, from an element's children callback |
| \`onUnmounted\`, \`onWatcherCleanup\` | \`onCleanup\` |
| \`nextTick()\` | Nothing: the page is up to date after each write |
| \`effectScope()\` | \`root\` |
| \`{{ text }}\` | \`p(text)\`, \`span(text)\` |
| \`:title="x"\` | \`{ title: x }\`, with \`x\` a signal |
| \`:class="{ on: active }"\` | \`{ class: { on: active } }\` |
| \`@click="save"\` | \`{ onclick: save }\` |
| \`@click.stop\`, \`@submit.prevent\` | \`e.stopPropagation()\`, \`e.preventDefault()\` in the handler |
| \`v-if\`, \`v-else\` | \`Show\`, or a plain \`if\` when the condition never changes |
| \`v-else-if\` chains | \`Match\` |
| \`v-show\` | \`{ hidden: $(() => !open.value) }\` |
| \`v-for\` | \`Each\`, or a plain \`for\` when the list never changes |
| \`v-model\` | \`value\` and \`oninput\` |
| \`v-html\` | Set \`el.innerHTML\` in the children callback |
| \`useTemplateRef("el")\` | The element function returns the element |
| \`defineProps\` | The function's parameter |
| \`defineEmits\` | Callbacks in props |
| \`defineModel\` | A \`WritableSignal\` in props |
| \`<slot />\`, scoped slots | Callbacks, with arguments for scoped slots |
| \`provide\`, \`inject\` | \`createContext\`, \`provide\`, \`useContext\` |
| \`<Teleport to="body">\` | \`Portal(document.body, () => { … })\` |
| \`onErrorCaptured\` | \`Catch\` |
| \`<Suspense>\`, async \`setup\` | \`resource\` and \`Match\` |
| Pinia | A module that exports a store |
| \`createApp(App).mount("#app")\` | \`mount(App, "#app")\` |
| Vue Test Utils | [\`fia/testing\`](../guide/testing.md) |

## State

A \`ref\` with a primitive is a signal, and \`.value\` works the same way. There are three differences.

**Nothing unwraps \`.value\` for you.** Vue templates do. In Fia, pass the signal itself, or read \`.value\` inside \`$(() => …)\`:

\`\`\`ts
const count = $(Mut(0));

p(count);                            // {{ count }}
p($(() => \`Count: \${count.value}\`)); // Count: {{ count }}
p(\`Count: \${count.value}\`);          // ❌ W104: read once, always "Count: 0"
\`\`\`

The last line is the mistake to watch for, because a template never makes it. [\`fia-analyzer\`](../guide/type-safety.md#fia-check) reports it at compile time.

**State is read-only until you opt in.** \`$(0)\` can't be written, and a store's keys can't either unless you name them. That is a compile error, so you find out at once:

\`\`\`ts
const filters = $({ query: "", page: 1, pageSize: 20 }, "query", "page");

filters.page++;          // ✅ named
// @ts-expect-error
filters.pageSize = 50;   // ❌ not named
\`\`\`

**Stores aren't deep.** \`reactive()\` lets you write at any depth. In a Fia store, a nested object's own keys are read-only, and you replace the object instead:

\`\`\`ts
const state = $({ user: { name: "Ada", city: "London" } }, "user");

// Vue: state.user.city = "Paris"
state.user = { ...state.user, city: "Paris" };
\`\`\`

When one field of an item in a list changes often, such as \`task.done\`, make that field a signal. Replacing the item also works, but it renders the row again: \`Each\` recognizes objects by identity, so a new object is a new row, and keyboard focus inside the old one is lost.

\`$(Mut([…]))\` is an array you can \`push\` to and \`splice\`, if you prefer that to replacing it ([Two ways to update](../guide/stores.md#two-ways-to-update)).

## Updates are synchronous

Vue collects changes and updates the page a moment later, so you wait with \`nextTick()\`. Fia updates before the next line runs:

\`\`\`ts
const open = $(Mut(false));
const panel = section({ ariaLabel: "Details", hidden: $(() => !open.value) });

button("Open", () => {
  open.value = true;
  console.log(panel.offsetHeight); // already visible, no nextTick()
});
\`\`\`

The other side of this: two writes are two updates. Put writes that belong together in [\`batch\`](../guide/reactivity.md#batching).

## Watchers

\`watchEffect\` is \`$e\`. It runs at once, and again when something it read changes. Clean up with \`onCleanup\`:

\`\`\`ts
const symbol = $(Mut("ACME")); // @hide
declare function refresh(symbol: string): void; // @hide
$e(() => {
  const current = symbol.value;
  const id = setInterval(() => refresh(current), 5000);
  onCleanup(() => clearInterval(id));
});
\`\`\`

\`watch\` differs in two ways: it names its source, and it doesn't run at the start. First ask whether you need it. A value computed from others is \`$(() => …)\`, and a request is a [\`resource\`](../guide/reactivity.md#async-data). If you do need the old and the new value, keep the old one:

\`\`\`ts
const page = $(Mut(1)); // @hide
let previous = page.peek();

$e(() => {
  const next = page.value; // the source: the only thing this follows
  if (next === previous) return; // the first run
  const old = previous;
  previous = next;
  untrack(() => console.log(\`page \${old} → \${next}\`));
});
\`\`\`

## Templates

\`v-if\` becomes [\`Show\`](../guide/control-flow.md#show). Its branch gets the value with \`null\` removed from the type:

\`\`\`ts
type User = { name: string };
const session = $({ user: null as User | null }, "user");

Show(() => session.user, {
  then: (user) => p($(() => \`Signed in as \${user.value.name}\`)),
  else: () => p("Signed out"),
});
\`\`\`

\`v-else-if\` chains become [\`Match\`](../guide/control-flow.md#match), which doesn't compile until every case is handled. \`v-for\` becomes [\`Each\`](../guide/control-flow.md#each), usually without a key.

A plain \`if\` or \`for\` works too, and is better when nothing changes. It's decided once, when the component runs.

To start a component over when an id changes, as \`:key="id"\` does, use \`Each\` over a list of one: \`Each(() => [id.value], (id) => Profile({ id }))\`.

## Components

A component is a function in a \`.ts\` file. Props are its parameter, events are callbacks, slots are callbacks too:

\`\`\`vue title="Vue"
<script setup lang="ts" generic="T extends { id: number; name: string }">
defineProps<{ items: T[]; heading: string }>();
const emit = defineEmits<{ pick: [item: T] }>();
<\/script>

<template>
  <section>
    <h2>{{ heading }}</h2>
    <ul>
      <li v-for="item in items" :key="item.id">
        <button type="button" @click="emit('pick', item)">{{ item.name }}</button>
        <slot :item="item" />
      </li>
    </ul>
  </section>
</template>
\`\`\`

\`\`\`ts title="Fia"
function PickList<T extends { id: number; name: string }>(
  props: { items: Signal<readonly T[]>; heading: string; onPick: (item: T) => void },
  details: (item: T) => void,
) {
  return section(() => {
    h2(props.heading);
    ul(() => {
      Each(props.items, (item) => {
        li(() => {
          button(item.name, { type: "button" }, () => props.onPick(item));
          details(item);
        });
      });
    });
  });
}
\`\`\`

- **A prop that changes is a \`Signal<T>\`.** In Vue every prop is reactive. In Fia the type says which ones are: \`items\` can change here, \`heading\` can't. The caller passes the signal, not its value.
- **Attributes don't fall through.** A \`class\` or \`onclick\` reaches the root element only if the component takes it and passes it on.
- **There's nothing to register.** Import the function and call it. An element appears where you call it, so pass a function, not an element, when a component should decide where something goes.

## Forms

\`v-model\` is two props, \`value\` and a handler that writes back. For a component, take a \`WritableSignal\`, as \`defineModel\` gives you:

\`\`\`ts
function TextField(props: { name: string; value: WritableSignal<string> }) {
  return label(() => {
    span(props.name);
    input({ type: "text", value: props.value, oninput: (e) => (props.value.value = e.currentTarget.value) });
  });
}

const city = $(Mut(""));
TextField({ name: "City", value: city });
\`\`\`

- \`v-model.lazy\` is \`onchange\` instead of \`oninput\`. \`.trim\` and \`.number\` are code in the handler.
- For a checkbox use \`checked\` and \`onchange\`.
- A \`select\` takes \`value\` and \`onchange\`, also when its options load later. As with \`v-model\`, it shows nothing if no option has the value:

  \`\`\`ts
  const size = $(Mut("m"));

  select({ ariaLabel: "Size", value: size, onchange: (e) => (size.value = e.currentTarget.value) }, () => {
    for (const s of ["s", "m", "l"]) option(s, { value: s });
  });
  \`\`\`

## Refs and lifecycle

An element function returns the element. \`onMount\` comes from the children callback, and runs when the element is in the page:

\`\`\`ts
section((el, onMount) => {
  const search = input({ type: "search", ariaLabel: "Search" });
  onMount(() => {
    search.focus();
    console.log(el.offsetHeight);
  });
});
\`\`\`

There is no \`onUpdated\` or \`onBeforeMount\`: code before \`return\` runs before the element is in the page, and an update has no lifecycle.

## Shared state

A composable stays what it is: a function that creates signals and returns them. A Pinia store becomes a module:

\`\`\`ts title="cart.ts"
interface Item { name: string; price: number }

export const cart = $({ items: [] as Item[] }, "items");                                // state
export const total = $(() => cart.items.reduce((sum, item) => sum + item.price, 0)); // getter
export const addItem = (item: Item) => {                                                // action
  cart.items = [...cart.items, item];
};
\`\`\`

There is no \`storeToRefs\`, because you don't take a store apart: \`const { items } = cart\` copies the value once. Read \`cart.items\` where you need it. On a server, a module is shared by every request, so state that belongs to one user goes in [context](../guide/components.md#context) there.

## Styles

Fia has no single-file components, so there is no \`<style scoped>\`. Move the styles to a \`.css\` file and import it, or use CSS modules if your bundler has them. Tailwind and other utility classes work as they are.

## Options API

Translate in two steps, in your head or in the code: Options API to Composition API, then to Fia.

| Options API | Fia |
|---|---|
| \`data()\` | A store: \`$({ … }, "key")\` |
| \`computed\` | \`$(() => …)\` |
| \`methods\` | Functions |
| \`watch\` | \`$e\`, or nothing: see [Watchers](#watchers) |
| \`created\` | The function's body |
| \`mounted\` | \`onMount\` |
| \`beforeUnmount\`, \`unmounted\` | \`onCleanup\` |
| \`mixins\` | Functions that return signals |
| \`this.count\` | \`state.count\`: there is no \`this\` |

## Move an app piece by piece

Vue and Fia can be on the same page, so you don't need one big rewrite. Fia needs no build plugin: [install it](../installation.md#install-the-package) next to Vue and write components in \`.ts\` files.

\`fia-analyzer\` needs TypeScript 7. If your \`vue-tsc\` still needs TypeScript 6, install 7 next to it under another name, \`npm install -D typescript-7@npm:typescript@7\`, and import the compiler's API from \`typescript-7\` in the [analyzer script](../guide/type-safety.md#fia-check-command).

**1. Start with a leaf**, a component with no Vue components inside. This wrapper mounts it, and turns a prop into a signal:

\`\`\`vue title="Vue"
<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef, watch } from "vue";
import { $, Mut, mount } from "fia";
import { PriceChart } from "./price-chart"; // written in Fia

const props = defineProps<{ symbol: string }>();
const host = useTemplateRef("host");
const current = $(Mut(props.symbol));
let unmount = () => {};

watch(() => props.symbol, (symbol) => (current.value = symbol));
onMounted(() => {
  if (host.value) unmount = mount(() => PriceChart({ symbol: current }), host.value);
});
onUnmounted(() => unmount());
<\/script>

<template><div ref="host" /></template>
\`\`\`

**2. Move shared state.** Put it in Fia signals, and let the Vue components that are left read them through a composable:

\`\`\`ts nocheck title="Vue"
import { computed, onScopeDispose, shallowRef } from "vue";
import { $e, type Signal } from "fia";

export function useSignalValue<T>(signal: Signal<T>) {
  const latest = shallowRef({ now: signal.peek() });
  onScopeDispose($e(() => {
    latest.value = { now: signal.value };
  }));
  return computed(() => latest.value.now);
}
\`\`\`

**3. Move the parents.** A Fia component can hold a Vue one that isn't moved yet:

\`\`\`ts nocheck title="Fia"
import { createApp } from "vue";
import { div, onCleanup } from "fia";
import OldTable from "./OldTable.vue"; // still Vue

export function OldTableHost() {
  return div((host) => {
    const app = createApp(OldTable);
    app.mount(host);
    onCleanup(() => app.unmount());
  });
}
\`\`\`

**4. Mount the app with Fia** when only the root is left, and remove Vue.

> [!WARNING]
> While both are on the page, Vue's handlers run before Fia's. A Vue \`@click.stop\` keeps the event from every Fia handler inside it, because Fia listens on the document. The other way around has no effect: Vue has already handled the event.

\`provide\` and \`inject\` don't cross between the two. Pass what a component needs as props, or share a module.

## What Fia doesn't have

Check these before you start:

- **A router or a full-stack framework.** A small app can [\`Match\` on the route](../guide/control-flow.md#strings). There is no replacement for Nuxt or Vue Router. [Server rendering](../guide/server-rendering.md) and [hydration](../guide/server-rendering.md#on-the-client) are there, but streaming isn't.
- **\`<Transition>\`, \`<TransitionGroup>\` and \`<KeepAlive>\`.** \`Show\` removes its content at once. To animate, or to keep a component's state while it's hidden, leave it in the page and switch \`hidden\` or a class.
- **Vue's component libraries.** They only run in Vue. You can keep one in a host, as in step 3.
- **Custom directives.** Call a function with the element instead.

## Before you're done

1. Search for \`.value\` passed straight to an element, and for destructured stores. [\`fia-analyzer\`](../guide/type-safety.md#fia-check) reports the first.
2. Look at every \`$e\`. If it writes a signal, it should probably be a \`$(() => …)\`.
3. Use the page with a keyboard. Fia's types and analyzer check [accessibility](../guide/accessibility.md) more strictly than Vue does, so expect them to report problems the old app had.
4. If a coding agent does the work, give it [the instructions for agents](../agents.md) first.
`;var bs=`# Migrate from Solid

For people who know Solid and want to move a component, or a whole app, to Fia. It covers Solid 2 and Solid 1: where they differ, both names are given.

This is the shortest of the moves. Both libraries have signals, components that run once and updates that touch only the DOM nodes concerned. What you lose is the JSX compiler, and with it one thing it did for you: **it made expressions reactive.** In Solid, \`{count() * 2}\` updates. In Fia you write that wrapper yourself: \`$(() => count.value * 2)\`.

## One component, both ways

A task list with a form, a list and a count.

\`\`\`tsx title="Solid 2"
import { createSignal, createStore, For } from "solid-js";

interface Task { id: number; title: string; done: boolean }

export function Tasks(props: { heading: string }) {
  const [draft, setDraft] = createSignal("");
  const [tasks, setTasks] = createStore<Task[]>([]);
  const left = () => tasks.filter((t) => !t.done).length;

  const add = (e: SubmitEvent) => {
    e.preventDefault();
    setTasks((list) => { list.push({ id: Date.now(), title: draft(), done: false }); });
    setDraft("");
  };
  const toggle = (id: number) =>
    setTasks((list) => {
      const task = list.find((t) => t.id === id);
      if (task) task.done = !task.done;
    });

  return (
    <section>
      <h2>{props.heading}</h2>
      <p>{left()} left</p>
      <form onSubmit={add}>
        <input aria-label="New task" value={draft()} onInput={(e) => setDraft(e.currentTarget.value)} />
        <button type="submit">Add</button>
      </form>
      <ul>
        <For each={tasks}>
          {(task) => (
            <li>
              <label>
                <input type="checkbox" checked={task.done} onChange={() => toggle(task.id)} />
                {task.title}
              </label>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
\`\`\`

\`\`\`ts title="Fia"
import { $, Each, Mut, button, form, h2, input, label, li, p, section, span, ul } from "fia";
import type { WritableSignal } from "fia";

interface Task { id: number; title: string; done: WritableSignal<boolean> }

export function Tasks(props: { heading: string }) {
  const draft = $(Mut(""));
  const state = $({ tasks: [] as Task[] }, "tasks");
  const left = $(() => state.tasks.filter((t) => !t.done.value).length);

  const add = (e: SubmitEvent) => {
    e.preventDefault();
    state.tasks = [...state.tasks, { id: Date.now(), title: draft.value, done: $(Mut(false)) }];
    draft.value = "";
  };

  return section(() => {
    h2(props.heading);
    p($(() => \`\${left.value} left\`));
    form({ onsubmit: add }, () => {
      input({ type: "text", ariaLabel: "New task", value: draft, oninput: (e) => (draft.value = e.currentTarget.value) });
      button({ type: "submit", textContent: "Add" });
    });
    ul(() => {
      Each(() => state.tasks, (task) => {
        li(() => {
          label(() => {
            input({ type: "checkbox", checked: task.done, onchange: (e) => (task.done.value = e.currentTarget.checked) });
            span(task.title);
          });
        });
      });
    });
  });
}
\`\`\`

\`done\` is a signal because a Fia store isn't deep. [Stores](#stores) explains why.

## What becomes what

| Solid | Fia |
|---|---|
| \`const [n, setN] = createSignal(0)\` | \`const n = $(Mut(0))\` |
| \`n()\`, \`setN(1)\`, \`setN((x) => x + 1)\` | \`n.value\`, \`n.value = 1\`, \`n.value++\` |
| \`createMemo(() => …)\` | \`$(() => …)\` |
| \`createStore({ … })\` | \`$({ … }, "key")\` |
| \`createEffect\` | \`$e\` |
| \`batch\` (Solid 1) | \`batch\` |
| \`flush()\` (Solid 2) | Nothing: updates are synchronous |
| \`untrack\` | \`untrack\`, or \`n.peek()\` |
| \`onMount\` (1), \`onSettled\` (2) | \`onMount\`, from an element's children callback |
| \`onCleanup\` | \`onCleanup\` |
| \`createRoot\` | \`root\` |
| \`createSelector\` (1), \`createProjection\` for a selection (2) | \`selector\` |
| \`<Show when={…} fallback={…}>\` | \`Show(when, { then, else })\` |
| \`<For each={…}>\` | \`Each(items, render)\` |
| \`<For keyed={false}>\` (2), \`<Index>\` (1) | Nothing direct: see [Lists](#lists) |
| \`<Switch>\`, \`<Match>\` | \`Match\` |
| \`<Errored>\` (2), \`<ErrorBoundary>\` (1) | \`Catch\` |
| \`<Loading>\` (2), \`<Suspense>\` (1) | \`resource\` and \`Match\` |
| \`createMemo(async)\` (2), \`createResource\` (1) | \`resource\` |
| \`<Portal mount={el}>\` | \`Portal(el, () => { … })\` |
| \`<Theme value={…}>\` (2), \`<Theme.Provider>\` (1) | \`provide(Theme, value, () => { … })\` |
| \`useContext\` | \`useContext\` |
| \`merge\`, \`omit\` (2), \`mergeProps\`, \`splitProps\` (1) | Spread and rest: props are a plain object |
| \`children(() => props.children)\` | Nothing: children are a callback |
| \`ref={el}\` | The element function returns the element |
| \`ref={tooltip()}\` (2), \`use:tooltip\` (1) | Call the function with the element |
| \`class={{ on: active() }}\` (2), \`classList\` (1) | \`class: { on: active }\` |
| \`onClick\`, \`onInput\` | \`onclick\`, \`oninput\`: DOM names, in lower case |
| \`render(() => <App />, el)\` | \`mount(App, el)\` |

## Wrap expressions yourself

Solid's compiler turns every expression in JSX into a small effect. Fia has no compiler, so an element updates only when you pass it a signal:

\`\`\`ts
const count = $(Mut(0));

p(count);                             // {count()}
p($(() => \`Count: \${count.value}\`));  // Count: {count()}
p({ class: { high: $(() => count.value > 9) }, textContent: count });
p(\`Count: \${count.value}\`);           // ❌ W104: read once, always "Count: 0"
\`\`\`

The last line is the mistake to watch for. [\`fia-analyzer\`](../guide/type-safety.md#fia-check) reports it at compile time.

A signal is also callable, so \`count()\` reads and \`count(5)\` writes. That can help while you move code, but \`count((x) => x + 1)\` doesn't call the function: write \`count.value++\`.

## Props

Solid's props are getters: \`<Price amount={amount()} />\` passes something that updates, and destructuring breaks it. Fia's props are the plain object you pass. A prop that changes has the type \`Signal<T>\`, and you pass the signal, not its value:

\`\`\`ts
function Price(props: { currency: string; amount: Signal<number> }) {
  const { currency, amount } = props; // fine: amount is still a signal
  return p($(() => \`\${amount.value} \${currency}\`));
}

const amount = $(Mut(10));
Price({ currency: "EUR", amount });
\`\`\`

So \`mergeProps\` and \`splitProps\` have no counterpart: \`{ size: "m", ...props }\` and \`const { label, ...rest } = props\` do the job. Stores are the exception: destructuring one still copies its values.

Children are a callback, because an element is appended to the current parent when you call it. That's also why a component takes a function, not an element, for something it places itself:

\`\`\`ts
function Panel(props: { icon: () => void }, children: () => void) {
  return section(() => {
    props.icon();
    div({ class: "body" }, children);
  });
}

Panel({ icon: () => span("★", { ariaHidden: "true" }) }, () => {
  p("Hello");
});
\`\`\`

## Stores

Both have stores that track each property. Fia's differ in two ways.

**You name the keys that change.** There is no setter function. The object itself can be written, for the keys you named, and everything else is a compile error ([Immutable by default](../guide/stores.md#immutable-by-default)):

\`\`\`ts
const filters = $({ query: "", page: 1, pageSize: 20 }, "query", "page");

filters.page++;          // ✅ named
// @ts-expect-error
filters.pageSize = 50;   // ❌ not named
\`\`\`

**They aren't deep.** Solid lets you write \`user.address.city\` through the setter. In Fia, a nested object's own keys are read-only, and you replace the object:

\`\`\`ts
const state = $({ user: { name: "Ada", city: "London" } }, "user");

// Solid 2: setState((s) => { s.user.city = "Paris"; })
// Solid 1: setState("user", "city", "Paris")
state.user = { ...state.user, city: "Paris" };
\`\`\`

When one field of an item in a list changes while its row is shown, such as \`task.done\`, make that field a signal. \`produce\`, \`reconcile\` and path setters have no counterpart. \`unwrap\` (1) and \`snapshot\` (2) are described in [Snapshots and raw values](../guide/stores.md#snapshots-and-raw-values).

## Effects

Fia's effect has one function, like Solid 1's. Solid 2 code goes back from two functions to one:

\`\`\`tsx title="Solid 2"
createEffect(
  () => symbol(),
  (current) => {
    const id = setInterval(() => refresh(current), 5000);
    return () => clearInterval(id);
  },
);
\`\`\`

\`\`\`ts title="Fia"
declare const symbol: Signal<string>; // @hide
declare function refresh(symbol: string): void; // @hide
$e(() => {
  const current = symbol.value;
  const id = setInterval(() => refresh(current), 5000);
  onCleanup(() => clearInterval(id));
});
\`\`\`

- **Everything the function reads is followed**, also what Solid 2 would have read in the second function. Put what should only be read, not followed, in [\`untrack\`](../guide/reactivity.md#reading-without-tracking). The same replaces Solid 1's \`on()\`.
- **It runs right away**, while the component renders. Solid waits until rendering is done. Code that needs the element in the page goes in [\`onMount\`](../guide/elements.md#lifecycle).
- **Writes are synchronous.** In Solid 2, \`count()\` returns the old value until the next microtask or \`flush()\`. In Fia, the value and the page are new on the next line, as in Solid 1. Two writes are two updates, so use [\`batch\`](../guide/reactivity.md#batching) for writes that belong together.

## Conditions

\`Show\` looks alike. Its branch gets a signal of the value, with \`null\` removed from the type:

\`\`\`ts
type User = { name: string };
const session = $({ user: null as User | null }, "user");

Show(() => session.user, {
  then: (user) => p($(() => \`Signed in as \${user.value.name}\`)),
  else: () => p("Signed out"),
});
\`\`\`

It keeps its content while the value stays truthy, as Solid's does without \`keyed\`. For the \`keyed\` behavior, where a new value starts the content over, use \`Each\` over a list of one: \`Each(() => [id.value], (id) => Profile({ id }))\`.

Solid's \`<Switch>\` renders the first condition that holds. Fia's [\`Match\`](../guide/control-flow.md#match) looks at one value, usually a union, and doesn't compile until every case is handled. For unrelated conditions, compute a union first:

\`\`\`ts
declare const failed: Signal<boolean>; // @hide
declare const items: Signal<readonly string[]>; // @hide
const view = $((): "error" | "empty" | "list" =>
  failed.value ? "error" : items.value.length === 0 ? "empty" : "list",
);

Match(view, {
  error: () => p("Something went wrong"),
  empty: () => p("Nothing here yet"),
  list: () => ul(() => Each(items, (item) => li(item))),
});
\`\`\`

## Lists

\`Each\` recognizes objects by identity, like \`<For>\`: a new object is a new row. There are two differences:

- **\`index\` is a number, not a function.** It's the position when the row was rendered, and doesn't change when rows move.
- **There is no \`<Index>\`** (\`keyed={false}\` in Solid 2), which keeps a row and changes its item. When the items are values that change in place, such as the fields of a form, make each one a signal in the array.

There is no \`fallback\` either: use \`Show\` for the empty list, or a \`Match\` as above.

## Async data

[\`resource\`](../guide/reactivity.md#async-data) keeps the name of Solid 1's \`createResource\`, but its value is a state you match on: loading, ready or error. There is no boundary further up that waits for it:

\`\`\`tsx title="Solid 2"
const user = createMemo(() => fetchUser(id()));

<Errored fallback={<p>Couldn't load the user</p>}>
  <Loading fallback={<p>Loading…</p>}>
    <p>{user().name}</p>
  </Loading>
</Errored>
\`\`\`

\`\`\`ts title="Fia"
type User = { name: string }; // @hide
declare const id: Signal<number>; // @hide
declare function fetchUser(id: number, signal: AbortSignal): Promise<User>; // @hide
const user = resource(id, (id, signal) => fetchUser(id, signal));

Match(user, "status", {
  loading: () => p("Loading…"),
  ready: (u) => p($(() => u.value.data.name)),
  error: () => p("Couldn't load the user"),
});
\`\`\`

To keep showing the old data during a reload, read \`previous\` in the loading state. \`refresh(user)\` (2) and \`refetch()\` (1) are \`user.refetch()\`. There is no \`mutate\` and no optimistic store: keep such a value in a signal of your own.

## Refs and directives

An element function returns the element. A directive is a function you call with it, in the children callback:

\`\`\`ts
function autofocus(el: HTMLElement, onMount: (fn: () => void) => void) {
  onMount(() => el.focus());
}

form((el, onMount) => {
  const search = input({ type: "search", ariaLabel: "Search" });
  autofocus(search, onMount);
});
\`\`\`

## Forms

\`value\` and \`checked\` take a signal, and a handler writes it back. As in Solid, a field isn't put back when the state didn't change, so if you clean up what the user types, write the result to \`e.currentTarget.value\` too.

A \`select\` takes \`value\` the same way, also when its options load later. If no option has the value, it shows nothing:

\`\`\`ts
const size = $(Mut("m"));

select({ ariaLabel: "Size", value: size, onchange: (e) => (size.value = e.currentTarget.value) }, () => {
  for (const s of ["s", "m", "l"]) option(s, { value: s });
});
\`\`\`

## Move an app piece by piece

Solid and Fia can be on the same page, so you don't need one big rewrite. Fia needs no build plugin: [install it](../installation.md#install-the-package) next to Solid and write components in \`.ts\` files.

**1. Start with a leaf**, a component with no Solid components inside. This wrapper mounts it, and turns a prop into a Fia signal:

\`\`\`tsx title="Solid 2"
import { createEffect, onSettled, untrack } from "solid-js";
import { $, Mut, mount } from "fia";
import { PriceChart } from "./price-chart"; // written in Fia

export function PriceChartHost(props: { symbol: string }) {
  let host!: HTMLDivElement;
  const current = $(Mut(untrack(() => props.symbol)));

  createEffect(() => props.symbol, (symbol) => { current.value = symbol; });
  onSettled(() => mount(() => PriceChart({ symbol: current }), host));

  return <div ref={host} />;
}
\`\`\`

\`\`\`tsx title="Solid 1"
import { createEffect, onCleanup, onMount } from "solid-js";
import { $, Mut, mount } from "fia";
import { PriceChart } from "./price-chart"; // written in Fia

export function PriceChartHost(props: { symbol: string }) {
  let host!: HTMLDivElement;
  const current = $(Mut(props.symbol));

  createEffect(() => { current.value = props.symbol; });
  onMount(() => onCleanup(mount(() => PriceChart({ symbol: current }), host)));

  return <div ref={host} />;
}
\`\`\`

**2. Move shared state.** Put it in Fia signals, and let the Solid components that are left read them through an accessor:

\`\`\`tsx title="Solid 2"
import { createSignal, onSettled } from "solid-js";
import { $e, type Signal } from "fia";

export function fromFia<T>(signal: Signal<T>) {
  const [value, setValue] = createSignal({ now: signal.peek() });
  onSettled(() => $e(() => { setValue({ now: signal.value }); }));
  return () => value().now;
}
\`\`\`

In Solid 1, replace the \`onSettled\` line with \`onCleanup($e(() => { setValue({ now: signal.value }); }));\`.

**3. Move the parents.** A Fia component can hold a Solid one that isn't moved yet:

\`\`\`tsx title="Solid"
import { render } from "@solidjs/web"; // Solid 1: "solid-js/web"
import { div, onCleanup } from "fia";
import { OldTable } from "./old-table"; // still Solid

export function OldTableHost() {
  return div((host) => {
    onCleanup(render(() => <OldTable />, host));
  });
}
\`\`\`

**4. Mount the app with Fia** when only the root is left, and remove Solid and its compiler plugin.

> [!WARNING]
> While both are on the page, a Solid 2 component that calls \`stopPropagation()\` keeps the event from every Fia handler inside it: Solid 2 listens on its root element, and Fia on the document, which the event reaches later. Solid 1 listens on the document too, so there both handlers run, and neither can stop the other.

Solid context doesn't reach into Fia components, or the other way around. Pass what they need as props, or share a module.

## What Fia doesn't have

Check these before you start:

- **A router or a full-stack framework.** A small app can [\`Match\` on the route](../guide/control-flow.md#strings). There is no replacement for SolidStart or Solid Router. [Server rendering](../guide/server-rendering.md) and [hydration](../guide/server-rendering.md#on-the-client) are there, but streaming and server functions aren't.
- **Transitions and optimistic updates.** Nothing holds the old page while new data loads, except \`previous\` in a resource.
- **Deep stores**, as described [above](#stores).
- **Solid's component libraries.** They only run in Solid. You can keep one in a host, as in step 3.

## Before you're done

1. Search for \`.value\` passed straight to an element, and for destructured stores. [\`fia-analyzer\`](../guide/type-safety.md#fia-check) reports the first.
2. Look at every \`$e\`. If it writes a signal, it should probably be a \`$(() => …)\`.
3. Use the page with a keyboard. Fia's types and analyzer check [accessibility](../guide/accessibility.md) more strictly than Solid does, so expect them to report problems the old app had.
4. If a coding agent does the work, give it [the instructions for agents](../agents.md) first.
`;var ws=`# Best practices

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
p(\`Count: \${count.value}\`);            // ❌ W104: renders "Count: 0" forever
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

## Errors

- **Return \`Result<T, E>\` for expected failures.** Use \`ok(value)\` and \`err(error)\` instead of \`throw\` (\`W110\`). \`Result\` carries both \`ok: true | false\` for \`if (res.ok)\` narrowing and \`status: "ok" | "err"\` for exhaustive \`Match(res, "status", { ok, err })\`.
- **Wrap throwing JS and Web APIs at the boundary.** Use \`tryCatch\` and \`tryAsync\` around \`JSON.parse\`, \`new URL\`, \`localStorage\` and third-party libraries instead of \`try\`/\`catch\` (\`W111\`).
- **Send requests with \`fetchJson\` and \`fetchOk\`,** not with \`fetch\` (\`W126\`). \`fetch\` gives a 404 or a 500 as a normal answer, and \`(await r.json()) as User\` is a claim nobody checks. Theirs is a \`Result\` with every failure typed, and data of the shape you asked for. See [Requests](guide/type-safety.md#requests).
- **Never discard a \`Result\`.** Always branch on \`result.ok\` or return it to the caller; \`fia-analyzer\` flags ignored \`Result\` and \`Promise<Result>\` values (including \`void\`) as \`W109\`.
- **Look elements up with \`query\`, \`queryAll\` and \`closest\`,** not with \`querySelector\` or \`getElementById\` (\`W125\`). A missing element is a \`Result\` to handle instead of a \`null\` to forget. Name the tag, \`query("button#save")\`, and the result has its type; \`fia-analyzer\` reports a lookup for something nothing creates (\`W124\`).
- **Reserve \`Catch\` for unexpected panics.** Keep \`Catch\` around risky subtrees or third-party widgets so an unexpected defect degrades locally instead of taking down the page.

## Accessibility

- Use the element for the job: \`button\` for actions, \`a\` for navigation, \`label\` around or for every input, headings in order (\`h1\` → \`h2\` → \`h3\`, never empty, one \`h1\` per page: \`W210\`, \`W211\`, \`W234\`).
- Keep DOM nesting valid: metadata tags (\`title\`, \`base\`, \`meta\`, \`link\`) inside \`head()\` (\`W113\`); no block tags in \`p()\` or phrasing tags, no bare \`tr()\` in \`table()\`, no nested \`form()\`/\`a()\`/\`button()\`, SVG children inside \`svg()\` and HTML inside \`svgForeignObject()\` (\`W114\`); no interactive controls inside \`a()\` or \`button()\` (\`W223\`). \`fia-analyzer\` verifies all of these at compile time with zero runtime cost.
- Give icon-only buttons an \`ariaLabel\`.
- Fia's ARIA types reject roles without required names (\`listbox\`, \`dialog\`, …) and invalid \`aria-*\` values. Fix the markup rather than casting.
- Prefer native \`dialog\`, \`details\` and form validation to hand-built versions.
- Put \`onclick\` on a \`button\` or \`a\`, which work from the keyboard. On a container, use it only to handle clicks on the controls inside it, for example one handler for a list.
- Give every \`img\` meaningful \`alt\` text, or \`alt: ""\` if it is decorative.
- Announce changes that happen without a page load in a \`role: "status"\` region.
- Fix every \`[Fia W2xx]\` warning, and call \`expectAccessible(view)\` in component tests. Then check what no tool can: tab through each screen and try it with a screen reader. See [Accessibility](guide/accessibility.md).

## TypeScript

- Compile with \`"strict": true\` plus \`noUncheckedIndexedAccess\` and \`exactOptionalPropertyTypes\` (see [TypeScript settings](installation.md#typescript-settings)), and run \`tsc --noEmit\` in CI. Most Fia mistakes are type errors.
- Annotate literal unions when creating signals, \`$(Mut<Theme>("light"))\`, so the signal accepts every member.
- Type component props explicitly; let everything else infer.

## Common mistakes

| Mistake | What happens | Fix |
|---|---|---|
| \`p(count.value)\` | The text never updates | \`p(count)\` or \`p($(() => …))\` |
| \`p({ class: "note" }, signal)\` | Compile error: children go after props, and a signal isn't a callback | \`p(signal, { class: "note" })\` |
| \`button("Open", open)\`, with a signal | Compile error: a click would write the event into it | \`button("Open", () => (open.value = true))\` |
| \`const { name } = store\` | \`name\` is frozen at its first value | Read \`store.name\` in the binding |
| \`button("Save", props, () => { span("…") })\` | The callback is the click handler, so nothing renders | \`button({ ...props, textContent: "Save" }, () => …)\` |
| Writing a read-only signal or key | Compile error; throws at runtime | \`Mut(...)\` or list the key in \`$(obj, "key")\` |
| An effect writes what it reads | It re-runs itself | Derive with \`$(() => …)\` |
| Using \`Each\`'s \`index\` as identity | The wrong item changes after a reorder | Use the item or its id |
| A timer without \`onCleanup\` | It keeps running after the component is gone | \`onCleanup(() => clearInterval(id))\` |
| \`Show\` for a condition that never changes | Needless bookkeeping | Plain \`if\` |
| Ignoring a returned \`Result\` (\`mount(App, "#app")\` or \`void res\`) | Error is silently dropped (\`W109\`) | Assign and check \`if (!res.ok)\` or return it |
| \`fetch(url).then((r) => r.json() as Promise<User>)\` | A 500 is shown as a user (\`W126\`) | \`fetchJson(url, isUser)\` |
| \`throw\` or \`try\`/\`catch\` in app code | Untyped failure path (\`W110\` / \`W111\`) | Return \`err(...)\`, wrap boundaries in \`tryCatch\` / \`tryAsync\` |
| \`title()\` / \`meta()\` / \`link()\` / \`base()\` outside \`head()\`, or \`head()\` in \`body()\` | Invalid document structure (\`W113\`) | Call metadata tags inside \`head(() => ...)\` |
| \`div()\` in \`p()\`, bare \`tr()\` in \`table()\`, \`svgCircle()\` outside \`svg()\`, nested \`form()\` | Parser rewrites DOM and breaks hydration (\`W114\`) | Follow HTML5/SVG nesting (\`span()\`, \`tbody()\`, \`svg()\`, \`svgForeignObject()\`) |
| A plain \`button\` with a handler inside a \`form\` | It submits the form too (\`W120\`) | \`type: "button"\` |
| \`addEventListener\` with \`stopPropagation()\` around Fia elements | Fia's handlers inside never run (\`W116\`) | An \`on*\` prop |
| A \`document\` listener without \`onCleanup\` | One more is added on every render (\`W121\`) | \`onCleanup(() => document.removeEventListener(...))\` |
| \`button()\` / \`input()\` inside \`a()\` or \`button()\` | Unreachable nested control (\`W223\`) | Move the inner control out as a sibling |

In development, [\`enableDiagnostics()\`](errors.md#dev-diagnostics) from \`fia/dev\` warns about the first row, effects that write what they read, \`Show\` over a condition that never changes, and other mistakes the types can't catch: effects nobody disposes, writes inside computeds, elements with no parent.

## For coding agents

[Coding agents](agents.md) has a block of these rules to paste into your repository's \`AGENTS.md\`, along with where agents find the docs, how they should check their work, and what to look for when reviewing their code.
`;var vs=`# Coding agents

This page is for anyone who has an AI coding agent write Fia code. It covers where an agent finds the docs, the instructions to put in your repository, and the loop an agent should follow. Nothing here depends on a particular agent, model or vendor: it works with any tool that can read files or fetch a URL and run a command.

Fia suits agents well. There's no compiler step or framework runtime to reason about, the API is small, and the types reject most UI mistakes before the code runs, so \`tsc\` gives an agent fast, precise feedback.

## Give it the docs

Agents trained mostly on React and similar libraries will guess at Fia from habit. Give yours the docs before it writes code. To have it port an existing app, point it at the migration guide too: from [React](migrate/from-react.md), [Vue](migrate/from-vue.md) or [Solid](migrate/from-solid.md).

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
- A store writes through to the object it's made from: make it from a copy
  (\`$({ ...DEFAULTS }, "size")\`), never from a shared constant.
- Derive values with \`$(() => ...)\`. Never keep one signal in sync with another
  through an effect, and never write a signal in an effect that reads it.
- Use \`$e\` only for side effects (storage, network, timers, imperative APIs).
  Give timers, listeners and subscriptions an \`onCleanup\`.
- A type error on a write means the state isn't declared mutable: opt in where
  it's declared. Never write \`any\` (\`: any\`, \`as any\`, or an untyped parameter
  that is implicitly \`any\`) or \`@ts-ignore\`: use the real type, or \`unknown\`
  and narrow it. Treat type errors like Rust compiler errors: fix the cause.
- \`items[i]\` and \`record[key]\` are \`T | undefined\`: handle the missing case
  with a check, \`??\`, or a default when destructuring. Use \`!\` only where a
  loop bound proves the index is in range.
- Look elements up with \`query("button#save")\`, \`queryAll("li", list)\` and
  \`closest("li", e.target)\`, never \`querySelector\` or \`getElementById\` (\`W125\`).
  They give a \`Result\` typed by the selector's tag: check \`.ok\`. Look only for
  what the app renders (\`W124\`), while it is on the page (\`W127\`), and test
  classes with \`classList.contains()\`, not \`className.includes()\` (\`W123\`).
  Dynamic classes go in a string or an array, not in an object's key:
  \`\`class: \`item item-\${i}\` \`\`.
- An element gets its place when its children callback has ended. Call
  \`remove()\` on it after that: on what the call returns, or in \`onMount\`
  (\`W128\`). Don't read, change or listen to an element you removed for good
  (\`W129\`).
- Handlers go in props (\`onclick: save\`). \`button\`, \`summary\`, \`option\` and
  \`optgroup\` also take a click handler after the text: \`button("Save", save)\`
  or \`button("Save", props, save)\`. A handler is a function, never a signal.
- Text elements are **text-first, props-second**: \`p("Text", props)\`. Passing
  text or a signal after props (\`p(props, "Text")\`, \`p(props, signal)\`) is
  invalid — the second argument after props must be a children callback.
- Preferred typed shorthands: \`a("#link", "Text", props)\`, \`button("Text", props)\`,
  \`h1("Text", props)\`, \`p("Text", props)\`.
- \`class\` and \`className\` are identical in type and runtime behavior
  (\`className\` aliases \`class\`). Both accept \`Bindable<string>\`,
  \`Bindable<string[]>\`, or \`Record<string, Bindable<boolean>>\` — reactive
  signals work on either (\`class: $(() => active.value ? "on" : "")\` or
  \`class: { on: active }\`).

### Element overloads
| Element | Overloads |
|---|---|
| \`a\` | \`a(children)\`, \`a(href, text)\`, \`a(props)\`, \`a(props, children)\`, \`a(href, text, props)\` |
| \`button\` | \`button(children)\`, \`button(text)\`, \`button(text, onclick)\`, \`button(props)\`, \`button(props, children)\`, \`button(text, props)\`, \`button(text, props, onclick)\` |
| \`h1\`, \`p\`, \`span\`, \`div\` | \`el()\`, \`el(children)\`, \`el(text)\`, \`el(text, children)\`, \`el(props)\`, \`el(props, children)\`, \`el(text, props)\`, \`el(text, props, children)\` |

\`a(href, props)\` is not in the TypeScript overloads; pass \`href\` inside \`props\`
(\`a({ href, class: "nav" }, () => ...)\`). For \`button\`, a function after text
is the click handler — use \`button(props, () => ...)\` for child elements.

### Accessibility (WCAG 2.2 AA) & valid DOM nesting
- Use \`button\` for actions and \`a\` for navigation. \`onclick\` on a container is
  only for clicks on the controls inside it: one handler for a list, with a
  \`button\` in every item (\`W219\`). A clickable card needs its title to be a
  button or link.
- What a pointer does, a key must do too: nothing only on hover (\`W244\`) or by
  dragging (\`W247\`), act on \`onclick\` and not \`onmousedown\` (\`W245\`), and no
  one-letter shortcuts on \`document\` (\`W246\`). A \`tablist\`, \`listbox\`, \`menu\` or
  \`slider\` handles its arrow keys (\`W248\`); buttons with \`ariaPressed\`, \`select\`
  and \`input({ type: "range" })\` have theirs.
- Events: in a \`form\`, give a \`button\` that isn't for submitting \`type:
  "button"\` (\`W120\`). Prefer \`on*\` props to \`addEventListener\`: a native
  \`stopPropagation()\` silences Fia's handlers inside (\`W116\`). Remove \`document\`
  and \`window\` listeners in \`onCleanup\` (\`W121\`).
- \`fia-analyzer\` rejects what it can't prove accessible: a name that may be
  empty or missing needs a real fallback (\`user.nick ?? user.name\`, not \`?? ""\`). Fix the cause; don't
  add \`// @fia-allow\`.
- Give every input a \`label\` (\`W205\`), icon-only buttons an \`ariaLabel\`
  (\`W203\`), dialogs a name (\`W232\`), every \`iframe\` a \`title\`, and every \`img\`
  real \`alt\` text (\`""\` only if decorative). An \`svg\` is either \`ariaHidden:
  true\` or \`role: "img"\` with an \`ariaLabel\` (\`W201\`).
- Prefer native elements to roles. With roles, \`fia-analyzer\` holds you to the spec:
  \`tab\` in \`tablist\` (\`W239\`, \`W240\`), ARIA attributes only where the role has
  them (\`W238\`), \`ariaLabel\` only on elements that can be named, so not a plain
  \`div\` or \`span\` (\`W237\`), and every id you point at exists (\`W217\`) and is
  unique, also in lists (\`W214\`). Links go somewhere: no \`href: "#"\` (\`W242\`).
- A page has one \`main\`, one \`h1\` and a \`title\` (\`W231\`, \`W234\`, \`W209\`), and its content is in \`main\`, \`header\`, \`nav\`, \`aside\` or \`footer\` (\`W250\`).
- Build elements with Fia, not with \`innerHTML\` or \`document.createElement()\`:
  \`fia-analyzer\` holds markup in strings to the same rules, and the types can't
  help there. An app that calls \`mount()\` needs \`lang\`, a \`<title>\` and a \`main\`
  in its \`index.html\` or its components. \`fia build\` stops at accessibility
  problems in the page it prerenders (\`E107\`): fix them.
- Tell screen readers what a click changes. A button that shows and hides
  something has \`ariaExpanded: open\` and an on/off setting \`ariaPressed\`
  (\`W253\`). Use \`dialog()\` with \`showModal()\` (\`W256\`). When a pressed button
  goes away, focus what replaces it (\`W255\`). A wrong field has \`ariaInvalid\`,
  and \`ariaDescribedBy\` pointing at its error (\`W257\`). Put messages in a
  \`role: "status"\` (or \`"alert"\`) element that is always rendered, with the
  \`Show\` inside it (\`W258\`).
- Leave people their time and their keys. Never stop Tab without a way out
  (\`W259\`), leave the page or take away a control on a timer (\`W260\`), or move
  things nobody can pause (\`W261\`). Navigate or send a form from a button, not
  from \`onfocus\` or \`onchange\` (\`W263\`). A pinch has buttons too (\`W262\`).
  Passwords can be pasted and have \`autocomplete: "current-password"\` or
  \`"new-password"\` (\`W264\`). Escape closes what hovering shows (\`W265\`).
- Let everyone see and reach it. Text has a contrast of 4.5:1, in dark mode too
  (\`W224\`), and the edges of a field 3:1 (\`W267\`). Keep the focus outline
  (\`W222\`) and the underline of links in text (\`W268\`). What \`:hover\` shows,
  \`:focus-within\` shows too (\`W266\`). Anything to press is 24 by 24 pixels or
  more (\`W275\`). Size text in \`rem\`, not \`vw\` alone (\`W269\`), and boxes with
  \`max-width\` and \`min-height\`, not fixed sizes (\`W270\`, \`W271\`). Don't reorder
  controls with \`row-reverse\` or \`order\` (\`W273\`). With a sticky header, set
  \`scroll-padding-top\` (\`W274\`). Nothing flashes (\`W272\`).
- \`review\` lines from \`fia-analyzer\` are questions, not errors: read each one and
  improve the code when it is right. Links say where they go, not "click here"
  (\`W276\`); a button in a list names its item: \`\`ariaLabel: \`Delete \${file.name}\` \`\`
  (\`W277\`); no name is only a symbol (\`W278\`); text in another language has \`lang\`
  (\`W279\`); radio buttons are in a \`fieldset\` with a \`legend\` (\`W283\`); fields
  about the user have \`autocomplete\` (\`W285\`); the \`title\` names the page (\`W289\`).
- Keep headings non-empty and in order (\`h1\` → \`h2\` → \`h3\`; never jump from \`h1\` to \`h3\` or place \`h2\` before \`h1\`, \`W210\`; one \`h1\` per page, \`W234\`).
- Match visible text and \`ariaLabel\` / \`aria-label\`: when an element has visible
  text, its accessible name must contain that text (\`W233\`, Label in Name).
- Keep HTML5/SVG nesting valid: metadata tags (\`title\`, \`base\`, \`meta\`, \`link\`) inside \`head()\` (\`W113\`); no block tags in \`p()\` or phrasing tags, no bare \`tr()\` in \`table()\`, no nested \`form()\`/\`a()\`/\`button()\`, SVG children inside \`svg()\`, HTML inside \`svgForeignObject()\` (\`W114\`); no interactive controls inside \`a()\`/\`button()\` (\`W223\`). \`fia-analyzer\` enforces these at compile time with zero runtime overhead.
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
- Load async data with \`resource(source, (value, signal) => fetchJson(url,
  shape, { signal }))\` and render it with \`Match(res, "status", { loading,
  ready, error })\`. Don't track requests by hand with flags.
- Send requests with \`fetchJson(url, shape, options)\`, or \`fetchOk(url, options)\`
  when the answer isn't JSON, never with \`fetch()\` (\`W126\`): it gives a 500 as a
  normal answer. \`shape\` is a type predicate \`(value: unknown): value is User\`
  that really checks, or a Zod/Valibot schema. Never cast what a server sends.
  Both return a \`Result\`; \`error.kind\` is \`"status"\` (with \`error.status\`),
  \`"network"\`, \`"timeout"\`, \`"aborted"\`, \`"invalid-request"\`, \`"not-json"\` or
  \`"wrong-shape"\`.
- Expected failures use \`Result<T, E>\` (\`ok\`, \`err\`, \`tryCatch\`, \`tryAsync\`):
  handle \`!result.ok\` (never discard a \`Result\`; \`fia-analyzer\` reports \`W109\`)
  and avoid \`throw\` / \`try\`/\`catch\` in app code (\`W110\` / \`W111\`).
- Values many components need (user, theme, services) go through context:
  \`createContext<T>(name)\` (returns \`T | undefined\` without a default, \`T\` with
  one), \`provide(key, value, () => ...)\`, and \`useContext(key)\` in the
  component body, never in a handler.

### Inspecting installed declarations
When the website docs and the installed version differ, read the installed
package directly instead of guessing from docs examples:
- Check the installed version: \`node -p "require('./node_modules/@fia/core/package.json').version"\` (or check \`deno.json\` / \`package.json\`).
- Search the element factory declarations: \`node_modules/@fia/core\` (\`AnchorElementFactory\`, \`InteractiveElementFactory\`, \`TextElementFactory\`, and \`GlobalAttributes\` for \`class\`/\`className\`).

### Testing
- Test components with \`@fia/core/testing\`: \`render(() => App())\`, \`fire.click(view.get("button"))\`, assert on \`view.text()\`, call \`expectAccessible(view)\` after each state change, then \`view.dispose()\`. Wrap stateful tests in \`expectNoLeaks\`.
- In development, call \`enableDiagnostics()\` from \`@fia/core/dev\` and fix every \`[Fia W…]\` warning, including the accessibility ones (W2xx). To see why something re-ran or leaked in a running page, use \`startInspector({ global: "__fia" })\` from \`@fia/core/devtools\` and read \`__fia.snapshot()\`.

### Before finishing
- \`npx tsc --noEmit\` passes in strict mode. Fix errors at their cause.
- \`fia-analyzer\` passes, if the project has one (apps from \`bun create fia\` run
  \`scripts/fia-analyzer.ts\` in \`bun run check\`). It reports, as \`W1xx\` errors, the
  mistakes that type-check but misbehave, like \`p(count.value)\`, as \`W2xx\`
  errors what isn't proven accessible, and as \`P3xx\` errors code that works but is slow, like a signal read inside a \`.map()\`
  callback in a computed: read it once before the loop. A \`fix:\` line under
  an error is a change that is right as it stands: the \`--fix\` option
  makes them all. Never turn a rule off in \`fia-analyzer.json\`, or add to its
  baseline, to make an error go away.
- The tests pass: \`npm test\`.
\`\`\`

Keep the block short. It's a reminder of the rules an agent most often breaks, not a copy of the docs; the docs link carries the rest.

## The loop

Whatever the tool, an agent writing Fia code should work in this order.

1. **Check the installed types first.** Load \`llms-full.txt\`, or the pages for the task from \`llms.txt\`. Compare the version against your installed \`@fia/core\`; when they differ, inspect the installed declarations (\`AnchorElementFactory\`, \`InteractiveElementFactory\`, \`TextElementFactory\`, \`GlobalAttributes\`) directly.
2. **Plan the state.** Decide what changes and what's derived before writing elements: which keys are mutable, which values are computed, which unions drive \`Match\`. This is where most Fia designs go right or wrong.
3. **Skeleton first, then type-check.** Write a small component skeleton using the idioms (components run once, signals go to elements, structure that changes goes through \`Show\`, \`Each\` or \`Match\`) and run \`tsc --noEmit\` **before** adding large CSS or full content. Catching an overload mistake in 20 lines is far cheaper than in 300.
4. **Type-check as you build.** Run \`tsc --noEmit\` and read the errors as design feedback, not obstacles (see below).
5. **Run it.** Mount the UI in a test or a page and exercise it (see [Testing](#testing)).

### Reading type errors

Fia's types encode its rules, so its errors usually point at the fix. An agent should never silence one with a cast.

| Error | What it means | Fix |
|---|---|---|
| \`Cannot assign to 'x' because it is a read-only property\` | The state wasn't declared mutable | \`Mut(...)\`, or list the key: \`$(obj, "x")\` |
| \`Property '[WRITABLE]' is missing in type 'Signal<…>'\` | A read-only signal was passed to code that writes it | Make it with \`$(Mut(value))\` where it's declared; for a derived value, take a \`Signal<T>\` instead |
| A \`Match\` case is missing (\`property 'error' is missing\`) | The union gained a member, or a case was forgotten | Handle the case, or add \`_\` for open types |
| A prop name or value is rejected | A typo, or a prop that element doesn't have | Use the element's real prop; check the [API reference](../../../docs/api.md) |
| An ARIA prop or role is rejected | Invalid \`aria-*\` value, or a role missing a required name | Fix the markup |

At runtime, a write to a read-only store throws an error that starts with \`[Fia]\` and says how to opt in. Writing a signal made with \`$(value)\` throws \`[Fia E001] Cannot write a read-only signal.\`; create it with \`$(Mut(value))\` instead.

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

const plus = query("button", container);
const shown = query("span", container);
if (plus.ok && shown.ok) {
  plus.value.click();
  console.assert(shown.value.textContent === "1");
}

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
`;var ks=`# Errors and warnings

Every error Fia throws and every warning it logs starts with a code: \`[Fia E001]\` for errors, \`[Fia W001]\` for warnings. The message says what went wrong and how to fix it, and ends with a link to the code's entry below.

\`\`\`text
[Fia E001] Cannot write a read-only signal. Create it with $(Mut(value)) to make it writable, or derive the value with $(() => ...) instead of writing it. See https://o-sofos.github.io/fia/#/errors#e001
\`\`\`

Most of these are compile errors first: the types reject the same code the runtime does. You see the runtime error when a value crossed the type checker, through a cast or data from outside (JSON, \`localStorage\`).

## What catches each code {#caught-by}

| Code | Caught by | Notes |
|---|---|---|
| [E001](#e001) | Compiler |  |
| [E002](#e002) | Compiler |  |
| [E003](#e003) | Compiler |  |
| [E004](#e004) | Compiler | Values from outside the program (JSON, a cast) are checked at run time. |
| [E101](#e101) | Run time | Returned as a \`Result\` error for a CSS selector. Pass an element and the types reject a lookup that may be null. |
| [E102](#e102) | Compiler | For an element target. A selector matching a non-HTML node returns a \`Result\` error at run time. |
| [E103](#e103) | Run time | Returned as a \`Result\` error for a CSS selector. Pass an element and the types reject a lookup that may be null. |
| [E104](#e104) | Run time | Returned as a \`Result\` error when \`{ window }\` is omitted. Pass \`{ window }\` and the call is infallible. |
| [E105](#e105) | Run time | Returned as a \`Result\` error because whether the entry file exists depends on the project's files. |
| [E106](#e106) | Run time | Returned as a \`Result\` error because what the entry does outside the browser shows only when it runs. |
| [E107](#e107) | Run time | Returned as a \`Result\` error for what \`fia-analyzer\` left out or was told to allow, and for values known only when the page renders. |
| [W001](#w001) | Run time | Keys come from the list's data. |
| [W002](#w002) | Run time | Whether the system has a file watcher left shows only when the dev server starts. |
| [W101](#w101) | \`fia-analyzer\` | At the top level of a module, in a timer, promise, event or computed callback, and after an \`await\`, also through the functions called there. One whose dispose function is kept, or that code the source doesn't show creates, is reported by fia/dev. |
| [W102](#w102) | \`fia-analyzer\` | In its own body, and in the functions it calls that the project shows. A write to a store known only by its type is reported by fia/dev. |
| [W103](#w103) | \`fia-analyzer\` | At the top level of a module, except \`html()\`, \`head()\` and \`body()\`, which belong there, in a timer, promise, event or \`onMount\` callback, and after an \`await\`, also through the functions called there. An element an effect creates when it runs again, or that code the source doesn't show creates, is reported by fia/dev. |
| [W104](#w104) | \`fia-analyzer\` | Followed from the read to where the page shows it or depends on it: through variables, conditions, loops and the project's functions. A writable signal read in code the source doesn't show is reported by fia/dev. |
| [W105](#w105) | Compiler | Code that bypasses the types still gets the old behaviour, with this warning. |
| [W106](#w106) | \`fia-analyzer\` | For a signal or a store key written after it is read, in the effect or in what it calls. A store the source doesn't show being made, such as one in a prop, is reported by fia/dev. |
| [W107](#w107) | Run time | Whether a function reads signals shows only when it runs. |
| [W108](#w108) | Run time | The server's HTML and the client's state meet only in the browser. |
| [W109](#w109) | \`fia-analyzer\` | Any expression statement whose \`Result\` or \`Promise<Result>\` is discarded without handling (including \`void\`). |
| [W110](#w110) | \`fia-analyzer\` | On by default (\`strictErrors: false\` opts out). Disallows \`throw\` statements in favor of returning \`err(...)\`, unless the types prove the \`throw\` unreachable. |
| [W111](#w111) | \`fia-analyzer\` | On by default (\`strictErrors: false\` opts out). Disallows \`try\`/\`catch\` statements in favor of \`tryCatch\` or \`tryAsync\`. \`try\`/\`finally\` is fine. |
| [W112](#w112) | \`fia-analyzer\` | On a page \`body()\` or \`mount()\` shows, when nothing around the button could handle the click. Other buttons are reported by fia/dev. |
| [W113](#w113) | \`fia-analyzer\` | \`<head>\`-only elements (\`title\`, \`base\`, \`meta\`, \`link\`) called outside \`head()\`, and misplaced \`head()\`/\`body()\`/\`html()\` nesting. |
| [W114](#w114) | \`fia-analyzer\` | Invalid HTML5/SVG parent–child, ancestor–descendant, namespace, or ordering nesting (including through helper functions). |
| [W115](#w115) | \`fia-analyzer\` | When the source shows everything the event could start on. An event that never reaches the element, such as \`load\` on a \`div\`, is a compiler error. |
| [W116](#w116) | \`fia-analyzer\` | When a listener added with \`addEventListener\` always stops the event. |
| [W117](#w117) | \`fia-analyzer\` | When only what a \`Portal\` renders could start the event the handler waits for. |
| [W118](#w118) | \`fia-analyzer\` | For a fixed selector, in a handler used by one element, when the source shows everything the event could start on. |
| [W119](#w119) | \`fia-analyzer\` | Anywhere in your code. |
| [W120](#w120) | \`fia-analyzer\` | When the click handler doesn't call \`preventDefault()\`, and the form has another submit button or nothing that handles the submit. |
| [W121](#w121) | \`fia-analyzer\` | In a function that renders elements, when it never removes the listener. |
| [W122](#w122) | \`fia-analyzer\` | A comment that allows a rule must give a reason, and must have something to allow. |
| [W123](#w123) | \`fia-analyzer\` | When the source shows that the element can't have the class where it is asked for one, or always has it. For classes a signal decides, \`classList.contains()\` with one it never gives is a compiler error. |
| [W124](#w124) | \`fia-analyzer\` | When the source shows everything the project renders. A tag that doesn't exist (\`"buton"\`) and a broken selector are compiler errors. |
| [W125](#w125) | \`fia-analyzer\` | On by default (\`strictErrors: false\` opts out). Disallows the DOM's own lookups in favor of \`query()\`, \`queryAll()\` and \`closest()\`. |
| [W126](#w126) | \`fia-analyzer\` | On by default (\`strictErrors: false\` opts out). Disallows \`fetch()\` in favor of \`fetchJson()\` and \`fetchOk()\`, except to hand on a \`Request\` made elsewhere. |
| [W127](#w127) | \`fia-analyzer\` | When the source shows everything the project renders, and the order of the code is one the browser promises. What a signal shows or hides isn't followed. |
| [W128](#w128) | \`fia-analyzer\` | In the element's own children callback, also through the functions called there. Code that runs later, such as a microtask, a timer or \`onMount\`, is fine. |
| [W129](#w129) | \`fia-analyzer\` | When the source shows all that is done with the element, and nothing puts it back, copies it or hands it on. |
| [W201](#w201) | \`fia-analyzer\` | \`img\` without \`alt\` is a compiler error. |
| [W202](#w202) | \`fia-analyzer\` | For alt text written in the source. The audit reports the rest. |
| [W203](#w203) | \`fia-analyzer\` | \`button()\` with no arguments is a compiler error. |
| [W204](#w204) | \`fia-analyzer\` | \`a()\` and \`a(href)\` are compiler errors. |
| [W205](#w205) | \`fia-analyzer\` | Follows ids and labels through components and lists. |
| [W206](#w206) | \`fia-analyzer\` | \`iframe\` without \`title\` is a compiler error. |
| [W207](#w207) | Compiler | \`html()\` requires \`lang\`, and a language written there is checked. \`fia-analyzer\` reports an \`index.html\` without one. |
| [W208](#w208) | Compiler | For a \`lang\` written in the source. \`fia-analyzer\` reports one in an \`index.html\`, and the audit the rest. |
| [W209](#w209) | \`fia-analyzer\` | When the source has a \`head()\`, or an \`index.html\`. |
| [W210](#w210) | \`fia-analyzer\` | In the headings one component renders, with the components it calls. The audit reports the whole page. |
| [W211](#w211) | \`fia-analyzer\` | \`h1()\` to \`h6()\` with no arguments are compiler errors. |
| [W212](#w212) | Audit | \`fia-analyzer\` reports the same mistakes as W114. |
| [W213](#w213) | \`fia-analyzer\` | Including rows that components and lists render. |
| [W214](#w214) | \`fia-analyzer\` | Including an id a list repeats. |
| [W215](#w215) | Compiler | Values from outside the program are checked by the audit. \`fia-analyzer\` compares a value with its range, and checks markup and \`setAttribute()\`. |
| [W216](#w216) | Compiler | When the role is written in the element's props. \`fia-analyzer\` checks markup and \`setAttribute()\`. |
| [W217](#w217) | \`fia-analyzer\` | Follows ids through components, lists and portals. |
| [W218](#w218) | \`fia-analyzer\` | Including a region that is hidden only at times. |
| [W219](#w219) | \`fia-analyzer\` | Runs each handler for every element its event can start on. The audit reports elements built by hand. |
| [W220](#w220) | Compiler | \`tabIndex\` is \`0\` or \`-1\`. \`fia-analyzer\` checks markup and \`setAttribute()\`. |
| [W221](#w221) | \`fia-analyzer\` | Through components and \`aria-activedescendant\`. |
| [W222](#w222) | \`fia-analyzer\` | For CSS in \`style\`, \`style()\` and the CSS files your app imports. |
| [W223](#w223) | \`fia-analyzer\` | Including through components. |
| [W224](#w224) | \`fia-analyzer\` | For colours in \`style\`, \`style()\` and the CSS files your app imports, in light and dark mode. |
| [W225](#w225) | \`fia-analyzer\` |  |
| [W226](#w226) | Compiler | \`autoplay\` requires \`muted\`. \`fia-analyzer\` checks markup and elements made by hand. |
| [W227](#w227) | \`fia-analyzer\` | The audit reports a page with its own HTML file. |
| [W228](#w228) | \`fia-analyzer\` |  |
| [W229](#w229) | \`fia-analyzer\` | Fia has no \`marquee()\` or \`blink()\`: it is about markup and elements made by hand. |
| [W230](#w230) | Compiler | For a value written in the source. The audit reports the rest. |
| [W231](#w231) | \`fia-analyzer\` | When the source has a \`body()\`, or an \`index.html\` it mounts the app into. |
| [W232](#w232) | \`fia-analyzer\` | The types require a name on roles such as \`dialog\` and \`listbox\`. |
| [W233](#w233) | \`fia-analyzer\` | When the source shows the name and the visible text. |
| [W234](#w234) | \`fia-analyzer\` | When the source has a \`body()\`, or an \`index.html\` it mounts the app into. |
| [W235](#w235) | \`fia-analyzer\` | When both headings are always on the page together. The audit reports the rest. |
| [W236](#w236) | \`fia-analyzer\` | The types reject it first, where they know the element's props. |
| [W237](#w237) | \`fia-analyzer\` | The types reject it first, where they know the element's props. |
| [W238](#w238) | \`fia-analyzer\` | The types reject it first, where they know the element's props. |
| [W239](#w239) | \`fia-analyzer\` | Follows roles through components. |
| [W240](#w240) | \`fia-analyzer\` | Follows roles through components. |
| [W241](#w241) | \`fia-analyzer\` |  |
| [W242](#w242) | \`fia-analyzer\` |  |
| [W243](#w243) | \`fia-analyzer\` | In what one component renders, with the components it calls. The audit reports the whole page. |
| [W244](#w244) | \`fia-analyzer\` | In a handler that does more than change looks, when no key, click or focus does the same. |
| [W245](#w245) | \`fia-analyzer\` | When the release doesn't undo it. |
| [W246](#w246) | \`fia-analyzer\` | For listeners on \`document\` and \`window\` that compare \`e.key\` or \`e.code\`. A true-or-false signal around it counts as a way to turn it off. |
| [W247](#w247) | \`fia-analyzer\` | For \`ondrop\`, and for elements that follow the pointer. Drawing on a \`canvas\` is left out. |
| [W248](#w248) | \`fia-analyzer\` | For custom widgets. Native controls have their keys. |
| [W249](#w249) | \`fia-analyzer\` | For the exact words Fia's quick fixes write. |
| [W250](#w250) | \`fia-analyzer\` | When the source has a \`body()\` with a \`main()\` in it, for content that is certainly outside. The audit reports the rest. |
| [W251](#w251) | \`fia-analyzer\` | In a link, a button or a figure. |
| [W252](#w252) | \`fia-analyzer\` | For a height and an \`overflow\` in \`style\`, \`style()\` or a CSS file. The audit measures the page. |
| [W253](#w253) | \`fia-analyzer\` | For a click that turns one signal or store property on and off. A name that changes with it counts as saying so. |
| [W254](#w254) | \`fia-analyzer\` | The audit reports \`required\`, \`disabled\` and \`readOnly\` with an ARIA twin that says no. |
| [W255](#w255) | \`fia-analyzer\` | For a control in a \`Show\` or \`Match\`, or with \`hidden\`, when nothing in its component moves focus. |
| [W256](#w256) | \`fia-analyzer\` | For a modal \`role: "dialog"\`, and a \`dialog\` opened with \`open\`, when nothing in the component moves focus or handles Escape. |
| [W257](#w257) | \`fia-analyzer\` | When the field and its error follow the same signal, or the field points at an \`alert\`. |
| [W258](#w258) | \`fia-analyzer\` | For messages that are only text, after a submit, a timer or something awaited. |
| [W259](#w259) | \`fia-analyzer\` | For a handler that stops Tab every time, when it doesn't look at Shift and nothing handles Escape. |
| [W260](#w260) | \`fia-analyzer\` | For a delay written in the source, when nothing can stop the timer. A message that is only text isn't reported. |
| [W261](#w261) | \`fia-analyzer\` | For an interval of 30 seconds or less that makes the next value from the last one, a \`video\` with \`autoplay\` and \`loop\`, and a CSS animation of something with text that never ends. A clock and a countdown aren't reported. |
| [W262](#w262) | \`fia-analyzer\` | When one finger does nothing in the handler, and no button or key makes the same change. |
| [W263](#w263) | \`fia-analyzer\` | For \`location\`, \`history\`, \`window.open()\`, and forms no handler keeps on the page. A field with \`ariaDescribedBy\` isn't reported: it may say so. |
| [W264](#w264) | \`fia-analyzer\` | The audit reports \`autocomplete: "off"\` on a password. |
| [W265](#w265) | \`fia-analyzer\` | For a tooltip, menu, dialog or list, or something with \`position: "absolute"\` or \`"fixed"\` in its own \`style\`. |
| [W266](#w266) | \`fia-analyzer\` | For \`display\`, \`visibility\` and \`opacity\`, when no rule for focus, and no class or state, shows it too. |
| [W267](#w267) | \`fia-analyzer\` | For a border on all sides, from \`style\`, \`style()\` or a CSS file. A shadow, an outline or a border on one side isn't judged. |
| [W268](#w268) | \`fia-analyzer\` | For a link in a paragraph, list item, table cell or the like, when nothing else about it differs. The audit reports the rest. |
| [W269](#w269) | \`fia-analyzer\` | For a \`font-size\` with no unit but the window's (\`vw\`, \`vh\`, \`vmin\`…). |
| [W270](#w270) | \`fia-analyzer\` | For a \`width\` or \`min-width\` in fixed units, outside boxes that scroll, rows that shrink it, tables and media. |
| [W271](#w271) | \`fia-analyzer\` | For text written in the source, by an estimate of the room it takes. One line with \`white-space: nowrap\` isn't reported. |
| [W272](#w272) | \`fia-analyzer\` | For keyframes that change \`opacity\`, \`visibility\`, \`color\` or \`background-color\`. |
| [W273](#w273) | \`fia-analyzer\` | For \`flex-direction: *-reverse\` and \`order\`, when two or more children have controls. |
| [W274](#w274) | \`fia-analyzer\` | For a \`header\`, a \`footer\`, or a bar as wide as the page, when nothing in the project sets \`scroll-padding\` or \`scroll-margin\`. |
| [W275](#w275) | \`fia-analyzer\` | For a \`width\` or \`height\` in fixed units, without the margin or gap that makes up for it. The audit measures the page. |
| [W276](#w276) | \`fia-analyzer\`, to review | A list of common phrases, in English and a few other languages. |
| [W277](#w277) | \`fia-analyzer\`, to review | For buttons, links and fields in a list, and links and frames with one name and different addresses written in the source. |
| [W278](#w278) | \`fia-analyzer\`, to review | For names of symbols or emoji only, words such as "button", and the icon names of Material Icons. |
| [W279](#w279) | \`fia-analyzer\`, to review | For words in another script than the page's language uses, such as Greek on an English page. Two languages in one script aren't told apart. |
| [W280](#w280) | \`fia-analyzer\`, to review | For alt text written in the source. |
| [W281](#w281) | \`fia-analyzer\`, to review | For what the component shows. A transcript on another page isn't known. |
| [W282](#w282) | \`fia-analyzer\`, to review | For large bold text, lines that start with a bullet or a number, and \`br()\` twice in a row. |
| [W283](#w283) | \`fia-analyzer\`, to review | For radio buttons with one \`name\`, and a \`fieldset()\` with nothing that names it. |
| [W284](#w284) | \`fia-analyzer\`, to review | For labels and \`ariaLabel\`s written in the source. |
| [W285](#w285) | \`fia-analyzer\`, to review | For the types \`email\` and \`tel\`, and common names of fields. |
| [W286](#w286) | \`fia-analyzer\`, to review | English only. |
| [W287](#w287) | \`fia-analyzer\`, to review | For elements that only hold text, with no handler, role or scrolling. |
| [W288](#w288) | \`fia-analyzer\`, to review | For a timer under five seconds that nothing stops. |
| [W289](#w289) | \`fia-analyzer\`, to review | A list of common titles. |
| [P301](#p301) | \`fia-analyzer\` | Anywhere in your code. A key deleted through a variable, or covered only by an index signature, isn't reported: those objects are dictionaries already. |
| [P302](#p302) | \`fia-analyzer\` | In an effect's or computed's own body, for reads that run on every iteration. A read in a branch, or in a function the loop calls, isn't reported, and neither is any read when something the loop runs could write a signal. |

**Compiler** means \`tsc\` rejects the code. **\`fia-analyzer\`** means it type-checks, but [Fia's check](guide/type-safety.md#fia-check) fails the build on it: apps made with \`bun create fia\` run it in \`bun run check\`, and the [Fia extension for VS Code](guide/type-safety.md#fia-check-editor) underlines it as you type. Those marked **to review** are [questions](#review): it shows them, and never fails on them. **Run time** means only the running app can see it; \`enableDiagnostics()\` from \`fia/dev\` warns about it while you develop (see [Dev diagnostics](#dev-diagnostics)). **Audit** means the [accessibility audit](guide/accessibility.md) finds it in the rendered page, while you develop and in tests.

Fia's tests hold this table to the truth: each Compiler row has a test whose failing line the type checker must reject and the runtime must reject with the same code, each \`fia-analyzer\` row has a test that runs the TypeScript compiler on code with that mistake, and each Audit row has a test on a page with that mistake.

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

Passing a read-only signal to code that writes it is a compile error too: \`Property '[WRITABLE]' is missing in type 'Signal<number>' but required in type 'WritableSignal<number>'\`. \`[WRITABLE]\` exists only in the types, so don't add it: make the signal with \`Mut()\` where it's declared. If both types in the message are \`WritableSignal\`, the app has two copies of Fia: see [Packages made for Fia](installation.md#packages-made-for-fia).

\`\`\`ts
function Volume(props: { level: WritableSignal<number> }) {
  return input({ type: "range", ariaLabel: "Volume", value: props.level, oninput: (e) => (props.level.value = e.currentTarget.valueAsNumber) });
}

// @ts-expect-error
Volume({ level: $(3) }); // ❌ $(3) is read-only
Volume({ level: $(Mut(3)) }); // ✅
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

### E101

**\`mount()\` or \`hydrate()\` found no element for the selector.** Returned inside an \`Err<FiaError<"E101">>\` when you pass a CSS selector string that matches nothing, usually because the script runs before the element exists. Load the script at the end of \`<body>\`, with \`type="module"\` (deferred), mount on \`DOMContentLoaded\`, or narrow an \`HTMLElement\` lookup first and pass the element directly.

### E102

**\`mount()\` or \`hydrate()\` needs an HTMLElement.** The target is an SVG element, a text node or another non-HTML node. Returned inside an \`Err<FiaError<"E102">>\` for a CSS selector; rejected at compile time when passing an element directly. Mount into an HTML element such as a \`div\`.

### E103

**\`Portal\` found no element for the selector.** Returned inside an \`Err<FiaError<"E103">>\` when you pass a CSS selector string that matches nothing. Pass the element itself (\`Portal(document.body, …)\`) for an infallible call, or render the portal after its target exists.

### E104

**\`renderToString()\` has no DOM to build elements in.** Returned inside an \`Err<FiaError<"E104">>\` when \`{ window }\` is omitted and no global \`document\` exists (as in Bun, Node, or Deno). Pass a window from a DOM implementation, created once when the server starts, for an infallible \`string\` return:

\`\`\`ts
import { Window } from "happy-dom";
import { p } from "fia";
import { renderToString } from "fia/server";

const window = new Window();
const html = renderToString(() => p("Hello"), { window });
\`\`\`

### E105

**\`fia dev\` or \`fia build\` found no entry.** Returned inside an \`Err<FiaError<"E105">>\` from \`dev()\` and \`build()\` (and printed by \`run()\`). Without a name, they look for \`src/main.ts\`, then \`main.ts\`, in the folder they run in. Create one of them, or name the entry:

\`\`\`bash
bun scripts/fia.ts dev app/page.ts
\`\`\`

### E106

**\`main.ts\` threw while \`fia build\` prerendered it.** Returned inside an \`Err<FiaError<"E106">>\` from \`build()\` (with \`cause\` holding the thrown value). The build runs \`main.ts\` once outside the browser, in happy-dom, to put the page's HTML in \`index.html\` before any script loads. Code that needs a real browser fails there: layout (\`offsetHeight\`, \`getBoundingClientRect\`), or a browser API happy-dom lacks. Move it into \`onMount\`, which the prerender doesn't run:

\`\`\`ts
div((el, onMount) => {
  onMount(() => {
    console.log(el.getBoundingClientRect().width); // ✅ runs in the browser only
  });
});
\`\`\`

Or build without prerendering: \`bun run build --no-prerender\`. The page then starts empty and fills in when the script runs.

### E107

**The page \`fia build\` prerendered has accessibility problems.** Returned inside an \`Err<FiaError<"E107">>\` from \`build()\`, before anything is written to \`dist/\`. The message lists each one with its \`W2xx\` code, the element and the fix:

\`\`\`text
[Fia E107] the page /app/src/main.ts renders has an accessibility problem. Fix it, or build with --no-audit.
  [Fia W201] <img src="/logo.png"> has no alt text. ...
\`\`\`

The build runs the [audit](guide/accessibility.md#running-the-audit-yourself) on the page as it is before any script runs, so it sees what [\`fia-analyzer\`](guide/type-safety.md#names) can't: text loaded while building, markup from a package, and rules you allowed in the source. Fix each problem as its entry below says. To leave a rule out, pass \`audit: { disable: ["W231"] }\` to \`build()\`; \`--no-audit\` or \`audit: false\` skips the check.

## Warnings

### W001

**\`Each\` got the same key twice.** Keys must be unique within one list. The duplicate is rendered without a key, so it's recreated on every update. Return a unique id from the key function, or remove the duplicates:

\`\`\`ts
type Row = { id: number; label: string };
const rows = $({ list: [] as Row[] }, "list");

Each(() => rows.list, (row) => li(row.label), (row) => row.id);
\`\`\`

### W002

**\`fia dev\` started without hot reload**, because the system had no file watcher left to give it: Bun reported \`EMFILE\` (no inotify instance left) or \`ENOSPC\` (no watch left). Editors, language servers and other dev servers each hold some, and Linux allows 128 instances per user by default. The app is still served: reload the page to see a change. To get hot reload back, close programs that watch files, or raise the limit (\`EMFILE\` names the first setting, \`ENOSPC\` the second):

\`\`\`bash
sudo sysctl fs.inotify.max_user_instances=1024      # EMFILE
sudo sysctl fs.inotify.max_user_watches=524288      # ENOSPC
# keep it after a reboot
echo 'fs.inotify.max_user_instances=1024' | sudo tee /etc/sysctl.d/99-inotify.conf
\`\`\`

## Dev diagnostics

Some mistakes type-check and throw nothing, but misbehave: a binding that never updates, an effect that is never disposed. [\`fia-analyzer\`](guide/type-safety.md#fia-check) fails the build on most of them (the table [above](#caught-by) says which), and \`enableDiagnostics()\` from \`fia/dev\` warns about all of them while you develop. Load it only in development builds, so production bundles leave it out:

\`\`\`ts
import { mount, div } from "fia";
import { enableDiagnostics } from "fia/dev";

const isDev = location.hostname === "localhost"; // or your bundler's dev flag
if (isDev) enableDiagnostics();

const mounted = mount(() => div("App"), "#app");
if (!mounted.ok) console.error(mounted.error.message);
\`\`\`

Each code is reported once per call site, with the stack where it happened. Pass \`onWarning\` to collect the \`Diagnostic\` objects yourself (for example, to fail a test on any warning), and \`untrackedReads: false\` in the \`DiagnosticsOptions\` to turn W104 off. W106 and W107 catch two mistakes a linter would otherwise look for: an effect that writes what it reads, and control flow over static values. The function returns one that turns diagnostics off again. Without \`fia/dev\`, the library holds one unset hook and none of the warning text.

\`\`\`ts
import { enableDiagnostics, type Diagnostic } from "fia/dev";

const warnings: Diagnostic[] = [];
const stop = enableDiagnostics({ onWarning: (d) => warnings.push(d) });
// ... render and exercise the app ...
stop();
if (warnings.length > 0) console.error(warnings.map((d) => d.message).join("\\n"));
\`\`\`

### W101

**An effect was created outside any owner.** Nothing disposes it, so it keeps running and holds its signals for as long as the page lives. Effects created while a component renders (under \`mount()\` or \`render()\`) belong to it. For a deliberately long-lived effect, create it in a \`root()\` and keep the dispose function:

\`\`\`ts
const theme = $(Mut("light"));

const stopSync = root((dispose) => {
  $e(() => localStorage.setItem("theme", theme.value));
  return dispose;
});
\`\`\`

A component owns the effects it creates **while it renders**. Code that runs later has no owner, even when it is written in the component: an event handler, a timer or promise callback, and whatever follows an \`await\`. Each time it runs it adds one more effect that nothing stops. Create the effect while rendering, and let the later code write a signal it reads:

\`\`\`ts
function Tracker() {
  const on = $(Mut(false));
  const x = $(Mut(0));

  button("Log", () => {
    $e(() => console.log(x.value)); // ❌ W101: one more effect for each click
  });

  $e(() => { if (on.value) console.log(x.value); }); // ✅ the component owns it
  button("Track", () => { on.value = !on.value; });
}
\`\`\`

A computed owns nothing either, nor does the function you give to \`Show\`, \`Match\` or \`selector\` for its value.

\`fia-analyzer\` follows the functions you call, and reports the call that has no owner. The same function is fine in a component:

\`\`\`ts
const theme = $(Mut("light"));
const followTheme = () => {
  $e(() => { document.documentElement.dataset["theme"] = theme.value; });
};

function App() {
  followTheme(); // ✅ App owns the effect
  setTimeout(followTheme, 1000); // ❌ W101: nothing owns it by then
  return p("Hello");
}
\`\`\`

At the top level of a module, \`root(() => followTheme())\` keeps it for as long as the page is open. In a handler, keeping the dispose function (\`stop = $e(...)\`) is enough for \`fia-analyzer\`, since only what runs can say whether you call it; \`fia/dev\` still warns.

The first stack frame may be inside Fia, when the effect belongs to a binding (an element created outside a component). Look further down for your code.

### W102

**A signal or store was written while a computed ran.** Computeds should be pure: a write from one makes the result depend on when the computed happens to be read. The functions you give to \`Show\`, \`Each\`, \`Match\` and \`selector\` for their value run the same way. Derive the value instead, or write it from an effect or an event handler:

\`\`\`ts
const todos = $({ list: [] as string[] }, "list");

// ❌ $(() => { total.value = todos.list.length; return todos.list; })
const total = $(() => todos.list.length); // ✅ derive it
\`\`\`

\`fia-analyzer\` follows the functions a computed calls, and reports the call. A handler may still call the same function:

\`\`\`ts
const saved = $(Mut(0));
const save = () => { saved.value++; };

const label = $(() => { save(); return "Saved"; }); // ❌ W102: save() writes saved
button("Save", save); // ✅ a click may write
\`\`\`

**\`sort()\`, \`reverse()\` and \`splice()\` change the list they are called on**, so on a list in a store they are writes too. \`toSorted()\`, \`toReversed()\` and \`toSpliced()\` give a new list. \`fia/dev\` doesn't see this one, because it isn't told about writes by array methods:

\`\`\`ts
const scores = $({ list: [3, 1, 2] }, "list");

const wrong = $(() => scores.list.sort()); // ❌ W102: reorders the list itself
const ranked = $(() => scores.list.toSorted()); // ✅ a sorted copy
\`\`\`

A computed may change what it made itself: a new array, or a signal it creates and returns. \`fia/dev\` still warns about writing such a signal, so give it its value when you create it.

### W103

**An element was created with no parent context**, so Fia appended it to \`document.body\`. Create elements inside a parent element's children callback: at the top level of \`main.ts\`, that's [\`body()\`](guide/elements.md#the-page-html-head-and-body), which renders into the page's own \`<body>\`:

\`\`\`ts
body(() => {
  main(() => {
    h1("My app"); // ✅ inside the page
  });
});
\`\`\`

Or inside the component you pass to \`mount()\`, which uses the mount target as the parent:

\`\`\`ts
const mounted = mount(() => div(() => {
  p("inside the app"); // ✅ appended to the div
}), "#app");
if (!mounted.ok) console.error(mounted.error.message);
\`\`\`

**Code that runs later creates elements too late.** An element's parent is the one being rendered when you call it. By the time an event handler, an \`onMount\` callback, the callback of a timer (\`setTimeout\`, \`setInterval\`, \`requestAnimationFrame\`, \`queueMicrotask\`) or of a promise (\`.then()\`, \`.catch()\`, \`.finally()\`), or the code after an \`await\` runs, that has ended. What it creates lands at the end of the page, wherever the code is written:

\`\`\`ts
main(() => {
  h1("Dashboard");
  setTimeout(() => {
    h2("Late"); // ❌ W103: appended to document.body, after main
  }, 100);
  button("Details", () => {
    p("More"); // ❌ W103: one more for each click, after main
  });
});
\`\`\`

Write a signal there instead, and render from it where the element belongs:

\`\`\`ts
const ready = $(Mut(false));
const open = $(Mut(false));
setTimeout(() => { ready.value = true; }, 100);

main(() => {
  h1("Dashboard");
  Show(ready, () => h2("Late")); // ✅ inside main
  button("Details", { ariaExpanded: open, onclick: () => { open.value = !open.value; } });
  Show(open, () => p("More")); // ✅ and gone when it closes
});
\`\`\`

For data you load, [\`resource\`](guide/reactivity.md#async-data) keeps that signal for you. \`fia-analyzer\` follows the functions you call, also when a component calls itself again from its own timer, and reports the call to change. It leaves out an element your code places itself (\`list.append(li("New"))\`), returns to a caller, or renders with \`mount()\` or \`Portal()\`. An effect that creates elements puts them in place the first time only; when it runs again they have no parent, which \`fia/dev\` reports as it happens.

### W104

**A signal, a computed or a store property was read once while rendering**, so the DOM shows its first value and never updates. Pass the signal itself, read it in a function Fia re-runs, or wrap a deliberate one-time read in \`untrack()\`:

\`\`\`ts
const count = $(Mut(0));

// ❌ p(\`Count: \${count.value}\`): the text never changes
p(count); // ✅ bound to the signal
p($(() => \`Count: \${count.value}\`)); // ✅ a computed re-runs
Show(() => count.value > 0, () => p("positive")); // ✅ read inside a function
const initial = untrack(() => count.value); // ✅ a one-time read on purpose
\`\`\`

\`fia-analyzer\` follows the value from the read to the page, so it finds the read wherever it is: before the element, in a helper function, in another component, or in what decides whether an element is there:

\`\`\`ts
const store = $({ name: "Ada", todos: ["Write", "Test"] }, "name", "todos");
const open = $(Mut(false));

const { name } = store;                        // ❌ W104: name is what it was here
p(\`Hello \${name}\`);
if (open.value) p("Details");                  // ❌ W104: decided once; use Show(open, ...)
store.todos.forEach((todo) => p(todo));        // ❌ W104: rendered once; use Each

p($(() => \`Hello \${store.name}\`));             // ✅
Show(open, () => p("Details"));                // ✅
Each(() => store.todos, (todo) => p(todo));    // ✅
\`\`\`

What never changes can be read anywhere, and isn't reported: a read-only signal (\`$(value)\` without \`Mut\`), a store key that isn't writable, and \`$raw\`. Neither are the signals \`Show\` and \`Match\` pass to their branches, nor what an event handler reads. At run time, \`fia/dev\` warns about writable signals only, not computeds or stores.

### W105

**A children callback was passed after text to \`button\`, \`summary\`, \`option\` or \`optgroup\`.** After text, a function is the click handler. The \`(el, onMount)\` form was told apart only by its parameter count, so the types no longer accept it: it's a compile error. Code that bypasses the types still gets the old behaviour, with this warning, until it's removed before 1.0. Pass the text in props instead:

\`\`\`ts
// ❌ button("Save", (el: HTMLButtonElement, onMount: OnMountCallback) => { … })
button({ textContent: "Save", class: "primary" }, () => {
  span(" ⌘S");
});
\`\`\`

### W106

**An effect wrote a signal or store key it read in the same run.** The write notifies the effect itself, so it runs again, and again until the value settles. It's usually a value that should be derived, not stored:

\`\`\`ts
const price = $(Mut(10));
const qty = $(Mut(2));

// ❌ $e(() => { total.value = price.value * qty.value; total.value += tax.value; })
const total = $(() => price.value * qty.value); // ✅ derived, no effect
\`\`\`

The read and the write can each be in a function the effect calls, or in a callback that runs at once, such as \`batch()\`'s or \`forEach()\`'s:

\`\`\`ts
const cart = $({ items: ["tea"], note: "" }, "items", "note");
const log = (item: string) => { cart.items.push(item); };

$e(() => { console.log(cart.items.length); log("milk"); }); // ❌ W106: log() changes the list that was just read
$e(() => { cart.note = cart.note.trim(); }); // ❌ W106: writes the key it reads
\`\`\`

Changing a list with \`push()\`, \`sort()\` and the like counts when the effect has read its length or gone through its items. A write in \`untrack()\` counts too: \`untrack()\` is about what is read.

Only a write that comes after the read counts. An effect that writes a signal and then reads it, or reads it in one branch and writes it in another, doesn't run itself again. Two effects that write what the other reads aren't reported either: that can settle, as two inputs kept in step do.

If the effect really must update what it reads (a counter of its own runs, say), read a signal with \`peek()\`, and a store key with \`untrack(() => store.key)\`, so it isn't a dependency.

### W107

**\`Show\`, \`Each\` or \`Match\` got a condition or list that reads no signals**, so it can never change. These blocks exist to update the DOM when state changes. For structure fixed when the component renders, use plain \`if\` and \`for\`:

\`\`\`ts
const config = { compact: true };

// ❌ Show(() => config.compact, () => p("Compact view"))
if (config.compact) p("Compact view"); // ✅ static structure
\`\`\`

If it should update, make the value reactive (\`$(Mut(…))\` or a store field) and read it inside the function.

### W108

**Hydration found server HTML that doesn't match what the client renders.** [\`hydrate\`](guide/server-rendering.md#on-the-client), and \`body()\` over a page \`fia build\` prerendered, adopt the server's nodes one by one. Where the client renders a different tag, different text or another branch, the rest of that element or block is rendered fresh. The page still ends up right, but those nodes are built twice, and what the user saw changes as the script loads. The diagnostic's \`subject\` is the node where the two part.

### W109

**A \`Result\` (or \`Promise<Result>\`) was discarded without handling it.** Because a \`Result\` represents an operation that can fail, ignoring its return value (even with \`void\`) silently drops the error. Assign it and check \`result.ok\`, or return it to the caller:

\`\`\`ts
declare function App(): HTMLElement; // @hide
mount(App, "#app"); // ❌ W109: Result is discarded
void mount(App, "#app"); // ❌ W109: void still discards the Result

const mounted = mount(App, "#app");
if (!mounted.ok) console.error(mounted.error.message); // ✅
\`\`\`

### W110

**\`throw\` is disallowed in error-first mode (\`strictErrors\`, on by default).** Return \`err(...)\` as a \`Result<T, E>\` so the caller's types make the failure visible and \`W109\` ensures it is handled (pass \`strictErrors: false\` to opt out):

\`\`\`ts
import { err, ok, type Result } from "fia";
function parsePort(raw: string): Result<number, "invalid-port"> {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? ok(n) : err("invalid-port");
}
\`\`\`

A \`throw\` that can't run isn't reported. That is the check that every case is handled: what is left has the type \`never\`, and when someone adds a case and forgets it here, it no longer does, so the line is an error again:

\`\`\`ts
type Status = "open" | "closed";
function label(status: Status): string {
  switch (status) {
    case "open": return "Open";
    case "closed": return "Closed";
    default: throw new Error(\`unhandled: \${String(status)}\`); // ✅ status is never
  }
}
\`\`\`

### W111

**\`try\`/\`catch\` is disallowed in error-first mode (\`strictErrors\`, on by default).** Wrap throwing JavaScript, DOM or third-party calls at the boundary with \`tryCatch\` or \`tryAsync\` (pass \`strictErrors: false\` to opt out):

\`\`\`ts
declare const raw: string; // @hide
const parsed = tryCatch(() => JSON.parse(raw) as unknown, () => "invalid-json" as const);
if (!parsed.ok) console.error(parsed.error);
\`\`\`

\`try\`/\`finally\` without a \`catch\` isn't reported: it cleans up and hides nothing.

The usual cause is a value that differs between the server and the browser while rendering: \`localStorage\`, the window size, the time, a random id. Render the same thing on both sides, and change it in \`onMount\`, which runs after hydration:

\`\`\`ts
const theme = $(Mut("light"));

div((el, onMount) => {
  // ❌ p(localStorage.getItem("theme") ?? "light")   (the server has no localStorage)
  p(theme); // ✅ the server renders "light" too
  onMount(() => {
    theme.value = localStorage.getItem("theme") ?? "light"; // then the browser's value
  });
});
\`\`\`

Two other causes:
- **A \`resource\`.** It fetches again in the browser, so a block that showed its data on the server shows the loading state first, with this warning.
- **HTML the browser's parser rewrites.** The parser adds a \`<tbody>\` to a \`table\` that has none, and closes a \`p\` before a \`div\`. Write the HTML as the parser would leave it, for example \`table(() => tbody(() => tr(...)))\`.

### W112

**A \`<button>\` has no behavior, so clicking it does nothing.** A button counts as working when it has a click or key handler, on itself or on an element around it, when it submits or resets a form, or when it uses \`popovertarget\` or \`commandfor\`. Buttons that are \`disabled\` or hidden are skipped.

\`\`\`ts
declare function save(): void; // @hide
body(() => {
  main(() => {
    h1("Settings");
    button("Cancel"); // ❌ W112: nothing listens to it
    button("Save", save); // ✅ its own handler
  });
});
\`\`\`

Give it a handler, or take it away:

\`\`\`ts
declare function save(): void; // @hide
button("Save", save);
\`\`\`

\`fia-analyzer\` reports a button on a page it can see all of. \`enableDiagnostics()\` checks the rest once they are rendered; pass \`deadButtons: false\` to turn that off.

### W113

**A \`<head>\`-only element (\`title()\`, \`base()\`, \`meta()\`, \`link()\`) was called outside \`head()\`, or document structure tags (\`head()\`, \`body()\`, \`html()\`) were nested illegally.** \`fia-analyzer\` enforces implicit \`<head>\` scopes without requiring extra parameters: helper functions that call \`<head>\`-only elements are inferred automatically via call-graph propagation, and calling them (or the elements directly) inside \`body()\`, a body element, a mixed helper, or at module scope is flagged. It also flags \`head()\` inside \`body()\`, \`body()\` inside \`head()\`, and \`html()\` inside \`head()\` or \`body()\`:

\`\`\`ts
function seo(pageTitle: string) {
  title(pageTitle); // ✅ inferred as head-only helper
}

html({ lang: "en" }, () => {
  head(() => seo("Dashboard")); // ✅ valid inside head()
  body(() => {
    seo("Oops"); // ❌ W113: head-only helper called inside body()
    main(() => h1("Dashboard"));
  });
});
\`\`\`

Call the helper inside \`head()\`:

\`\`\`ts
html({ lang: "en" }, () => {
  head(() => title("Dashboard"));
  body(() => main(() => h1("Dashboard")));
});
\`\`\`

### W114

**Invalid HTML5 or SVG parent–child nesting.** Browsers silently rewrite invalid markup when parsing SSR/prerendered HTML (auto-closing \`<p>\`, injecting \`<tbody>\`, foster-parenting tags out of \`<table>\`, dropping nested \`<form>\`s, breaking out of \`<svg>\`), which causes hydration mismatches (\`W108\`), broken layout, and accessibility bugs. \`fia-analyzer\` validates direct-child allowlists, orphan elements, phrasing-only parents (including transparent \`<a>\`/\`<ins>\`/\`<del>\` pass-through), forbidden ancestors, HTML↔SVG namespace boundaries, SVG internals, and ordering/cardinality (\`summary\`, \`legend\`, \`figcaption\`, \`source\`/\`img\`, \`caption\`/\`thead\`/\`tfoot\`, \`hgroup\`, \`head\`), following components wherever they are called and resetting at \`Portal()\`, \`template()\`, and \`svgForeignObject()\`:

\`\`\`ts
p(() => {
  div("Block"); // ❌ W114: HTML parser auto-closes <p> before <div>
});

table(() => {
  tr(() => th("Name")); // ❌ W114: wrap in thead(() => tr(...))
});

\`\`\`

\`\`\`ts
div(() => p("Block"));

table(() => {
  thead(() => tr(() => th("Name", { scope: "col" })));
  tbody(() => tr(() => td("Ada")));
});
\`\`\`

Components are checked with the arguments of each call, so content you pass as a callback is checked where the component puts it, and the error is on the line that puts it there:

\`\`\`ts
function Panel(name: string, children: () => void) {
  p(() => {
    span(name);
    children();
  });
}

Panel("Fine", () => span("inline"));
Panel("Wrong", () => {
  div("block"); // ❌ W114: Panel puts it inside a <p>
});
\`\`\`

### W115

**An event handler that never runs, because its event can't start there or get there.** Some events don't bubble (\`focus\`, \`blur\`, \`mouseenter\`, \`load\`): only the element they happen to hears them. Others start on certain elements only: \`submit\` on a form, \`input\` on a field, key events on what has focus. And a disabled button gets no clicks.

\`\`\`ts
declare function highlight(): void; // @hide
declare function save(): void; // @hide
div({ onfocus: highlight }, () => { // ❌ W115: focus doesn't bubble
  input({ type: "text", ariaLabel: "Name" });
});

div({ onfocusin: highlight }, () => { // ✅ focusin does
  input({ type: "text", ariaLabel: "City" });
});

button("Save", { disabled: true }, save); // ❌ W115: disabled for good
\`\`\`

### W116

**A listener added with \`addEventListener\` stops an event before Fia sees it.** Fia handles the common events with one listener on \`document\` ([how events work](guide/elements.md#events)), so an event has to get there. When a native listener on the way calls \`stopPropagation()\`, no Fia handler for that event runs, not even on the button that was clicked:

\`\`\`ts
declare function save(): void; // @hide
div((el) => {
  el.addEventListener("click", (event) => {
    event.stopPropagation(); // ❌ W116: the button's handler never runs
  });
  button("Save", save);
});
\`\`\`

Use Fia's own handler, whose \`stopPropagation()\` stops only the handlers further out:

\`\`\`ts
declare function save(): void; // @hide
div({ onclick: (event) => event.stopPropagation() }, () => {
  button("Save", save); // ✅
});
\`\`\`

Handlers on SVG elements are native listeners too, so the same goes for an \`onclick\` on an \`svgG()\` around a \`svgForeignObject()\` with HTML in it.

### W117

**A handler waits for events from its own \`Portal\`.** A \`Portal\` puts its content somewhere else in the document, and events go up through the document, not through components. Put the handler inside the \`Portal\`:

\`\`\`ts
declare function pick(event: Event): void; // @hide
div({ onsubmit: pick }, () => { // ❌ W117: the form isn't inside this div
  Portal(document.body, () => {
    form(() => button("Choose"));
  });
});

Portal(document.body, () => {
  div({ onsubmit: pick }, () => { // ✅
    form(() => button("Choose"));
  });
});
\`\`\`

### W118

**A handler looks for a selector that nothing it covers matches.** One handler on a list can serve every item, by asking which one the event came from. If none of its elements match, \`closest()\` never finds one and the handler does nothing, with no error:

\`\`\`ts
declare function remove(id: string): void; // @hide
const items = ["a", "b"];
body(() => {
  main(() => {
    h1("Files");
    ul({
      onclick: (event) => {
        const hit = closest("button.clear", event.target); // ❌ W118: the class is "remove"
        if (hit.ok) remove(hit.value.dataset["id"] ?? "");
      },
    }, () => {
      for (const id of items) li(() => button("Delete", { class: "remove", ariaLabel: \`Delete \${id}\`, "data-id": id }));
    });
    button("Clear all", { class: "clear", onclick: () => items.forEach(remove) });
  });
});
\`\`\`

Ask for what the items render:

\`\`\`ts
declare function remove(id: string): void; // @hide
const files = ["a", "b"]; // @hide
ul({
  onclick: (event) => {
    const hit = closest("button.remove", event.target);
    if (hit.ok) remove(hit.value.dataset["id"] ?? "");
  },
}, () => {
  for (const id of files) li(() => button("Delete", { class: "remove", ariaLabel: \`Delete \${id}\`, "data-id": id }));
});
\`\`\`

### W119

**An element has two click handlers, and one is dropped.** An element keeps one handler per event, and \`button(text, props, handler)\` uses the last argument. Call both from one function:

\`\`\`ts
declare function save(): void; // @hide
declare function track(): void; // @hide
button("Save", { onclick: track }, save); // ❌ W119: track never runs
button("Save", () => { track(); save(); }); // ✅
\`\`\`

### W120

**A button in a form runs its click handler and submits the form as well.** In HTML, a \`button\` in a \`form\` is a submit button unless its \`type\` says otherwise. If nothing handles the submit, the page reloads and the click's work is lost:

\`\`\`ts
declare function addRow(): void; // @hide
declare function save(event: SubmitEvent): void; // @hide
form({ onsubmit: save }, () => {
  button("Add a row", addRow); // ❌ W120: also saves
  button("Add another row", { type: "button" }, addRow); // ✅
  button("Save", { type: "submit" });
});
\`\`\`

Say which kind each button is:

\`\`\`ts
declare function addRow(): void; // @hide
declare function save(event: SubmitEvent): void; // @hide
form({ onsubmit: save }, () => {
  button("Add a row", { type: "button" }, addRow);
  button("Save", { type: "submit" });
});
\`\`\`

### W121

**A component adds a listener to \`document\` or \`window\` and never removes it.** The listener outlives the component, and each time it renders there is one more. Remove it in \`onCleanup\`:

\`\`\`ts
declare function close(): void; // @hide
function Menu() {
  const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
  document.addEventListener("keydown", onKey); // ❌ W121: stays forever
  nav(() => a("/", "Home"));
}

function Drawer() {
  const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  onCleanup(() => document.removeEventListener("keydown", onKey)); // ✅
  nav(() => a("/", "Home"));
}
\`\`\`

### W122

**An \`@fia-allow\` comment has no reason, or allows nothing.** \`// @fia-allow W203: reason\` on the line above a statement tells \`fia-analyzer\` that you know better than one accessibility rule there. It is an escape hatch like a type cast, so it must say why the code is accessible anyway. The reason a quick fix writes for you to replace doesn't count as one. A comment that no longer has an error under it must go:

\`\`\`ts
declare const iconFont: (el: Element) => void; // @hide
declare function save(): void; // @hide
// @fia-allow W203: the icon font gives each icon an accessible name
button({ onclick: save }, (el) => iconFont(el));
\`\`\`

Only accessibility rules (\`W2xx\`) can be allowed. The \`W1xx\` codes report code that can't work, so there is nothing to allow.

### W123

**A test for a class gives the wrong answer: \`className\` was searched for text, or \`classList\` was asked for a class the element can't have by then, or always has.** \`className\` is one string, so \`includes("main")\` is also true for \`"domain"\`. And when none of the element's classes contain the text, the answer is always \`false\`:

\`\`\`ts
div({ class: "main domain" }, (el) => {
  if (el.className.includes("main")) return; // ❌ W123: a text in both, so always found
  if (el.className.includes("aside")) return; // ❌ W123: always false
});
\`\`\`

\`classList.contains()\` asks for a whole class, and the [VS Code extension](guide/type-safety.md#fia-check-editor) suggests the ones the element has by then:

\`\`\`ts
div({ class: "card" }, (el) => {
  button("Open", () => { el.classList.toggle("open"); });
  button("Save", () => { if (el.classList.contains("open")) el.title = "Saved while open"; });
});
\`\`\`

A class the element can't have at that point is reported. The check follows this element, so it doesn't matter that it had the class before, gets it later, or that another element has it:

\`\`\`ts
div({ class: "main domain" }, (el) => {
  if (el.classList.contains("mian")) return; // ❌ W123: nothing gives it this class
  el.classList.remove("domain");
  if (el.classList.contains("domain")) return; // ❌ W123: just removed
  if (el.classList.contains("open")) return; // ❌ W123: only a click adds it
  button("Open", () => { el.classList.add("open"); });
});
\`\`\`

So is a class it always has at that point. The test decides nothing, and what you wrote for the other case never runs:

\`\`\`ts
div({ class: "card" }, (el) => {
  if (el.classList.contains("card")) el.title = "Card"; // ❌ W123: always true
  el.classList.add("new");
  if (!el.classList.contains("new")) return; // ❌ W123: just added
});
\`\`\`

Remove the test, or ask for a class that comes and goes. What a test of your own expects isn't reported: \`expect(el.classList.contains("card")).toBe(true)\`, and the same for \`assert()\` and \`console.assert()\`.

While a component renders, only the code before the test counts. A handler, a timer or an effect can run after any other code, so there the class is reported only when no code in the project may have given it to this element, or taken it away from it.

Some lines let other code run before the next one: writing a signal or a store runs the effects that read it, \`click()\` runs the handlers, and an \`await\` or a call into a package can run anything. So can reading a property whose getter does more than read: \`box.open\` in \`{ get open() { count.value++; return true; } }\`. After such a line, a class that other code gives this element is no longer reported, even if you removed it just before; nor is one that other code takes away, even if you just added it.

Looking for the start of a dynamic class is fine: \`\` class: \`item-\${i}\` \`\` and \`className.includes("item-")\`.

Not reported when the source doesn't settle it: the class comes from data, the element was changed in a loop or handed to code that can't be followed, or it was found with \`query()\`. Text looked for in \`className\` is reported only when no code in the project gives such a class.

### W124

**A lookup asks for something nothing in the project creates.** The compiler checks that a selector is one and that its tag exists. \`fia-analyzer\` then compares it with every element your code can render, with its id, classes, attributes and parents:

\`\`\`ts
body(() => {
  main(() => {
    h1("Settings");
    button("Save", { id: "save", class: "primary" });
  });
});
const save = query("button#save.primary"); // ✅ HTMLButtonElement
const send = query("#send"); // ❌ W124: nothing has the id "send"
const settings = query("dialog"); // ❌ W124: nothing creates a <dialog>
\`\`\`

Render what you look for, or fix the selector. When a name is close to one that exists, the message suggests it:

\`\`\`ts
body(() => {
  main(() => {
    h1("Settings");
    button("Send", { id: "send", onclick: () => {
      const settings = query("dialog#settings");
      if (settings.ok) settings.value.showModal();
    } });
    dialog({ id: "settings", ariaLabel: "Settings" }, () => p("Nothing to set yet."));
  });
});
\`\`\`

Reported is only what can never be found. An element behind \`Show\`, \`Match\` or \`Each\`, in a component, or created by a handler counts as created: whether it is on the page *now* is what the \`Result\` is for. Ids and classes known only at run time keep their pattern, so with \`\` id: \`item-\${i}\` \`\` the check accepts \`#item-3\` and reports \`#item-x\`. It looks at the whole project, not at one page of it: an id that exists only on another page isn't reported.

Some elements come from where the source doesn't show: the HTML file you \`mount()\` into, content set as \`innerHTML\`, a library. A lookup that only those could answer isn't reported but listed after the check, as \`not checked\`. A library's function counts only in files the page loads: what your build scripts and test setup call can't put anything on it. For an app mounted into an HTML file, pass the file's text as \`pages\`, and it is checked too:

\`\`\`ts nocheck
await checkProject({ api, SyntaxKind, pages: [await readFile("index.html", "utf8")] });
\`\`\`

### W125

**The DOM's own lookups give \`null\` when they find nothing,** and a missing element is easy to forget: \`!\` or a cast hides it from the compiler. Fia's give a [\`Result\`](guide/type-safety.md#result), whose value you can't reach without handling the other case, and their selector decides the element's type:

\`\`\`ts
const field = document.querySelector("input"); // ❌ W125
\`\`\`

\`\`\`ts
const field = query("input#name"); // Result<HTMLInputElement, QueryError>
if (field.ok) field.value.select();
\`\`\`

| Instead of | Write |
|---|---|
| \`document.querySelector("main")\`, \`getElementById("main")\` | \`query("main")\`, \`query("#main")\` |
| \`list.querySelector("li")\` | \`query("li", list)\` |
| \`querySelectorAll()\`, \`getElementsBy…()\` | \`queryAll(selector, root)\` |
| \`event.target.closest("li")\` | \`closest("li", event.target)\` |

\`matches()\` is fine: it gives a boolean. Often you need no lookup at all: an element function returns its element, and passes it to its callback. \`strictErrors: false\` turns this rule off, with W110, W111 and W126.

### W126

**\`fetch()\` gives an error status as a normal answer.** After a 404 or a 500 its promise resolves, \`json()\` reads the server's error message, and a cast calls that message a user. The failures it does throw, such as a lost connection, have no type:

\`\`\`ts
type User = { name: string };
const user = await fetch("/api/me").then((r) => r.json() as Promise<User>); // ❌ W126
\`\`\`

\`fetchJson\` checks the status and the data, and returns a [\`Result\`](guide/type-safety.md#result) that has the user only once you have checked \`ok\`:

\`\`\`ts
declare const isUser: (value: unknown) => value is { name: string }; // @hide
const user = await fetchJson("/api/me", isUser);
if (user.ok) console.log(user.value.name);
else console.error(user.error.kind);
\`\`\`

| Instead of | Write |
|---|---|
| \`fetch(url).then((r) => r.json())\` | \`fetchJson(url, shape)\` |
| \`fetch(url, { method: "POST", body })\`, a file, text or a stream | \`fetchOk(url, { method: "POST", body })\` |

[Requests](guide/type-safety.md#requests) has the shapes and every failure. \`fetch(event.request)\` is fine: a service worker hands on a request the page made, and gives it the answer as it is. \`fetch.call()\` and \`fetch.bind()\` aren't reported. \`strictErrors: false\` turns this rule off, with W110, W111 and W125; \`"rules": { "W126": "off" }\` turns off only this one.

### W127

**A lookup runs when nothing it looks for is on the page.** The element was removed before, or doesn't have its place yet, so the answer is known without running the code:

\`\`\`ts
body(() => {
  const intro = main(() => { h1("Welcome"); });
  intro.remove();
  const found = query("main"); // ❌ W127: <main> was removed two lines up
});
\`\`\`

Look for it while it is there, or leave the lookup out:

\`\`\`ts
body(() => {
  const intro = main(() => { h1("Welcome"); });
  const found = query("main");
  if (found.ok) found.value.classList.add("leaving");
  setTimeout(() => { intro.remove(); }, 300);
});
\`\`\`

The check knows in which order code runs, through function calls and callbacks:

| This runs first | and this after it |
|---|---|
| a line, with the functions it calls | the next line |
| all the code that runs now | the microtasks, promises, timers, frames, handlers and \`onMount\` callbacks it starts |
| a microtask | timers, frames and handlers |
| microtasks, and frames | those started after them |
| a timer | one started later with the same delay or a longer one |
| what you \`await\` | the code after the \`await\` |
| a step of a \`then()\` chain | the next step |

Nothing else has an order: a frame and a timer, two requests, two handlers. A lookup is reported only when *every* element it could find is out of reach each time it runs. One that is removed in only one branch, put back later, made again by \`Show\`, or given to a library may be there, and that is what the \`Result\` is for.

In an app that calls \`mount()\`, name its HTML file in [\`pages\`](guide/type-safety.md#fia-check-config). Without it, nothing is reported here, since the element may be in that file.

The other way around, an element gets its place on the page when its children are done. Until then, a lookup can't find it, or anything in it:

\`\`\`ts
body(() => {
  main((el) => {
    h1("Welcome");
    const early = query("h1"); // ❌ W127: <main> isn't on the page yet
    const inside = query("h1", el); // ✅ looks in the element itself
  });
});
\`\`\`

On a page \`fia build\` prerendered, such an early lookup finds the element the server wrote, so the same code gives two answers. Use the element you have, or look later: after the call, or in \`onMount\`.

### W128

**\`remove()\` runs before the element has its place.** Fia puts an element on the page when its children callback has ended. In that callback it is nowhere, so there is nothing to remove it from, and it is shown after all. \`before()\`, \`after()\` and \`replaceWith()\` do nothing there either:

\`\`\`ts
main((el) => {
  h1("Welcome");
  el.remove(); // ❌ W128: <main> is shown all the same
});
\`\`\`

On a prerendered page it is the other way around: there the element is the server's, and it goes. Remove the element when it has its place. Code that runs later is fine:

\`\`\`ts
const splash = section(() => { h2("Loading"); });
splash.remove(); // ✅ it has its place now

main((el, onMount) => {
  h1("Welcome");
  queueMicrotask(() => { el.remove(); }); // ✅ runs when <main> is on the page
  onMount(() => { el.focus(); });
});
\`\`\`

To decide whether something is shown, use \`if\`, or [\`Show\`](guide/control-flow.md) when a signal decides.

### W129

**An element is used after it was removed.** Nothing puts it back, so it isn't on the page any more: nobody sees a change to it, nobody can click it, and it has no size or place to read:

\`\`\`ts
const notice = section(() => { h2("Saved"); });
notice.remove();
notice.append("Just now"); // ❌ W129: nobody sees what append() changes
notice.addEventListener("click", () => {}); // ❌ W129: nobody can click it
const { width } = notice.getBoundingClientRect(); // ❌ W129: always 0
\`\`\`

Use the element before you remove it, or put it back on the page. Then the order is right, and nothing is reported:

\`\`\`ts
const notice = section(() => { h2("Saved"); });
const { width } = notice.getBoundingClientRect();
notice.remove();
notice.append("Just now");
document.body.append(notice); // ✅ shown, with the new text
\`\`\`

It counts for everything the element has: its text, attributes, classes, styles, size, listeners, \`focus()\`, \`click()\`, a \`query()\` in it and a second \`remove()\`. That goes for what is in the element too, and in the [order code runs in](#w127). Some of these do give an answer on a removed element, such as \`textContent\`. They are reported all the same: read it before the removal.

What \`query()\` and \`queryAll()\` find in an element you made is followed as well, one by one:

\`\`\`ts
div({ class: "wrapper" }, (wrapper) => {
  const first = p("1");
  p("2");
  const found = queryAll("p", wrapper);
  if (found.ok) found.value.forEach((each, i) => { if (i === 0) each.remove(); });
  first.classList.add("removed"); // ❌ W129: first was removed in the loop
});
\`\`\`

Only an element the source shows all of is reported. One that is returned, kept in a list, copied with \`cloneNode()\` or given to a library may still come back, and so may one whose children are moved elsewhere.

## Performance

The \`P3xx\` codes mark code that works but is provably slow. Only [\`fia-analyzer\`](guide/type-safety.md#fia-check-performance) reports them, at compile time, so they fail \`bun run check\` in apps made with \`bun create fia\`. A rule is here only when a real engine measurably slows down and the source alone proves the code triggers it. The numbers below are from Node 22 (V8, as in Chrome and Edge) and Bun (JavaScriptCore, as in Safari).

### P301

**\`delete\` removed a property the object's type declares.** V8 gives objects with the same properties a shared hidden class, so reading a property is a load from a fixed offset. \`delete\` takes the object out of that scheme: from then on V8 stores it as a dictionary, even when the deleted property was the last one added. Property reads on such objects measured 26× slower in V8; JavaScriptCore showed no difference. Assign \`undefined\` instead, which keeps the shape:

\`\`\`ts
type Draft = { title: string; note?: string | undefined };

function clearNote(draft: Draft): void {
  delete draft.note; // ❌ P301: draft becomes a dictionary
  draft.note = undefined; // ✅ same hidden class
}
\`\`\`

Under \`exactOptionalPropertyTypes\`, \`note?: string\` doesn't accept \`undefined\`: declare it \`note?: string | undefined\`. To copy an object without a property, destructure it (\`const { note, ...rest } = draft\`). For keys that come and go, use a \`Map\`.

Not reported: a key deleted through a variable (\`delete cache[key]\`) or covered only by an index signature (\`Record<string, T>\`), since those objects are used as dictionaries already, and an array element, which leaves a hole: filled arrays with holes measured as fast as packed ones in both engines.

Declare the property \`T | undefined\` and set it:

\`\`\`ts
type Note = { title: string; text?: string | undefined };

function clearText(note: Note): void {
  note.text = undefined;
}
\`\`\`

### P302

**A signal or store property is read on every iteration of a loop inside an effect or computed, and nothing in the loop writes it.** Each \`.value\`, call (\`count()\`) or store key read runs Fia's dependency tracking, and a store read is a \`Proxy\` trap too. Nothing in the loop changes the value, so every read after the first is wasted work. Read it once before the loop:

\`\`\`ts
type Row = { id: number; label: string };
const rows = $({ list: [] as Row[], selected: 0 }, "selected");

const slow = $(() => rows.list.map((row) => row.id === rows.selected)); // ❌ P302: one read per row

const flags = $(() => {
  const selected = rows.selected; // ✅ one read
  return rows.list.map((row) => row.id === selected);
});
\`\`\`

Over 10,000 rows, reading once was 1.4× to 6.7× faster in V8 and JavaScriptCore: a signal in a \`for\` loop, a store array indexed in a \`for\` loop, and a store key compared in a \`.map()\` callback (about 5× in both engines).

The computed or effect still depends on the value, as before. The one difference: it now depends on it even when the loop runs zero times, which matters only for an effect with side effects.

Loops are \`for\`, \`for…of\`, \`for…in\`, \`while\` and \`do\`, plus the callbacks of an array's, \`Set\`'s or \`Map\`'s \`forEach\`, \`map\`, \`filter\`, \`reduce\`, \`some\`, \`every\`, \`find\` and the like. A loop that writes any signal, or calls a function that could, isn't reported: the write may change the value, directly or through another effect, and reading it once would then give another result. Only reads that run on every iteration are reported: not those in an \`if\` branch, after a \`continue\`, \`break\` or \`return\`, on the right of \`&&\`, \`||\` or \`??\`, or in a function the loop creates. Async effects, and loops that write the value, are skipped.

When each row of a rendered list asks "am I selected?", [\`selector()\`](guide/reactivity.md#selection-one-value-many-keys) goes further: each row depends on its own key, so a selection change updates two rows instead of re-checking all of them.

## Accessibility

The \`W2xx\` codes are accessibility problems, held against WCAG 2.2 AA. [\`fia-analyzer\`](guide/type-safety.md#names) reports what the source can settle, as errors, before the code runs. Fia's accessibility audit checks the rendered page for all of them. You see its warnings in three places: live in the console while you develop (\`enableDiagnostics()\` runs the audit after every DOM change), as test failures from \`expectAccessible()\`, and from \`audit()\` in \`fia/a11y\` if you call it yourself. Each message names the element, what is wrong, how to fix it and the WCAG success criterion. [Accessibility](guide/accessibility.md) explains how the audit works and what it can't check.

\`\`\`text
[Fia W203] <button class="icon"> has no accessible name, so screen readers announce only "button". Give it text (button("Save", onSave)), or an aria-label for an icon-only button: button({ "aria-label": "Close" }, () => icon()). (WCAG 4.1.2) See https://o-sofos.github.io/fia/#/errors#w203
\`\`\`

### W201

**An image has no text alternative** (WCAG 1.1.1). Screen readers read out the file name, or nothing. Say what the image shows or does; if it is purely decorative, give it an empty \`alt\` so screen readers skip it. \`img\` requires \`alt\` at the type level, so you see this for images in markup or made with \`document.createElement()\`, and for \`role="img"\` with no name.

A drawing (\`svg\`) needs a decision too, because nothing in it says whether it matters: hide decoration with \`ariaHidden: true\`, and give a drawing that shows something \`role: "img"\` and a name. Inside a button or a link that has its own name, a drawing needs neither.

An \`object\` or \`embed\` needs a \`title\` that says what it holds. An \`object\` can have content instead, which people get when the browser can't show the file.

\`\`\`ts
svg({ viewBox: "0 0 8 8", ariaHidden: true }, () => svgCircle({ cx: 4, cy: 4, r: 4 })); // decorative
svg({ viewBox: "0 0 8 8", role: "img", ariaLabel: "Online" }, () => svgCircle({ cx: 4, cy: 4, r: 4 }));
img({ src: "/team.jpg", alt: "The team at the 2025 offsite" });
img({ src: "/divider.svg", alt: "" }); // decorative
span({ role: "img", ariaLabel: "4 out of 5 stars" }, () => span("★★★★☆"));
object({ data: "/prices.pdf", type: "application/pdf", title: "Price list 2026" });
\`\`\`

### W202

**Alt text is a file name or a placeholder** (\`"IMG_2041.jpg"\`, \`"image"\`, \`"photo"\`), not a description (WCAG 1.1.1). Screen readers already announce it as an image; the alt text should say what it shows or what it does.

\`\`\`ts
img({ src: "/q3.png", alt: "Revenue doubled from Q2 to Q3" });
\`\`\`

### W203

**A button has no accessible name** (WCAG 4.1.2), so screen readers announce only "button". Give it text, or an \`ariaLabel\` if it shows only an icon. The same goes for a \`summary\`, the button that opens a \`details\`:

\`\`\`ts
button("Save", () => {});
button({ ariaLabel: "Close", onclick: () => {} }, () => span("×", { ariaHidden: "true" }));
\`\`\`

### W204

**A link has no accessible name** (WCAG 2.4.4). Give it text, an \`ariaLabel\` for an icon link, or alt text on the image it wraps:

\`\`\`ts
a("/pricing", "Pricing");
a({ href: "/" }, () => img({ src: "/logo.svg", alt: "Acme home" }));
\`\`\`

### W205

**A form field has no label** (WCAG 3.3.2). Wrap it in a \`label\`, point a label at its id, or give it an \`ariaLabel\`. A placeholder is not a label: it disappears as soon as someone types, and many screen readers don't announce it.

\`\`\`ts
label({ htmlFor: "email", textContent: "Email" });
input({ id: "email", type: "email", autocomplete: "email" });

label(() => {
  input({ type: "checkbox" });
  span(" Remember me");
});
\`\`\`

### W206

**A frame has no title** (WCAG 4.1.2). Screen readers announce frames by their title; say what the frame holds:

\`\`\`ts
iframe({ src: "https://maps.example.com/office", title: "Map of our office" });
\`\`\`

### W207

**The page has no language**, or \`<html lang>\` isn't a valid language tag (WCAG 3.1.1). Screen readers pick their voice and pronunciation from it. Set it with \`html()\` in \`main.ts\`:

\`\`\`ts
html({ lang: "en" }, () => {
  body(() => main(() => h1("Hello")));
});
\`\`\`

or in \`index.html\`, if the app has one: \`<html lang="en">\`. \`fia-analyzer\` reports an \`index.html\` without it, unless the app sets \`document.documentElement.lang\`.

### W208

**An element's \`lang\` isn't a valid language tag** (WCAG 3.1.2). Use a BCP 47 tag such as \`en\`, \`en-GB\`, \`fr\` or \`pt-BR\`, with a hyphen, not an underscore:

\`\`\`ts
p("Bonjour tout le monde", { lang: "fr" });
\`\`\`

### W209

**The page has no \`<title>\`** (WCAG 2.4.2). The title is the first thing a screen reader says and what tabs and history show. Add one with \`head(() => title("Prices | Acme"))\` in \`main.ts\`, or in \`index.html\`. In a single-page app, keep it current as the view changes: \`title()\` takes a signal.

\`\`\`ts
html({ lang: "en" }, () => {
  head(() => title("Prices | Acme"));
  body(() => main(() => h1("Prices")));
});
\`\`\`

### W210

**A heading skips a level**, such as an \`h4\` right after an \`h2\` (best practice, WCAG 1.3.1). Screen-reader users move around a page by its headings, and a skipped level suggests missing content. \`fia-analyzer\` follows headings through components and the callbacks passed to them, so a \`Card\` that renders an \`h2\` around an \`h4\` you passed is reported on your \`h4\`. Go down one level at a time and change how a heading looks with CSS, not by picking a different level. Turn best-practice rules off with \`bestPractices: false\`.

\`\`\`ts
h2("Billing");
h3("Invoices"); // one level down, not h4
\`\`\`

### W211

**A heading has no text** (WCAG 2.4.6). Give it text, or use a plain element if it isn't a heading.

\`\`\`ts
h2("Invoices");
\`\`\`

### W212

**A list is malformed** (WCAG 1.3.1): something other than \`li\` directly inside \`ul\` or \`ol\`, something other than \`dt\`, \`dd\` or \`div\` inside \`dl\`, or an \`li\` outside a list. A \`ul\` you gave another role (\`group\`, \`tablist\`) isn't a list, so its items aren't checked. Screen readers announce "list, 3 items" from this structure.

\`\`\`ts
ul(() => {
  li("First");
  li("Second");
});
\`\`\`

### W213

**A data table has no header cells** (WCAG 1.3.1), so screen readers can't say which column a cell is in. Use \`th\`, with \`scope\` where it helps. A table used only for layout should have \`role: "presentation"\`. Also reported:

- a \`scope\` other than \`col\`, \`row\`, \`colgroup\` or \`rowgroup\`
- a \`th\` with nothing in it. Say what the column is for (\`th("Actions")\`), or use \`td()\` for a corner that heads nothing
- a title written as a cell across the first row. Use \`caption()\`, which gives the table its name

\`\`\`ts
table(() => {
  caption("The team");
  thead(() => tr(() => { th("Name", { scope: "col" }); th("Role", { scope: "col" }); }));
  tbody(() => tr(() => { td("Ada"); td("Engineer"); }));
});
\`\`\`

### W214

**Two elements share an id** (WCAG 4.1.2). Labels and ARIA references reach only the first one, so the second field ends up unlabelled. Components rendered more than once must generate their ids:

\`\`\`ts
let nextId = 0;
function Field(text: string) {
  const id = \`field-\${nextId++}\`;
  label({ htmlFor: id, textContent: text });
  input({ id });
}
\`\`\`

Elements that are never there together may share an id: in two branches of a \`Show\` or \`Match\`, or when the first has left the page before the second is created. \`fia-analyzer\` knows it has left when the code has just called its unmount function or \`remove()\`, or when a later \`mount()\` has the same target, which it clears:

\`\`\`ts
declare const left: HTMLElement; // @hide
declare const right: HTMLElement; // @hide
const stop = mount(() => p("Saving", { id: "status" }), left);
setTimeout(() => {
  stop();
  mount(() => p("Saved", { id: "status" }), right); // ✅ the first is gone
}, 1000);
\`\`\`

### W215

**A role or ARIA attribute doesn't exist, or has a value it doesn't accept** (WCAG 4.1.2): \`role="buton"\`, \`aria-labeledby\` (the attribute is \`aria-labelledby\`), \`aria-pressed="yes"\`. Fia's ARIA types reject these in props, and \`fia-analyzer\` in a string of HTML and in \`setAttribute()\`. Prefer the native element to an ARIA role wherever one exists.

A value outside its range is reported too: \`ariaValueNow\` must be between \`ariaValueMin\` and \`ariaValueMax\`, which are 0 and 100 when a progress bar, meter or slider doesn't set them.

\`\`\`ts
div({ role: "progressbar", ariaLabel: "Upload", ariaValueNow: 150, ariaValueMax: 200 });
\`\`\`

### W216

**A role is missing a state it requires** (WCAG 4.1.2), such as \`role="checkbox"\` without \`aria-checked\`, \`role="slider"\` without \`aria-valuenow\`, or \`role="heading"\` without \`aria-level\`. Add the state and keep it in sync, or use the native element, which manages it for you:

\`\`\`ts
const agreed = $(Mut(false));
label(() => {
  input({ type: "checkbox", checked: agreed, onchange: (e) => (agreed.value = e.currentTarget.checked) });
  span(" I agree");
});
\`\`\`

### W217

**An ARIA reference or \`label for\` points at an id that doesn't exist** (WCAG 1.3.1): \`aria-labelledby\`, \`aria-describedby\`, \`aria-controls\` and the rest. Point it at an element on the page, or render the target before the element that refers to it. A closed popup may be missing: \`aria-controls\` isn't checked while the element says \`aria-expanded="false"\` or \`aria-selected="false"\`.

The \`headers\` of a table cell are checked too: each must be the id of another cell in the same table. Most tables don't need them, only \`scope\`.

\`\`\`ts
label("Email", { htmlFor: "contact-email" });
input({ id: "contact-email", type: "email", autocomplete: "email", ariaDescribedBy: "email-help" });
p("We only use it for receipts.", { id: "email-help" });
\`\`\`

### W218

**Something focusable is inside \`aria-hidden="true"\`** (WCAG 4.1.2). Keyboard users tab onto it, but screen readers announce nothing. Remove \`aria-hidden\`, take the element out of the tab order (\`tabIndex: -1\`, \`disabled\`), or make the whole hidden region \`inert\`, which does both.

\`\`\`ts
div({ inert: true }, () => { // no focus, and nothing announced
  a("/pricing", "Pricing");
});
\`\`\`

### W219

**A mouse can do something here that a keyboard can't** (WCAG 2.1.1). A \`div\` or \`span\` with \`onclick\` can't take focus, and Enter and Space do nothing on it. Use \`button\` for actions and \`a\` for navigation; they do both for free.

\`\`\`ts
// ❌ div({ class: "card", onclick: open }, …)
button({ class: "card", onclick: () => {} }, () => {
  h3("Project Apollo");
  p("Updated today");
});
\`\`\`

\`fia-analyzer\` runs each handler for every element its event can start on, and looks at what it changes. Then it asks whether a key press, focus or a submitted form changes the same thing. So **event delegation is fine**: Enter on a button clicks it, and that click bubbles to the list.

\`\`\`ts
ul({
  onclick: (e) => {
    const pressed = closest("button", e.target);
    if (pressed.ok) console.log(pressed.value.value);
  },
}, () => {
  li(() => button("Delete", { value: "1" }));
  li(() => button("Delete", { value: "2" }));
});
\`\`\`

These are fine for the same reason: a backdrop that closes a \`dialog\` (Escape does too), a clickable \`div\` next to a button that does the same, and a handler that only calls \`stopPropagation()\` or moves focus. These aren't:

- One item of the list has no control inside, or has it only some of the time.
- The handler is on a card, and the only control inside is a Delete button: pressing it opens the card *and* deletes. Make the title a button or a link too.
- The handler is for \`mousedown\` or \`dblclick\`, which no key fires.
- The only key that does the same is a shortcut that isn't there with it: a \`keydown\` listener on \`document\` that another page, another route or the other branch of a \`Show\` adds. One in the layout around it counts, and so does one a file adds for the whole page.

\`\`\`ts
interface Project { id: string; name: string } // @hide
declare const projects: readonly Project[]; // @hide
declare function open(id: string): void; // @hide
declare function remove(id: string): void; // @hide
Each(projects, (project) => {
  article({ onclick: () => open(project.id) }, () => {
    h3(() => button(project.name)); // Enter here opens the project, like a click on the card
    button("Delete", { ariaLabel: \`Delete \${project.name}\`, onclick: (e) => { e.stopPropagation(); remove(project.id); } });
  });
});
\`\`\`

If it really must stay a \`div\`, it needs a widget \`role\`, \`tabIndex: 0\` and an \`onkeydown\` that handles the keys of that role; the message says which are missing. The audit looks at the rendered page, where it can't see what a handler does: it reports a click handler when nothing inside its element can be clicked from the keyboard.

### W220

**An element has a positive \`tabindex\`** (WCAG 2.4.3). It jumps ahead of everything else in the tab order, which is rarely what a keyboard user expects. Use \`tabIndex: 0\` to make something focusable in reading order, and reorder the DOM if the order is wrong.

\`\`\`ts
div({ role: "region", ariaLabel: "Log", tabIndex: 0, style: { overflow: "auto", maxHeight: "20rem" } }, () => p("Started"));
\`\`\`

### W221

**An element has a widget role (\`button\`, \`link\`, \`checkbox\`, \`tab\`, …) but can't take focus** (WCAG 2.1.1). Add \`tabIndex: 0\`, or \`-1\` for the inactive items of a widget that moves focus with a roving tabindex. Items whose widget uses \`aria-activedescendant\` aren't reported, whether the widget contains them or, like a combobox input, points at their popup with \`aria-controls\`.

\`\`\`ts
declare function save(): void; // @hide
button("Save", save); // has the role, the focus and the keys

div({
  role: "button", tabIndex: 0, onclick: save,
  onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") save(); },
}, () => span("Save"));
\`\`\`

### W222

**The focus outline is removed with no replacement** (WCAG 2.4.7), by an inline \`outline: none\` or a stylesheet rule like \`button:focus { outline: none }\`. Keyboard users then can't see where they are. An inline \`outline: none\` passes when a stylesheet's \`:focus\` or \`:focus-visible\` rule for that element shows focus another way (a shadow, border or background); a border that is always there doesn't count. \`fia-analyzer\` compares how each control looks with focus and without, in your \`style\` props, your \`style()\` rules and the CSS files your app imports. It says nothing about text fields, where the caret shows focus. Keep the outline, or style a clear indicator for \`:focus-visible\`:

\`\`\`css
button:focus-visible {
  outline: 3px solid #1a73e8;
  outline-offset: 2px;
}
\`\`\`

### W223

**A button or link contains another interactive element** (WCAG 4.1.2): a link inside a button, a button inside a link. Keyboards and screen readers can't reach the inner control reliably. Put the controls next to each other instead.

\`\`\`ts
declare function remove(): void; // @hide
div(() => {
  a("/files/report", "Report");
  button("Delete report", remove); // next to the link, not in it
});
\`\`\`

### W224

**Text doesn't contrast enough with its background** (WCAG 1.4.3). AA needs 4.5:1 for normal text and 3:1 for large text (24px, or 18.66px bold); with \`level: "AAA"\` the audit holds you to 7:1 and 4.5:1 (WCAG 1.4.6). The message gives the measured ratio and both colours. Darken the text, or lighten what is behind it.

\`fia-analyzer\` works out both colours from your \`style\` props, your \`style()\` rules and the CSS files your app imports: which rule wins, custom properties, what an element takes from those around it, light and dark mode, and the colours under the pointer. A placeholder counts as text. It holds text to 4.5:1 when its size is known to be small, and to 3:1 when it can't tell. When a colour can't be known (a class no stylesheet here mentions, a picture behind the text), it says nothing, and the audit measures the page.

\`\`\`ts
p("Updated today", { style: { color: "#595959", backgroundColor: "#ffffff" } }); // 7:1
\`\`\`

Check a pair with \`contrastRatio()\` from \`fia/a11y\`:

\`\`\`ts
import { contrastRatio } from "fia/a11y";

contrastRatio("#999999", "#ffffff"); // 2.85: fails
contrastRatio("#767676", "#ffffff"); // 4.54: passes AA
\`\`\`

Text over a background image and disabled controls are skipped, since the audit can't measure the first and WCAG exempts the second.

### W225

**A video has no captions** (WCAG 1.2.2). Add a captions track. A video with no meaningful sound, such as a background loop, should be \`muted\`, which the audit takes as a sign that it needs none.

\`\`\`ts
video({ src: "/talk.mp4", controls: true }, () => {
  track({ kind: "captions", src: "/talk.en.vtt", srclang: "en", label: "English" });
});
\`\`\`

### W226

**Audio or video plays sound by itself** (WCAG 1.4.2). Sound that starts on page load talks over screen readers. Add \`muted\` (people can unmute), or don't autoplay.

\`\`\`ts
video({ src: "/tour.mp4", autoplay: true, muted: true, controls: true }, () => {
  track({ kind: "captions", src: "/tour.vtt", srclang: "en", label: "English" });
});
\`\`\`

### W227

**The viewport blocks zoom** with \`user-scalable=no\` or a \`maximum-scale\` below 2 (WCAG 1.4.4). People with low vision zoom to read. Use:

\`\`\`ts
head(() => meta({ name: "viewport", content: "width=device-width, initial-scale=1" }));
\`\`\`

or, in an HTML file:

\`\`\`html
<meta name="viewport" content="width=device-width, initial-scale=1">
\`\`\`

### W228

**The page refreshes or redirects on a timer** with \`<meta http-equiv="refresh">\` (WCAG 2.2.1), which may not leave people time to finish reading. Redirect on the server, or let people choose when to move on.

\`\`\`ts
button("Load new results", () => location.reload()); // people choose when
\`\`\`

### W229

**A \`marquee\` or \`blink\` element** moves with no way to stop it (WCAG 2.2.2). Remove it. If motion matters, animate with CSS, give people a pause control, and respect \`prefers-reduced-motion\`.

\`\`\`ts
p("The sale ends today.", { class: "notice" });
\`\`\`

### W230

**An \`autocomplete\` value isn't an autofill token** (WCAG 1.3.5), so browsers can't fill the field and assistive tech can't tell what it asks for. Use the standard tokens: \`name\`, \`email\`, \`tel\`, \`street-address\`, \`postal-code\`, \`cc-number\`, \`one-time-code\`, \`new-password\` and the rest, optionally after \`shipping\`/\`billing\` or \`section-*\`.

\`\`\`ts
label("Email", { htmlFor: "account-email" });
input({ id: "account-email", type: "email", autocomplete: "email" });
\`\`\`

### W231

**The page has no \`main\` landmark** (best practice, WCAG 2.4.1), so keyboard and screen-reader users can't jump past the navigation to the content. Render \`main()\` around the app (\`body(() => main(App))\`), or mount it into \`<main id="app"></main>\` in \`index.html\`.

\`\`\`ts
body(() => {
  nav(() => a("/docs", "Docs"));
  main(() => h1("My app"));
});
\`\`\`

### W232

**A dialog or custom widget has no accessible name** (WCAG 4.1.2). Screen readers announce a dialog by its name when it opens; a custom slider, listbox or tab needs one to be identified. Point \`ariaLabelledBy\` at its visible title, or use \`ariaLabel\`:

\`\`\`ts
dialog({ ariaLabelledBy: "confirm-title" }, () => {
  h2("Delete this file?", { id: "confirm-title" });
  button("Delete", () => {});
});
\`\`\`

### W233

**A control's accessible name doesn't contain its visible label** (WCAG 2.5.3). People who use speech input say what they see ("click Buy now"), and that works only if the name the control exposes includes those words. An \`ariaLabel\` replaces the visible text as the name, so it has to repeat it. Usually the fix is to drop the \`ariaLabel\`; when the name needs more context, start it with the visible text:

\`\`\`ts
a({ href: "#/" }, () => {
  span("fia");
  span("v0.8.1");
}); // named "fia v0.8.1" by its text

a({ href: "/pricing", ariaLabel: "Read more about pricing" }, () => span("Read more"));
\`\`\`

Case and punctuation don't matter, and symbols such as \`×\` or \`›\` aren't text labels, so an icon button may still say \`ariaLabel: "Close dialog"\`. A shortcut hint shown inside the control (\`kbd("Ctrl K")\`) is visible text too: let the content name the control and declare the keys with \`ariaKeyShortcuts: "Control+K"\` rather than covering both with an \`ariaLabel\`.

### W234

**The page has no level-1 heading (\`<h1>\`)** (best practice, WCAG 1.3.1), so screen-reader and keyboard users lack a clear top-level heading for the page's content. Add one \`h1()\` describing the main content of the page (or an element with \`role: "heading"\` and \`ariaLevel: 1\`).

\`\`\`ts
main(() => {
  h1("Invoices");
  p("Nothing is due.");
});
\`\`\`

### W235

**The page has more than one level-1 heading (\`<h1>\`)** (best practice, WCAG 1.3.1). HTML has no document outline algorithm: multiple visible \`<h1>\` headings make the page hierarchy ambiguous for screen-reader and keyboard users. Keep one \`h1()\` for the page's main heading and use \`h2()\`–\`h6()\` for subsections. \`fia-analyzer\` enforces this across nested elements and imported helpers (treating \`Show(cond, { then, else })\`, \`Match()\`, \`if/else\`, \`switch\`, and ternaries as mutually exclusive branches), and \`fia/a11y\` checks exposed headings on the rendered page. Turn best-practice rules off with \`bestPractices: false\`.

\`\`\`ts
main(() => {
  h1("Invoices");
  h2("Due");
  h2("Paid");
});
\`\`\`

### W236

**An element has a role it can't have.** The role replaces what the element is, and some replacements make no sense: a \`main\` with \`role: "button"\` hides the page's content behind a control. [ARIA in HTML](https://www.w3.org/TR/html-aria/) lists the roles each element may have. Remove the role, or put it on a \`div\`, or use the element made for it.

Also reported: \`role: "directory"\`, which ARIA has withdrawn (use \`list\`), and \`role: "none"\` or \`"presentation"\` on something that takes focus, where browsers ignore it.

\`\`\`ts
declare function save(): void; // @hide
div({ role: "group", ariaLabel: "Formatting" }, () => { button("Bold", save); });
button("Dark mode", { role: "switch", ariaChecked: true }, save); // a button may be a switch
\`\`\`

### W237

**A name on an element that can't have one** (WCAG 4.1.2). Screen readers read a plain \`div\`, \`span\` or \`p\` by its text, and may ignore its \`ariaLabel\`. Put the words in the text, or give the element a role that has a name:

\`\`\`ts
span({ role: "img", ariaLabel: "4 out of 5 stars" }, () => span("★★★★☆"));
div({ role: "group", ariaLabel: "Text size" }, () => { button("A", () => {}); });
\`\`\`

### W238

**An ARIA attribute the element's role doesn't support** (WCAG 4.1.2), so screen readers ignore it. Usually it is on the wrong element: \`ariaExpanded\` goes on the button that opens a panel, not on the panel, and \`ariaSelected\` belongs to a \`tab\` or \`option\`, while a toggle button has \`ariaPressed\`. Native checkboxes and radio buttons say themselves whether they are checked, so they take \`checked\` instead of \`ariaChecked\`.

\`\`\`ts
const open = $(Mut(false)); // @hide
button("Filters", { ariaExpanded: open, ariaControls: "filters", onclick: () => { open.value = !open.value; } });
Show(open, () => div({ id: "filters" }, () => p("…")));
button("Bold", { ariaPressed: true, onclick: () => {} });
\`\`\`

### W239

**A role outside the one it belongs to** (WCAG 1.3.1). A \`tab\` means something only in a \`tablist\`, an \`option\` in a \`listbox\`, a \`row\` in a table or grid. Plain elements may be in between, but nothing with a role of its own:

\`\`\`ts
declare function show(tab: string): void; // @hide
declare function moveWithArrows(e: KeyboardEvent): void; // @hide
div({ role: "tablist", ariaLabel: "Account", onkeydown: moveWithArrows }, () => {
  button("Profile", { role: "tab", ariaSelected: true }, () => show("profile"));
  button("Billing", { role: "tab", ariaSelected: false }, () => show("billing"));
});
\`\`\`

A tab list also handles the arrow keys ([W248](#w248)).

### W240

**A role without the parts it is made of** (WCAG 1.3.1). A \`menu\` has menu items, a \`tablist\` has tabs and a \`listbox\` has options; without them a screen reader announces an empty widget. A plain button in a menu is reported too, because it can't be reached the way menu items are. Give the items their role, or drop the role around them: a list of links needs no \`menu\`.

\`\`\`ts
nav({ ariaLabel: "Main" }, () => {
  ul(() => { li(() => a("/docs", "Docs")); });
});
\`\`\`

### W241

**A label that labels nothing** (WCAG 1.3.1). Clicking it does nothing, and the field next to it has no name. Put the control inside the label, or point the label at its id. A label can't name a custom widget: give that an \`ariaLabelledBy\` instead, and use a \`span\` for its text.

\`\`\`ts
label("Email", { htmlFor: "work-email" });
input({ id: "work-email", type: "email", autocomplete: "email" });
\`\`\`

### W242

**A link that goes nowhere.** \`href: "#"\` jumps to the top of the page and a \`javascript:\` address isn't a place, but screen readers still announce a link, and people try to open it in a new tab. Use \`button()\` for an action, and \`"#top"\` when the top of the page is really meant.

A link to a place in the page, such as \`"#content"\`, needs an element with that id. \`fia-analyzer\` checks this when the page's \`body()\` is in the source, except in an app that reads the hash itself (\`location.hash\`, \`hashchange\`, \`popstate\` or \`navigation\`), where \`#about\` may be a route. The audit checks the link people get to first with Tab, which is where a "Skip to content" link goes:

\`\`\`ts
declare function openHelp(): void; // @hide
button("Help", openHelp);
a("#top", "Back to top");
a("#content", "Skip to content");
main({ id: "content" }, () => h1("Orders"));
\`\`\`

### W243

**Two landmarks people can't tell apart.** Screen readers list a page's landmarks, so two \`nav\` elements with no name are announced alike. Name each one after what it holds, without the word "navigation", and keep a single \`main\`, page \`header\` and page \`footer\`:

\`\`\`ts
nav({ ariaLabel: "Main" }, () => a("/docs", "Docs"));
nav({ ariaLabel: "Breadcrumb" }, () => a("/", "Home"));
\`\`\`

### W244

**Something happens only on hover** (WCAG 2.1.1). A keyboard doesn't hover, and neither does a finger. Do the same on focus, or when a button is pressed. A hover that only changes colours, or that a click or key does too, isn't reported.

\`\`\`ts
const tip = $(Mut(false));
button("Password rules", {
  onmouseenter: () => { tip.value = true; },
  onfocus: () => { tip.value = true; },
  onmouseleave: () => { tip.value = false; },
  onblur: () => { tip.value = false; },
});
\`\`\`

### W245

**Something happens as soon as the pointer goes down** (WCAG 2.5.2). People who touch the wrong thing slide off it before they let go, and \`click\` respects that; \`mousedown\`, \`pointerdown\` and \`touchstart\` don't. Use \`onclick\`. A pressed look that ends on release is fine, and so is a \`mousedown\` that only calls \`preventDefault()\` to keep focus in a field:

\`\`\`ts
declare function pick(): void; // @hide
button("Rome", { onmousedown: (e) => e.preventDefault(), onclick: pick });
\`\`\`

### W246

**A shortcut is one character and works on the whole page** (WCAG 2.1.4). People who control their computer by voice say words, and each letter sets off a shortcut. Ask for Ctrl, Alt or ⌘ with the key, or let people turn it off:

\`\`\`ts
declare function openSearch(): void; // @hide
const shortcuts = $(Mut(true)); // a setting people can change
document.addEventListener("keydown", (e) => {
  if (e.key === "k" && (e.ctrlKey || e.metaKey)) openSearch();
  if (shortcuts.value && e.key === "/") openSearch();
});
\`\`\`

A key that works only while something has focus, in an \`onkeydown\` on that element, is fine.

### W247

**Dragging is the only way to do something** (WCAG 2.5.7). Many people can't hold a button and move at the same time. Keep the drag, and add buttons that make the same change:

\`\`\`ts
declare const tasks: readonly { id: string; title: string }[]; // @hide
declare function move(id: string, to: number): void; // @hide
ul(() => {
  Each(tasks, (task, i) => {
    li({ draggable: true, ondragover: (e) => e.preventDefault(), ondrop: (e) => move(e.dataTransfer?.getData("text") ?? "", i) }, () => {
      span(task.title);
      button("Move up", { ariaLabel: \`Move up: \${task.title}\`, onclick: () => move(task.id, i - 1) });
      button("Move down", { ariaLabel: \`Move down: \${task.title}\`, onclick: () => move(task.id, i + 1) });
    });
  });
});
\`\`\`

For a file drop zone, add \`input({ type: "file" })\` that passes its files to the same function. For a splitter or a slider, handle the arrow keys, or use \`input({ type: "range" })\`.

### W248

**A custom widget doesn't have its keys.** A role tells people how something works: in a \`tablist\`, \`listbox\`, \`menu\`, \`radiogroup\`, \`tree\` or \`grid\` the arrow keys move between items, in a \`slider\` or \`spinbutton\` they change the value, and in a \`combobox\` Down moves into the list. The keys are those of the [ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/). \`fia-analyzer\` presses each one on what can have focus in the widget and reports those that do nothing:

\`\`\`ts
const sizes = ["S", "M", "L"] as const;
const size = $(Mut(0));
div({
  role: "slider", tabIndex: 0, ariaLabel: "Size",
  ariaValueNow: size, ariaValueMin: 0, ariaValueMax: 2, ariaValueText: $(() => sizes[size.value] ?? ""),
  onkeydown: (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") size.value = Math.min(2, size.value + 1);
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") size.value = Math.max(0, size.value - 1);
  },
});
\`\`\`

Often a simpler element is right: buttons with \`ariaPressed\` in a \`role: "group"\` instead of tabs, \`select\` instead of a \`listbox\`, radio inputs instead of a \`radiogroup\`. The [tabs example](examples.md#tabs) shows a complete tab list.

### W249

**The words a quick fix wrote are still there.** Where only you know what to say, a quick fix writes something like \`"Say what it does"\` with the cursor on it. Left in place, people would see it or hear it as the real name (WCAG 2.4.6, and 1.1.1 for alt text). Replace it with your own words:

\`\`\`ts
button({ ariaLabel: "Say what it does", onclick: () => {} }, () => span("×", { ariaHidden: true })); // ❌ W249: the quick fix's words
button({ ariaLabel: "Close", onclick: () => {} }, () => span("×", { ariaHidden: true })); // ✅
\`\`\`

It also reports the empty click handler that the fix for [W112](#w112) writes. The reason in an [\`@fia-allow\`](#w122) comment is reported as W122.

### W250

**Content outside every landmark** (best practice, WCAG 1.3.1). Landmarks are the parts of a page that \`main()\`, \`header()\`, \`nav()\`, \`aside()\` and \`footer()\` make, and \`section()\` or \`form()\` when it has a name. Many screen-reader users move from one to the next, so they can miss what is in none of them. Put it in the part it belongs to:

\`\`\`ts
body(() => {
  main(() => h1("Orders"));
  p("© Acme"); // ❌ W250: in no landmark
});
\`\`\`

\`\`\`ts
body(() => {
  main(() => h1("Orders"));
  footer(() => p("© Acme"));
});
\`\`\`

Some content is fine outside: a "Skip to content" link before \`main()\`, dialogs, menus and tooltips, and messages that are announced by themselves (\`role: "status"\`, \`ariaLive\`, \`output()\`). \`fia-analyzer\` reports only content that is certainly outside, on a page whose \`body()\` is in the source, so a component on its own is never reported for where it might end up. A page with no \`main()\` at all gets [W231](#w231) instead.

### W251

**Alt text repeats the text next to it** (best practice, WCAG 1.1.1). In a link or button that shows an image and its name, or a figure whose caption is the same as its \`alt\`, screen readers say the words twice. Next to its name, the image is decoration: give it an empty \`alt\`. In a figure, say what the image shows, which the caption doesn't:

\`\`\`ts
a({ href: "/home" }, () => {
  img({ src: "/house.svg", alt: "Home" }); // ❌ W251: "Home" twice
  span("Home");
});
\`\`\`

\`\`\`ts
a({ href: "/home" }, () => {
  img({ src: "/house.svg", alt: "" });
  span("Home");
});
figure(() => {
  img({ src: "/team.jpg", alt: "Six people on a roof, with Athens behind them" });
  figcaption("Our team");
});
\`\`\`

### W252

**A box that scrolls has nothing in it that takes focus** (WCAG 2.1.1). A mouse can scroll it, but not every browser lets a keyboard get to it, so some people can't read the rest. Let it take focus, and give it a role and a name so screen readers can say what it is:

\`\`\`ts
div({ style: { overflow: "auto", height: "200px" } }, () => p("Terms and conditions...")); // ❌ W252: no way in with a keyboard
div({ tabIndex: 0, role: "group", ariaLabel: "Terms", style: { overflow: "auto", height: "200px" } }, () => p("Terms and conditions...")); // ✅
\`\`\`

A box with a link, a button or a field in it passes: focus moves into it, and it scrolls. \`fia-analyzer\` reports a box whose own \`style\` has both a height and an \`overflow\` of \`auto\` or \`scroll\`. The audit measures the page and reports only boxes with something to scroll, so what it finds can depend on the size of the window.

### W253

**A control turns something on and off, and doesn't say which it is** (WCAG 4.1.2). People who see the page see the panel open or the button change colour. A screen reader says only what the button tells it. Pass the same signal to the attribute that fits:

- \`ariaExpanded\` when the button shows and hides something
- \`ariaPressed\` when it is a setting that is on or off
- \`ariaChecked\` for \`role: "switch"\`

\`\`\`ts
const open = $(Mut(false));
button("Filters", () => { open.value = !open.value; }); // ❌ W253: open or closed?
Show(open, () => p("Filters"));
\`\`\`

\`\`\`ts
const open = $(Mut(false));
button("Filters", { ariaExpanded: open, onclick: () => { open.value = !open.value; } });
Show(open, () => p("Filters"));
\`\`\`

It is also reported when the attribute is there but never changes, or says the opposite of what is shown. A button whose name says what it does next ("Show filters", then "Hide filters") needs no attribute.

### W254

**ARIA says the opposite of what the element does** (WCAG 4.1.2). ARIA changes what screen readers say and nothing else. A button with \`ariaDisabled: true\` is announced as disabled and still works when it is pressed, so its handler must return early. And \`required: true\` with \`ariaRequired: "false"\` says two things at once: leave the ARIA attribute out, because the native one says it already.

\`\`\`ts
declare function pay(): void; // @hide
const ready = $(Mut(false));
button("Pay", { disabled: $(() => !ready.value), onclick: pay }); // can't be pressed, or reached with Tab
button("Pay", { // can be reached, so people can find out why it doesn't work yet
  ariaDisabled: $(() => !ready.value),
  onclick: () => { if (ready.value) pay(); },
});
\`\`\`

### W255

**A button is gone once it is pressed, and focus with it** (WCAG 2.4.3). When the element that has focus leaves the page, focus goes back to the page itself. People who use a keyboard or a screen reader lose their place and may have to start from the top. Move focus to what takes the button's place:

\`\`\`ts
const editing = $(Mut(false));
Show(editing, {
  then: () => {
    label("Name", { htmlFor: "name" });
    const field = input({ id: "name", type: "text", autocomplete: "name" });
    queueMicrotask(() => field.focus());
  },
  else: () => { button("Edit", () => { editing.value = true; }); },
});
\`\`\`

When something closes, focus belongs on what opened it. A \`dialog()\` opened with \`showModal()\` does that by itself.

### W256

**A dialog opens without what \`showModal()\` does** (WCAG 2.4.3). \`role: "dialog"\` with \`ariaModal: "true"\` only says that it is a modal dialog. Focus stays on the page behind it, and Escape does nothing, until you write both. The \`open\` attribute of a \`dialog()\` has the same gap. \`showModal()\` moves focus in, keeps it there, closes on Escape, and gives focus back:

\`\`\`ts
const sure = dialog({ ariaLabelledBy: "sure" }, () => {
  h2("Delete the file?", { id: "sure" });
  button("Cancel", () => { sure.close(); });
});
button("Delete", () => { sure.showModal(); });
\`\`\`

### W257

**A field and its error don't know of each other** (WCAG 3.3.1). Someone who tabs back to a field hears its label and whether it is wrong, and nothing else on the page. Two attributes tell them the rest: \`ariaInvalid\` says that it is wrong, and \`ariaDescribedBy\` reads the error out with the field.

\`\`\`ts
const failed = $(Mut(false));
label("Email", { htmlFor: "email" });
input({ id: "email", type: "email", autocomplete: "email", ariaInvalid: failed, ariaDescribedBy: $(() => (failed.value ? "email-error" : undefined)) });
Show(failed, () => p("Enter an email like ana@example.org", { id: "email-error", role: "alert" }));
\`\`\`

### W258

**A message comes up and nothing reads it out** (WCAG 4.1.3). "Saved", "12 results" and "Name is required" are for people to notice without going to look for them. Screen readers read out changes inside an element with \`role: "status"\`, or \`role: "alert"\` for something urgent, and it must be on the page before its text is. So render it always, and put the \`Show\` inside:

\`\`\`ts
declare function save(): Promise<void>; // @hide
const saved = $(Mut(false));
button("Save", async () => { await save(); saved.value = true; });
div({ role: "status" }, () => { Show(saved, () => p("Saved")); });
\`\`\`

It is reported for a message that is only text and comes up after a form is sent, or after something was waited for, and for a \`status\` that is added together with its text. It isn't reported when the component moves focus, because people then hear what focus lands on.

### W259

**Tab doesn't leave an element** (WCAG 2.1.2). Tab is how people who use a keyboard move on. A handler that calls \`preventDefault()\` on it, to indent code for example, keeps them there. Let Escape give Tab back, and say so next to the field:

\`\`\`ts
const code = $(Mut(""));
const indents = $(Mut(true));
label("Code", { htmlFor: "code" });
textarea({
  id: "code", ariaDescribedBy: "code-help",
  onfocus: () => { indents.value = true; },
  onkeydown: (e) => {
    if (e.key === "Escape") indents.value = false;
    if (e.key === "Tab" && indents.value) { e.preventDefault(); code.value += "  "; }
  },
});
p("Tab indents. Press Escape, then Tab, to move on.", { id: "code-help" });
\`\`\`

A handler that moves focus itself, like one that keeps it inside a dialog, isn't reported.

### W260

**A timer leaves the page, or takes a control away** (WCAG 2.2.1). People who read with a screen reader, type with one hand or were called away need more time than you do. When the page reloads or goes elsewhere after five minutes, their work is gone. When "Undo" is there for five seconds, they never reach it. Leave a message with a control in it until people close it, and let them ask for more time:

\`\`\`ts
const asks = $(Mut(false));
const leave = () => { location.href = "/signed-out"; };
let timer = setTimeout(leave, 20 * 60_000);
setTimeout(() => { asks.value = true; }, 18 * 60_000);
div({ role: "alert" }, () => {
  Show(asks, () => p("You will be signed out in 2 minutes."));
});
button("Stay signed in", () => { clearTimeout(timer); timer = setTimeout(leave, 20 * 60_000); asks.value = false; });
\`\`\`

A timer that something else than \`onCleanup\` can clear isn't reported, nor one of 20 hours or more, nor a redirect in less than a second.

### W261

**Something moves by itself and can't be stopped** (WCAG 2.2.2). Slides that change every few seconds, blinking text and a video in a loop pull the eyes away from what people try to read, and some can't read on at all. Give them a button that pauses it:

\`\`\`ts
const slide = $(Mut(0));
const paused = $(Mut(false));
const timer = setInterval(() => { if (!paused.value) slide.value = (slide.value + 1) % 3; }, 6000);
onCleanup(() => clearInterval(timer));
button("Pause", { ariaPressed: paused, onclick: () => { paused.value = !paused.value; } });
p($(() => \`Slide \${slide.value + 1} of 3\`));
\`\`\`

A \`video()\` that starts by itself and loops needs \`controls: true\`, or a button that calls \`pause()\`.

The same goes for a CSS animation of text that never ends. Give it a number of times to run, turn it off under \`@media (prefers-reduced-motion: reduce)\`, or let a button set \`animation-play-state: paused\`.

### W262

**Only two fingers can do it** (WCAG 2.5.1). A pinch or a two-finger turn is impossible with a mouse, a head pointer or one finger. Keep the gesture, and add buttons that make the same change:

\`\`\`ts
const zoom = $(Mut(1));
div({
  role: "img", ariaLabel: "Map of the centre",
  ontouchmove: (e) => { if (e.touches.length === 2) zoom.value = Math.abs(e.touches[0]!.clientX - e.touches[1]!.clientX) / 100; },
});
button("Zoom in", () => { zoom.value += 0.5; });
button("Zoom out", () => { zoom.value -= 0.5; });
\`\`\`

### W263

**A field leaves the page, or sends the form, on focus or change** (WCAG 3.2.1 and 3.2.2). In a closed \`select()\`, arrow keys change the choice at each press on some systems, so people who use a keyboard end up at the first country in the list. On focus it is worse: they can't Tab past the field. Let the field hold the choice, and a button act on it:

\`\`\`ts
const country = $(Mut("/gr"));
label("Country", { htmlFor: "country" });
select({ id: "country", onchange: (e) => { country.value = e.currentTarget.value; } }, () => {
  option("Greece", { value: "/gr" });
  option("France", { value: "/fr" });
});
button("Go", () => { location.href = country.value; });
\`\`\`

A form whose \`onsubmit\` calls \`preventDefault()\` saves without leaving the page, so sending it on a change isn't reported.

### W264

**A password can't be pasted or filled in** (WCAG 3.3.8). Remembering a password and typing it without a mistake is a memory test, and many people can't pass it. Password managers do it for them, unless \`onpaste\` stops them or \`autocomplete: "off"\` asks them to stay away. Name what the field wants instead:

\`\`\`ts
label("Password", { htmlFor: "password" });
input({ id: "password", type: "password", autocomplete: "current-password" });
\`\`\`

Use \`"new-password"\` where people choose one, which makes the manager offer a strong one.

### W265

**Something shown on hover is in the way, or out of reach** (WCAG 1.4.13). People who zoom in see a small part of the page, and a tooltip may cover all of it. They must be able to close it with Escape, without moving the pointer, and to move the pointer onto it to read it. Put the handlers around both the control and what it shows:

\`\`\`ts
declare function pay(): void; // @hide
const tip = $(Mut(false));
const show = () => { tip.value = true; };
const hide = () => { tip.value = false; };
div({ onmouseenter: show, onmouseleave: hide }, () => {
  button("Total", {
    ariaDescribedBy: "vat", onclick: pay, onfocus: show, onblur: hide,
    onkeydown: (e) => { if (e.key === "Escape") hide(); },
  });
  div({ id: "vat", role: "tooltip", hidden: $(() => !tip.value), textContent: "With 24% VAT" });
});
\`\`\`

With \`popover: "auto"\`, the browser closes it on Escape.

### W266

**Only a pointer shows this** (WCAG 2.1.1). A menu or a row of buttons that appears on \`:hover\` isn't there for people who use a keyboard, a screen reader or a touch screen. With \`opacity: 0\` it is worse: Tab gets to buttons nobody sees. Show it on focus too:

\`\`\`css
.menu:hover .links,
.menu:focus-within .links { display: block; }
\`\`\`

Something in or around it must take focus for \`:focus-within\` to work. A button with \`ariaExpanded\` that opens the menu works for everyone, on touch screens too:

\`\`\`ts
const open = $(Mut(false));
button("Products", { ariaExpanded: open, onclick: () => { open.value = !open.value; } });
ul({ hidden: $(() => !open.value) }, () => { li(() => a("/shoes", "Shoes")); });
\`\`\`

### W267

**People can't see where a field is** (WCAG 1.4.11). A pale border on a pale background leaves nothing to aim at. The border must have 3:1 against what is inside or around it, or the field's own background must have that against the page. On white, \`#949494\` is the lightest gray that does.

\`\`\`ts
label("City", { htmlFor: "city" });
input({ id: "city", type: "text", style: { border: "1px solid #767676", backgroundColor: "#ffffff" } });
\`\`\`

A border only at the bottom is fine when it has the contrast, and so is a shadow. Disabled fields are exempt.

### W268

**Only its color tells a link from the text around it** (WCAG 1.4.1). About one man in twelve doesn't see colors well, and in bright sun nobody does. Keep the underline that browsers draw:

\`\`\`ts
p(() => {
  span("By signing up you agree to the ");
  a("/terms", "terms", { style: { color: "#1a5fb4" } }); // underlined
});
\`\`\`

Without one, the link's color must have 3:1 against the text's, and the underline must come back on \`:hover\` and \`:focus-visible\`. A bold link or one with a border passes, and links in a \`nav\` aren't checked: their place says what they are.

### W269

**Zooming in doesn't make this text larger** (WCAG 1.4.4). A size such as \`4vw\` depends on the window alone, and zooming doesn't change the window. Add a part that grows with the text size:

\`\`\`css
h1 { font-size: calc(1rem + 3vw); }
h2 { font-size: clamp(1.25rem, 1rem + 2vw, 2.5rem); }
\`\`\`

### W270

**This is wider than a small screen** (WCAG 1.4.10). At 400% zoom a page is 320 pixels wide, as on a small phone. A fixed width beyond that makes people scroll sideways and back for every line they read. Set the most it may be, not what it is:

\`\`\`ts
div({ style: { maxWidth: "900px" } }, () => { p("Takes the room there is, up to 900 pixels."); });
\`\`\`

Or set the width only where there is room for it, in \`@media (min-width: 900px)\`. Tables, pictures and code may be wider: put them in a box of their own with \`overflow-x: auto\`.

### W271

**Text is cut off when it takes more room** (WCAG 1.4.12). People set wider letter, word and line spacing to be able to read, and on a small screen text takes more lines. With a fixed height and \`overflow: hidden\`, what doesn't fit is gone. Give it a \`min-height\` instead, and let it grow:

\`\`\`ts
p("Orders placed before noon are sent the same day.", { style: { minHeight: "3rem" } });
\`\`\`

\`fia-analyzer\` estimates the room the text needs at 320 pixels with that spacing. One line that ends in an ellipsis isn't reported: make sure the whole text is somewhere people can get to.

### W272

**This flashes more than three times a second** (WCAG 2.3.1). Flashing light can cause seizures in people with photosensitive epilepsy, and it takes only a moment. \`prefers-reduced-motion\` is no excuse here, as people can be hurt before they set it. Fade slowly, or change once:

\`\`\`css
.sale { animation: glow 3s 3; }
@keyframes glow { 50% { background: #fff3c4; } }
\`\`\`

### W273

**Tab goes through these controls in another order than people see** (WCAG 2.4.3). \`flex-direction: row-reverse\` and \`order\` move things on the screen only. Tab and screen readers keep to the source, so focus jumps right, then left, then right again. Write them in the order people see:

\`\`\`ts
declare function back(): void; // @hide
declare function next(): void; // @hide
div({ style: { display: "flex", justifyContent: "end", gap: "0.5rem" } }, () => {
  button("Back", back);
  button("Next", next);
});
\`\`\`

### W274

**A bar covers what has focus** (WCAG 2.4.11). When people Tab back up a page, the browser scrolls just far enough to show the control, and a \`header\` with \`position: sticky\` or \`fixed\` is then on top of it. Tell the browser how much room the bar takes:

\`\`\`css
html { scroll-padding-top: 5rem; }
\`\`\`

For a bar at the bottom, set \`scroll-padding-bottom\`.

### W275

**This is too small to press** (WCAG 2.5.8). People with shaking hands, large fingers or a bumpy ride miss a target of 16 pixels. Make it at least 24 by 24. Padding counts, so an icon can stay small:

\`\`\`ts
declare function close(): void; // @hide
button({ ariaLabel: "Close", style: { padding: "0.5rem" }, onclick: close }, () => {
  svg({ ariaHidden: true, width: 16, height: 16 });
});
\`\`\`

A smaller one passes when it has enough room around it: a circle of 24 pixels on its middle must not touch another target. Links in a line of text are exempt, and so is a checkbox in a \`label\`, which people can press as well.

## To review {#review}

These codes are questions, not errors. Correct code can have any of them, so no tool can say they are wrong, and only a person can tell whether they help. [\`fia-analyzer\`](guide/type-safety.md#review) prints them as \`review\` and never fails on them. When the answer is that it's fine as it is, say why in a comment on the line above, and the question is gone: \`// @fia-allow W281: this drawing is only decoration\`.

### W276

**A link says only "click here" or "read more"** (WCAG 2.4.4). Screen reader users often go through a list of a page's links, where the text around them is missing. Say where the link goes:

\`\`\`ts
a("/pricing", "Click here"); // ❌ W276: for what?
\`\`\`

\`\`\`ts
a("/pricing", "See the prices"); // ✅
\`\`\`

When the design needs a short link, \`ariaLabel: "Read more about prices"\` gives it a longer name. Keep the words people see in it ([W233](#w233)).

### W277

**Several controls have the same name and do different things** (WCAG 2.4.6 and 2.4.4). In a list where every row has a "Delete" button, someone who can't see the row hears "Delete, Delete, Delete", and someone who says "click Delete" gets ten answers. Put the item in the name:

\`\`\`ts
declare const files: readonly { id: string; name: string }[]; // @hide
declare function remove(id: string): void; // @hide
ul(() => {
  Each(files, (file) => li(() => {
    span(file.name);
    button("Delete", { ariaLabel: \`Delete \${file.name}\`, onclick: () => remove(file.id) });
  }));
});
\`\`\`

A group with the item's name around the controls does the same: \`div({ role: "group", ariaLabel: file.name }, ...)\`. The code also asks about two links with one name and different addresses, and about two frames with one title.

### W278

**A name says nothing** (WCAG 2.4.6). A button called "×" is read as "multiplication sign", an emoji by its official name, and an icon font's \`delete_forever\` as those words. "Button" or "Label" says only what the role says already. Give it a name that says what it does:

\`\`\`ts
declare function close(): void; // @hide
button("×", { ariaLabel: "Close", onclick: close });
\`\`\`

### W279

**Words are in another language than the page** (WCAG 3.1.2). A screen reader reads Greek with an English voice as noise, or skips it. Say which language it is:

\`\`\`ts
html({ lang: "en" }, () => {
  head(() => title("Languages | Acme"));
  body(() => main(() => {
    h1("Languages");
    a("/el", "Ελληνικά", { lang: "el" });
  }));
});
\`\`\`

The letters give it away, so it is asked only where the two languages use different scripts. A proper name can stay as it is.

### W280

**Alt text may not say what the image shows** (WCAG 1.1.1). It is asked when:

- it starts with "image of" or "picture of", which screen readers say themselves
- it is longer than 150 characters, which is read in one go, with no way to stop and go back
- every image of a list has the same one
- two different images have the same one

\`\`\`ts
img({ src: "/team.jpg", alt: "The team on a hike in Pelion" });
\`\`\`

### W281

**A picture, sound or video may have no alternative** (WCAG 1.1.1, 1.2.1 and 1.2.2). It is asked about:

- a \`canvas()\` with no name and nothing in it. If it shows something, say what. If it is decoration, add \`ariaHidden: true\`.
- \`audio()\` with controls, and nothing called a transcript near it
- a \`video()\` that starts muted, but whose controls turn the sound on, with no captions
- a caption \`track()\` that doesn't say its language in \`srclang\`

\`\`\`ts
canvas({ role: "img", ariaLabel: "Sales by month: they doubled from May to June" });
audio({ src: "/episode-1.mp3", controls: true });
a("/episode-1.txt", "Transcript of episode 1");
\`\`\`

### W282

**Text looks like a heading, a list or paragraphs, and isn't one** (WCAG 1.3.1). Large bold text, lines that start with "•" and two \`br()\`s in a row show structure only to people who see it. Screen reader users move by headings, and hear how long a list is. Use the elements:

\`\`\`ts
h2("Why Acme");
ul(() => {
  li("Fast");
  li("Small");
});
p("One paragraph.");
p("And another.");
\`\`\`

### W283

**A group of choices doesn't say what they are for** (WCAG 1.3.1). "Basic, radio button, 1 of 2" leaves out the question. Put the choices in a \`fieldset()\` that starts with a \`legend()\`:

\`\`\`ts
fieldset(() => {
  legend("Which plan?");
  for (const plan of ["Basic", "Pro"]) {
    label(() => { input({ type: "radio", name: "plan", value: plan }); span(plan); });
  }
});
\`\`\`

A \`fieldset()\` with no \`legend()\` is asked about too, unless it has \`disabled\`, which people use to turn off a whole form.

### W284

**A field and its label say different things** (WCAG 3.3.2 and 2.5.3). It is asked when:

- the label has a star or "(required)", and the field has no \`required\` or \`ariaRequired\`
- the field's \`ariaLabel\` leaves out the label people see
- a field has two labels: some screen readers read only one

\`\`\`ts
label("Name *", { htmlFor: "full-name" });
input({ id: "full-name", type: "text", autocomplete: "name", required: true });
\`\`\`

### W285

**A field asks for something about a person, and doesn't tell browsers so** (WCAG 1.3.5). With \`autocomplete\`, browsers fill it in, which matters most to people for whom typing or remembering is hard. It applies to fields about the person who fills them in, not to a friend's email address:

\`\`\`ts
label("Email", { htmlFor: "your-email" });
input({ id: "your-email", type: "email", autocomplete: "email" });
\`\`\`

### W286

**Instructions take seeing the page** (WCAG 1.3.3). "Press the green button on the right" means nothing to someone who hears the page, and little to someone who doesn't see green. Name the thing too:

\`\`\`ts
p("Press Save, the green button on the right.");
\`\`\`

### W287

**Tab stops at plain text** (WCAG 2.4.3). Screen readers read text without \`tabIndex\`, so the stop only gives people who use a keyboard one more key to press. Leave it out:

\`\`\`ts
p("Orders are sent within two days.");
\`\`\`

A box that scrolls needs one ([W252](#w252)), and so does a custom widget. For an element that a script gives focus, use \`tabIndex: -1\`.

### W288

**A message is gone after a few seconds** (WCAG 2.2.1). People who read slowly, or who see only a part of the screen because they zoom in, may miss it. If it matters, leave it there until people close it, or until the next message:

\`\`\`ts
const saved = $(Mut(false)); // @hide
div({ role: "status" }, () => {
  Show(saved, () => p("Your changes are saved."));
});
\`\`\`

### W289

**The page's title fits any page** (WCAG 2.4.2). The title is how people find a tab, and the first thing a screen reader says. "Home" or "My app" doesn't tell pages or sites apart. Say the page, then the site:

\`\`\`ts
head(() => title("Prices | Acme"));
\`\`\`
`;var xs=`# What is caught, measured

How many mistakes do TypeScript and [\`fia-analyzer\`](guide/type-safety.md#fia-check) catch before your app runs, and how many get past them? For each release we plant mistakes in working apps and count.

## Results {#results}

<!-- numbers: written by \`bun run measure\` -->

Fia 0.24.0, TypeScript 7.0.2, measured on 2027-01-02.

**605 mistakes planted. 204 didn't compile, \`fia-analyzer\` reported 146 more, and 212 broke the app with no warning.** So 62% of the mistakes that break an app were caught before it ran. Of the ones that compile, \`fia-analyzer\` caught 40%.

How many of each kind TypeScript rejected, \`fia-analyzer\` reported, and both missed:

| Mistake | TypeScript | \`fia-analyzer\` | Missed | No effect |
|---|---|---|---|---|
| A line is left out | 10 | 25 | 52 | 4 |
| A prop or option is left out | 25 | 17 | 32 | 8 |
| The last argument is left out | 17 | 7 | 11 | 1 |
| A string has a typo | 54 | 6 | 43 | 6 |
| A \`div\` stands where another element belongs | 16 | 19 | 3 | 12 |
| A value is read once instead of bound: \`x\` for \`$(() => x)\` | 0 | 15 | 0 | 1 |
| A signal's value is passed instead of the signal: \`x.value\` for \`x\` | 2 | 2 | 1 | 0 |
| A signal is read without tracking: \`peek()\` for \`value\` | 0 | 0 | 6 | 3 |
| State that changes isn't declared mutable | 16 | 0 | 0 | 0 |
| A changed copy isn't assigned: \`x.filter(…)\` for \`x = x.filter(…)\` | 0 | 0 | 4 | 1 |
| A function is called where it should be passed: \`f()\` for \`() => f()\` | 17 | 0 | 1 | 0 |
| An element or effect is created in a timer | 0 | 49 | 0 | 0 |
| \`=\` stands where \`===\` belongs | 21 | 6 | 1 | 0 |
| A comparison, condition, number or boolean is wrong | 26 | 0 | 58 | 7 |
| All | 204 | 146 | 212 | 43 |

Of the 212 missed, Fia noticed 6 itself once the app ran, with \`fia/dev\` or the accessibility audit. The other 206 showed only in the app's own tests.

For 5 of the mistakes reported, nothing went wrong when the app ran. The codes reported there: W114, W258.

\`fia-analyzer\` on apps that work:

| App | Files | Lines | Problems reported | Calls it couldn't follow | Time |
|---|---|---|---|---|---|
| The docs site, with its demos | 49 | 3,670 | 0 | 2 | 4.1 s |
| The examples and the playground | 8 | 675 | 0 | 0 | 0.9 s |
| The starter template | 2 | 101 | 0 | 0 | 0.4 s |

Times are for one check from nothing, on AMD Ryzen 7 6800H with Radeon Graphics.

In the six small apps, before any mistake was planted, nothing was reported either.

<!-- /numbers -->

Every mistake planted, with its line and what happened, is in the [results files](https://github.com/o-sofos/fia/tree/main/evals/numbers), one per release.

## How it is measured {#how}

We start from six small apps that work: a todo list, a signup form, an async search, a settings panel, an inbox and a tab widget. A script makes one mistake at a time, at every place in the code where that kind of mistake fits. Nothing is picked by hand, and the kinds were chosen before we saw any result.

Each changed app then goes through the same steps:

1. **TypeScript** checks it, in strict mode. An error that is only about an unused name doesn't count.
2. **\`fia-analyzer\`** checks it, with its default settings.
3. **The app runs.** Its tests try every feature, and its page opens with [\`fia/dev\`](guide/debugging.md) and the [accessibility audit](guide/accessibility.md) watching. If a test fails or either of them warns, the mistake broke the app.

A mistake that breaks the app without a word from step 1 or 2 is **missed**. One that changes nothing the tests can see has **no effect**, and counts neither way.

## What the numbers don't say {#limits}

- **Many misses can't be caught this way.** "Archvie" on a button, \`<\` where the task needs \`<=\`, or a missing **Reset** button are only wrong if you know what the app is for. Your [tests](guide/testing.md) are what catches those.
- **The share depends on the mix.** Every place counts once, so a kind of mistake with many places weighs more. People and agents make some of these mistakes far more often than others. Compare one row across releases rather than the totals.
- **The apps are small, and ours.** A large app has more code the analyzer can't follow. It says which calls those are [each time it runs](guide/type-safety.md#fia-check-coverage).
- **The apps that work are ours too**, and we fix or explain whatever the analyzer reports in them. Finding nothing there shows that real code can pass, not that a wrong report is impossible. If you get one, please [open an issue](https://github.com/o-sofos/fia/issues).

## Run it yourself {#run}

In a clone of the [repository](https://github.com/o-sofos/fia):

\`\`\`bash
bun install
bun run measure                 # the code you have checked out
bun run measure --ref v0.18.2   # a release
\`\`\`

It takes about a minute. The kinds of mistakes are in [\`evals/mistakes.ts\`](https://github.com/o-sofos/fia/blob/main/evals/mistakes.ts).
`;var Ss=`# Testing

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

GlobalRegistrator.register({ url: "http://localhost/" });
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
    button("Add one", () => count.value++);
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

## Requests

[\`fetchJson\` and \`fetchOk\`](type-safety.md#requests) call the global \`fetch\` with a \`Request\`. Replace it in a test, and answer each address with a \`Response\`, an error status included. Put the real one back afterwards. The page needs an address for \`"/api/me"\` to mean something: without the \`url\` in the [setup](#setup), happy-dom's is \`about:blank\`, and every such request is an \`"invalid-request"\`:

\`\`\`ts
import { Match, div, fetchJson, p, resource } from "fia";
import { render } from "fia/testing";
declare function test(name: string, fn: () => void | Promise<void>): void; // @hide
declare function expect(value: unknown): { toBe(expected: unknown): void }; // @hide
declare const isUser: (value: unknown) => value is { name: string }; // @hide

const Profile = () => div(() => {
  const user = resource((signal) => fetchJson("/api/me", isUser, { signal }));
  Match(user, "status", { loading: () => p("Loading…"), ready: () => p("Hello"), error: () => p("Sign in") });
});

test("asks to sign in", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = (input) => {
    const { pathname } = new URL(input instanceof Request ? input.url : input);
    return Promise.resolve(new Response("", { status: pathname === "/api/me" ? 401 : 404 }));
  };
  const view = render(() => Profile());
  await new Promise((done) => setTimeout(done, 10));
  expect(view.text()).toBe("Sign in");
  view.dispose();
  globalThis.fetch = real;
});
\`\`\`

## Accessibility

\`expectAccessible(view)\` fails the test with every WCAG 2.2 AA problem the [accessibility audit](accessibility.md) finds in the rendered UI, each with its fix. Call it after the first render and again after interactions that change the DOM:

\`\`\`ts
import { button, input, label } from "fia";
import { expectAccessible, render } from "fia/testing";
declare function test(name: string, fn: () => void | Promise<void>): void; // @hide

test("the search form is accessible", () => {
  const view = render(() => {
    label({ htmlFor: "q", textContent: "Search" });
    input({ id: "q", type: "search" });
    button("Go", () => {});
  });
  expectAccessible(view);
  view.dispose();
});
\`\`\`

It takes the same options as \`audit()\`: \`expectAccessible(view, { level: "AAA" })\` for stricter contrast, \`{ disable: ["heading-order"] }\` to skip a rule.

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
`;var Ts="# Debugging\n\nTwo development-only entry points help you see what the reactive runtime is doing. Neither is in the main `fia` import, so production bundles leave them out.\n\n| Import | What it does |\n|---|---|\n| `fia/dev` | `enableDiagnostics()`: warnings for mistakes that type-check but misbehave, and a live accessibility audit |\n| `fia/devtools` | `startInspector()`: the reactive graph and owner tree as JSON |\n\n## Diagnostics\n\n`enableDiagnostics()` warns, once per call site and with a stack, when an effect has no owner (W101), a computed writes state (W102), an element has no parent (W103), a writable signal is read once while rendering (W104), a deprecated call shape is used (W105), an effect writes a signal it read (W106), or `Show`/`Each`/`Match` is given something that never changes (W107). The [errors page](../errors.md#dev-diagnostics) explains each warning and its fix.\n\nIt also audits the page for accessibility after every DOM change and warns about each problem once per element (the [W2xx codes](accessibility.md#the-rules)), against WCAG 2.2 AA. Pass `a11y: false` to turn that off, or audit options such as `{ a11y: { level: \"AAA\" } }`. See [Accessibility](accessibility.md#while-you-develop).\n\n```ts\nimport { enableDiagnostics } from \"fia/dev\";\n\nenableDiagnostics();\n```\n\n## Inspecting the graph\n\n`startInspector()` records every effect and computed created after it starts. `snapshot()` returns plain data you can log, diff or send to an agent:\n\n- `nodes`: each effect and computed, with its owner, the ids of what it read (`deps`), how many times it ran (`runs`), which dependencies had changed when it last re-ran (`cause`), whether it still listens to anything (`subscribed`), and where it was created (`stack`).\n- `sources`: each signal or store key those nodes read, with its version and subscriber count.\n- `owners`: the owner tree: `root`/`mount` scopes, control-flow branches and list items, and effects, each with its children and the nodes created directly under it.\n- `runtime`: the scheduler state; between operations every count is 0.\n\nStart it before mounting, so it sees the whole app:\n\n```ts\nimport { mount, div } from \"fia\";\nimport { startInspector } from \"fia/devtools\";\n\nconst inspector = startInspector({ global: \"__fia\" });\nconst mounted = mount(() => div(\"App\"), \"#app\");\nif (!mounted.ok) console.error(mounted.error.message);\n\nconst snap = inspector.snapshot();\n// Why did this effect run? The ids in `cause` point into `nodes` or `sources`.\nconst reruns = snap.nodes.filter((n) => n.runs > 1).map((n) => ({ id: n.id, cause: n.cause, at: n.stack }));\n// What will never be disposed? Effects still subscribed with no owner.\nconst leaks = snap.nodes.filter((n) => n.kind === \"effect\" && n.subscribed && n.owner === null);\nconsole.log(JSON.stringify({ reruns, leaks }, null, 2));\n```\n\nWith `global`, the inspector is also on `globalThis`, so the browser console or a coding agent driving the page (for example through `page.evaluate`) can read it: `JSON.stringify(__fia.snapshot())`. The inspector holds every node it saw until `inspector.stop()`, so keep it to development. Pass `stacks: false` to skip stack capture on large apps.\n\nEach snapshot is an `InspectorSnapshot` of `InspectedNode`, `InspectedSource` and `InspectedOwner` records; `InspectorOptions` and `Inspector` type the options and the returned object.\n\n## Leaks in tests\n\nIn tests, [`expectNoLeaks`](testing.md#leaks) from `fia/testing` checks that everything a component created is disposed when it unmounts, and reports where each leaked node was created.\n";var As=`# Server rendering

\`fia/server\` renders components to HTML on the server, for a fast first paint, for pages search engines read, and for static sites. Fia builds real DOM nodes, so the server needs a DOM implementation; Fia doesn't bundle one, so you choose it ([happy-dom](https://github.com/capricorn86/happy-dom), [linkedom](https://github.com/WebReflection/linkedom), jsdom).

\`\`\`ts
import { Window } from "happy-dom";
import { div, h1 } from "fia";
import { renderToString } from "fia/server";

const window = new Window(); // one for the whole process

function App() {
  return div({ class: "app" }, () => {
    h1("Hello from the server");
  });
}

// A request handler, for Bun.serve, Deno.serve or any fetch-style server
export function handle(): Response {
  const html = renderToString(App, { window });
  return new Response(\`<!doctype html><main id="app">\${html}</main>\`, {
    headers: { "content-type": "text/html" },
  });
}
\`\`\`

\`renderToString\` runs the component once, synchronously: bindings and control flow produce their current values, then everything it created is disposed. Event handlers aren't registered and \`onMount\` callbacks don't run, since nothing is mounted. Control-flow blocks leave comment markers (\`<!--Show-->\`) in the HTML, and a \`Catch\` that shows its fallback marks it \`<!--Catch:failed-->\`, which [hydration](#on-the-client) reads.

Elements are created through the global \`document\` while a render runs, so create one \`window\` when the server starts and pass it to every render (infallible \`string\` return). Where a global \`document\` already exists (a browser, or tests with a DOM), you can omit \`window\` from \`RenderToStringOptions\`, in which case \`renderToString\` returns a \`Result<string, FiaError<"E104">>\`.

## Async data

A \`resource\` still loading renders its loading state. \`renderToStringAsync\` waits until every resource request started during the render has settled, including requests that start as earlier data arrives, so the HTML has the data:

\`\`\`ts
import { Window } from "happy-dom";
import { $, Match, div, fetchJson, h1, p, resource } from "fia";
import { renderToStringAsync } from "fia/server";

const window = new Window();
interface User { readonly name: string }
const isUser = (value: unknown): value is User =>
  typeof value === "object" && value !== null && "name" in value && typeof value.name === "string";

function Profile() {
  // A server has no page to complete "/api/me" with: write the whole address
  const user = resource((signal) => fetchJson("https://example.com/api/me", isUser, { signal }));
  return div(() => {
    Match(user, "status", {
      loading: () => p("Loading…"),
      ready: (u) => h1($(() => u.value.data.name)),
      error: () => p("Couldn't load your profile"),
    });
  });
}

const html = await renderToStringAsync(Profile, { window, timeout: 5000 });
\`\`\`

After \`timeout\` milliseconds (default 10 000, set in \`RenderToStringAsyncOptions\`) it stops waiting and renders whatever has loaded. The \`ServerWindow\` type accepts any object with a \`document\`.

## On the client

\`hydrate\` the same component over the server's HTML. Unlike \`mount\`, which replaces the target's content, it keeps the server's nodes: each element adopts the node already in the page, its event handlers and bindings attach to it, and text that's already right isn't written again.

\`\`\`ts
const hydrated = hydrate(() => div({ class: "app" }, () => h1("Hello from the server")), "#app");
if (!hydrated.ok) console.error(hydrated.error.message);
\`\`\`

Attributes the server rendered and the client doesn't set are removed, so the page ends up as a client render would leave it. The client must render what the server did. Where it renders something else (another tag, different text, the other branch of a \`Show\`), the rest of that element or block is rendered fresh, and [\`fia/dev\`](../errors.md#w108) warns W108 with the node where they part. Values only the browser has, like \`localStorage\` or the window size, belong in \`onMount\`, which runs after hydration.

Text typed into a field before the script loaded is kept: the field keeps the user's value instead of the one the component passes, and \`hydrate\` fires an \`input\` event on it (\`change\` for a checkbox, both for a \`select\` with a \`value\`) so the handlers see it. To show the value before the script loads, the server writes an input's \`value\` and \`checked\`, and an option's \`selected\`, into the HTML.

> [!NOTE]
> A \`resource\` fetches its data again in the browser, so a block that rendered the data on the server starts in its loading state, with a W108 warning.
`;var Es='# Dev server and build\n\nA Fia app needs no HTML file. `html()`, `head()` and `body()` at the top level of `main.ts` say what goes in the page (see [Elements](elements.md#the-page-html-head-and-body)), and `fia/build` generates the rest: it serves the app while you work and builds it for production. Import CSS from `main.ts` (`import "./style.css"`) and the bundler adds it to the page.\n\n```ts title="src/main.ts"\nimport { body, h1, head, html, main, title } from "fia";\n\nhtml({ lang: "en" }, () => {\n  head(() => title("Hello | Acme"));\n  body(() => main(() => h1("Hello, Fia!")));\n});\n```\n\nIn an app made with `bun create fia`, `bun run dev` serves it and `bun run build` builds it. Both run `scripts/fia.ts`, which hands `Bun` and happy-dom to `run`:\n\n```ts title="scripts/fia.ts"\nimport type { BuildRuntime } from "fia/build"; // @hide\ndeclare const Bun: BuildRuntime; // @hide\ndeclare const process: { argv: string[]; cwd(): string; exitCode?: number }; // @hide\nimport { GlobalRegistrator } from "@happy-dom/global-registrator";\nimport { run } from "fia/build";\n\nprocess.exitCode = await run({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd(), argv: process.argv.slice(2) });\n```\n\nTo add the same to an existing Bun project, copy that file, install `@happy-dom/global-registrator` as a dev dependency, and add the scripts:\n\n```json title="package.json"\n{\n  "scripts": {\n    "dev": "bun scripts/fia.ts dev",\n    "build": "bun scripts/fia.ts build"\n  }\n}\n```\n\nFia itself stays dependency-free: it takes `Bun` and the DOM as arguments, typed structurally (`BuildRuntime`, `PrerenderDom`), so nothing in the library depends on Bun\'s types or on happy-dom.\n\n## `fia dev`\n\n```bash\nbun run dev                  # src/main.ts, else main.ts\nbun run dev app/page.ts      # another entry\nbun run dev --port 8080      # default 3000\nbun run dev --no-hmr         # reload by hand; watches no files\n```\n\nIt writes the page for the entry to `.fia/index.html` (add `.fia` to `.gitignore`) and serves it with Bun\'s bundler, which follows `main.ts`\'s imports: TypeScript, CSS and assets. Every path serves the app, so a client-side router can take over. With hot reload on, `import.meta.hot` is defined, which is how the template loads [`fia/dev`](debugging.md) only while developing:\n\n```ts\ndeclare global { interface ImportMeta { readonly hot?: object } } // @hide\nexport {}; // @hide\nif (import.meta.hot) {\n  void import("fia/dev").then(({ enableDiagnostics }) => enableDiagnostics());\n}\n```\n\nA production build has no `import.meta.hot`, so Bun leaves that code, and the diagnostics chunk, out of `dist/`.\n\nHot reload needs a file watcher from the system. When none is left (Bun reports `EMFILE` or `ENOSPC`, common on Linux with an editor and other dev servers open), `fia dev` serves the app without hot reload, prints [W002](../errors.md#w002) with the limit to raise, and says `(hot reload off)` after the URL.\n\n## `fia build`\n\n```bash\nbun run build                  # into dist/\nbun run build --outdir public\nbun run build --no-prerender\nbun run build --no-audit\n```\n\nThe build runs `main.ts` once in happy-dom, as [server rendering](server-rendering.md) does, and writes what `html()`, `head()` and `body()` rendered into `dist/index.html`: the language, the title and metadata that search engines and link previews read, and the content, there before any script loads. Then Bun bundles and minifies the script, CSS and assets next to it.\n\nWhile it prerenders, event handlers aren\'t registered and `onMount` callbacks don\'t run, and `resource` data is awaited (up to `timeout`, 10 seconds by default). Code that needs a real browser, like layout reads, belongs in `onMount`; if `main.ts` throws while prerendering, the build stops with [E106](../errors.md#e106).\n\nThe build then checks the prerendered page with the [accessibility audit](accessibility.md#the-rules), and stops with [E107](../errors.md#e107) and the list of problems when it finds any. The rules about colors, focus styles, sizes and the order on the screen need a real browser, so they don\'t run here. `--no-audit` skips the check.\n\nIn the browser, `main.ts` runs again and takes over: `head()` replaces the tags the build wrote (it marks them `data-fia-head`), and `body()` [hydrates](server-rendering.md#on-the-client) the prerendered content (the build marks the body `data-fia-hydrate`). It keeps the page\'s nodes and attaches handlers and bindings to them, and text typed into a field before the script loaded stays. Where `main.ts` renders something else in the browser, the rest of that element is rendered fresh, with a [W108](../errors.md#w108) warning. With `--no-prerender` the page starts empty, and `body()` renders it.\n\n## From code\n\n`run` is the command line. `dev` and `build` do the same from code:\n\n```ts\nimport type { BuildRuntime } from "fia/build"; // @hide\ndeclare const Bun: BuildRuntime; // @hide\nimport { GlobalRegistrator } from "@happy-dom/global-registrator";\nimport { build, dev } from "fia/build";\n\nconst started = await dev({ bun: Bun, cwd: "/path/to/app", port: 8080 });\nif (started.ok) {\n  console.log(`Serving at ${started.value.url}`);\n  started.value.stop();\n}\n\nconst built = await build({ bun: Bun, dom: GlobalRegistrator, cwd: "/path/to/app", outdir: "public" });\nif (built.ok) {\n  for (const file of built.value.files) console.log(file.path, file.size);\n}\n```\n\n- `DevOptions`: `bun`, `cwd`, and optionally `entry`, `port`, `hmr`, and `warn` to print [W002](../errors.md#w002) somewhere other than `console.warn`. `dev` returns a `Result<DevServer, FiaError<"E105">>` whose `DevServer` holds `url`, `hmr` (whether hot reload is on) and `stop()`.\n- `BuildOptions`: `bun`, `cwd`, `dom`, and optionally `entry`, `outdir`, `prerender`, `audit` (`false`, or the [options](accessibility.md#running-the-audit-yourself) of the audit, such as `{ disable: ["W231"] }`), `url` (what `location` says while prerendering) and `timeout`. `build` returns a `Result<BuildResult, FiaError<"E105" | "E106" | "E107">>`, where `BuildResult` holds `success`, the `files` written, and the bundler\'s `logs`. A failed bundle doesn\'t throw; check `success`.\n- `RunOptions`: those of `build`, plus `argv`, and `log` and `error` to print somewhere other than the console.\n\nWith no entry file, `dev` and `build` return an [E105](../errors.md#e105) `Result` and `run` prints it and returns `1`.\n';var Ms=`# Examples

Small, complete patterns. Each one type-checks against the current version of Fia.

## Counter

\`\`\`ts
const count = $(Mut(0));

div(() => {
  button("−", { ariaLabel: "One less", onclick: () => count.value-- });
  span(count);
  button("+", { ariaLabel: "One more", onclick: () => count.value++ });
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

label("Your name", { htmlFor: "name" });
input({ id: "name", type: "text", value: name, oninput: (e) => (name.value = e.currentTarget.value) });
p($(() => \`Hello, \${name.value || "stranger"}!\`));
\`\`\`

## Conditional classes

\`\`\`ts
const active = $(Mut(false));

button({
  textContent: "Toggle",
  class: { btn: true, active },
  ariaPressed: active,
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
    label("Email", { htmlFor: "email" });
    input({ id: "email", type: "email", autocomplete: "email", value: $(() => form$.email), oninput: (e) => (form$.email = e.currentTarget.value) });
    label("Password", { htmlFor: "password" });
    input({ id: "password", type: "password", autocomplete: "current-password", value: $(() => form$.password), oninput: (e) => (form$.password = e.currentTarget.value) });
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
    ariaLabel: "New task",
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

A literal union for the active tab makes \`Match\` check that every tab has content. Tab goes to the active tab, and the arrow keys move between tabs, as people expect of a tab list ([W248](errors.md#w248)):

\`\`\`ts
const tabs = ["Home", "About", "Contact"] as const;
type Tab = (typeof tabs)[number];
const active = $(Mut<Tab>("Home"));

function onArrow(e: KeyboardEvent) {
  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  const next = tabs.at((tabs.indexOf(active.value) + step) % tabs.length);
  if (step === 0 || next === undefined) return;
  active.value = next;
  const tab = query(\`button#tab-\${next}\`);
  if (tab.ok) tab.value.focus();
}

div(() => {
  div({ role: "tablist", ariaLabel: "Sections", onkeydown: onArrow }, () => {
    for (const tab of tabs) {
      button({
        role: "tab",
        id: \`tab-\${tab}\`,
        textContent: tab,
        tabIndex: $(() => (active.value === tab ? 0 : -1)),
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
const isNames = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((name) => typeof name === "string");

const query = $(Mut(""));

const users = resource(query, (q, signal) => fetchJson(\`/api/users?q=\${encodeURIComponent(q)}\`, isNames, { signal }));

input({ type: "search", ariaLabel: "Search users", oninput: (e) => (query.value = e.currentTarget.value) });
button("Reload", () => users.refetch());

Match(users, "status", {
  loading: () => p("Loading…"),
  ready: (u) => ul(() => u.value.data.forEach((name) => li(name))),
  error: (u) => p({ class: "error", textContent: $(() => explain(u.value.error)) }),
});

function explain(error: FetchError): string {
  switch (error.kind) {
    case "network": return "Check your connection.";
    case "timeout": return "The server took too long.";
    case "status": return error.code >= 500 ? "The server has a problem. Try again later." : "This search doesn't work.";
    case "aborted": return "Stopped.";
    case "invalid-request": case "not-json": case "wrong-shape": return "Something is wrong on our side.";
  }
}
\`\`\`

[Requests](guide/type-safety.md#requests) lists every way one can fail, and what each failure holds.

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
`;var Cs=`# Contributing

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
| \`src/docs/page.ts\` | The page around the site, rendered to \`docs/index.html\` |
| \`src/docs/ui\`, \`src/docs/lib\` | The site itself, written in Fia |
| \`src/docs/run\` | The sandboxed page that runs an example a visitor edited on the landing page |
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
- **Every public export is documented.** Functions and other values need JSDoc with an \`@example\` and a mention in a guide; types need JSDoc. Element factories need a one-line description; the Elements and SVG guides cover how to use them. Exports tagged \`@internal\` are left out of the reference but still need a description before the tag, because JSR counts them.
- **Every entry point starts with an \`@module\` doc**, and every type declared in an entry file has JSDoc. Together these keep the package's [JSR score](https://jsr.io/@fia/core/score) at 100%.
- **Every link resolves**, to an existing page and heading.
- **Every page is listed** in \`pages.ts\`, and every \`:::demo\` exists.
- **\`docs/\` is up to date** with its sources.
- **The landing page's examples run as shown.** Visitors can edit them and press Run, so the code in the editor has to be complete: whatever it uses is declared inside the demo's \`div()\`.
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

## Measuring the docs with agents

The repository's \`evals/\` suite gives coding agents app tasks (a todo list, a validated form, an async search) with only these docs to go on, and scores the result against hidden tests written with \`fia/testing\`. A task agents keep failing points at a page or an API to improve. \`bun run eval --agent '<command>'\` runs it; \`evals/README.md\` explains the tasks and the scoring.

\`bun run measure\` plants mistakes in the same apps and counts how many are caught before they run. [What is caught, measured](measured.md) shows the results for the newest release.
`;var yn=[{title:"Getting started",pages:[{slug:"introduction",source:Qo},{slug:"installation",source:es}]},{title:"Tutorial",pages:[{slug:"tutorial/1-first-app",source:ts},{slug:"tutorial/2-signals",source:ns},{slug:"tutorial/3-stores",source:as},{slug:"tutorial/4-lists-and-conditions",source:os},{slug:"tutorial/5-components",source:ss},{slug:"tutorial/6-effects",source:rs}]},{title:"Guides",pages:[{slug:"guide/elements",source:is},{slug:"guide/reactivity",source:ls},{slug:"guide/stores",source:ds},{slug:"guide/control-flow",source:cs},{slug:"guide/components",source:hs},{slug:"guide/accessibility",source:us},{slug:"guide/performance",source:ps},{slug:"guide/type-safety",source:ms},{slug:"guide/dev-and-build",source:Es},{slug:"guide/server-rendering",source:As},{slug:"guide/testing",source:Ss},{slug:"guide/debugging",source:Ts},{slug:"guide/svg",source:fs}]},{title:"Migrating",pages:[{slug:"migrate/from-react",source:gs},{slug:"migrate/from-vue",source:ys},{slug:"migrate/from-solid",source:bs}]},{title:"Best practices",pages:[{slug:"best-practices",source:ws},{slug:"agents",source:vs},{slug:"examples",source:Ms}]},{title:"Reference",pages:[{slug:"api",source:null},{slug:"errors",source:ks},{slug:"measured",source:xs},{slug:"contributing",source:Cs}]}];function ha(e){let t=[];for(let n of e)if(n.type==="paragraph")t.push(xe(n.text));else if(n.type==="code")t.push(n.code);else if(n.type==="list")t.push(...n.items.map(ha));else if(n.type==="quote")t.push(ha(n.blocks));else if(n.type==="table")t.push([n.head,...n.rows].map((a)=>a.map(xe).join(" ")).join(" "));return t.join(" ").replace(/\s+/g," ").trim()}function Ws(e,t,n){let a=[],o={href:`#/${e}`,pageTitle:t,heading:t,text:"",kind:"page"},s=[],r=()=>{o.text=ha(s),a.push(o)};for(let i of n)if(i.type==="heading"&&(i.level===2||i.level===3))r(),o={href:`#/${e}#${i.id}`,pageTitle:t,heading:xe(i.text),text:"",kind:"section"},s=[];else if(i.type!=="heading"||i.level>3)s.push(i);return r(),a}var Ri=(e)=>e.toLowerCase().split(/[\s,;:()"'`]+/).filter(Boolean);function Ps(e,t,n=12){let a=Ri(t);if(!a.length)return[];let o=[];for(let s of e){let r=s.heading.toLowerCase(),i=r.split(/[^\w$]+/),h=s.pageTitle.toLowerCase(),g=s.text.toLowerCase(),f=0,y=!0;for(let b of a){let u=0;if(i.includes(b))u+=16;else if(i.some((w)=>w.startsWith(b)))u+=10;else if(r.includes(b))u+=6;if(h.includes(b))u+=3;let m=g.indexOf(b);if(m>=0){let w=0;for(let A=m;A>=0&&w<5;A=g.indexOf(b,A+b.length))w++;u+=1+w*.4}if(u===0){y=!1;break}f+=u}if(!y)continue;if(s.kind==="api"&&r===a.join(" "))f+=40;if(s.kind==="page")f+=2;o.push({doc:s,score:f,snippet:Li(s.text,a)})}return o.sort((s,r)=>r.score-s.score).slice(0,n)}function Li(e,t){let n=e.toLowerCase();for(let a of t){let o=n.indexOf(a);if(o<0)continue;let s=Math.max(0,o-50),r=Math.min(e.length,o+a.length+70);return[(s>0?"…":"")+e.slice(s,o),e.slice(o,o+a.length),e.slice(o+a.length,r)+(r<e.length?"…":"")]}return e?["","",e.slice(0,120)+(e.length>120?"…":"")]:null}function ua(e){let t=Do(e),n=t.find((o)=>o.type==="heading"&&o.level===1),a=[];for(let o of t)if(o.type==="heading"&&o.level>1)a.push({level:o.level,text:xe(o.text),id:o.id});return{blocks:t,title:n&&n.type==="heading"?xe(n.text):null,headings:a}}function Fs(e,t){let n=[];for(let a of e)for(let o of a.pages){let s=o.source??t[o.slug];if(s===void 0)return I(`[docs] no source for page "${o.slug}"`);let{blocks:r,title:i,headings:h}=ua(s);n.push({slug:o.slug,title:i??o.slug,section:a.title,file:o.source===null?null:`src/docs/content/${o.slug}.md`,source:s,blocks:r,headings:h,prev:null,next:null})}return n.forEach((a,o)=>{a.prev=n[o-1]??null,a.next=n[o+1]??null}),J(n)}var Te={version:"0.24.0",repo:"https://github.com/o-sofos/fia",sizes:[{name:"full",gzip:18811},{name:"signals-only",gzip:3222},{name:"elements-only",gzip:6877},{name:"hello-world",gzip:6864}],caught:{all:108,accessibility:74},benchmark:{date:"2026-12-27",chrome:"159",cpu:"AMD Ryzen 7 6800H with Radeon Graphics",samples:15,frameworks:[{name:"Vanilla JS",version:"",score:1},{name:"Fia",version:"0.17.0",score:1.1360905021061987},{name:"Solid",version:"2.0.6",score:1.1050247819671941},{name:"Solid",version:"1.9.21",score:1.1014724878292805},{name:"Svelte",version:"5.63.0",score:1.1632864475592364},{name:"Vue",version:"3.5.48",score:1.262534099757629},{name:"React",version:"19.3.1",score:1.4468201237813094},{name:"Angular",version:"22.3.4",score:1.4017963778247633}],tests:[{name:"Create 1,000 rows",ms:[50.5,60.2,54.3,54.5,55.4,60.4,63.8,78.2]},{name:"Replace 1,000 rows",ms:[54.2,65.5,61,60.6,63.9,69.2,72.6,79.2]},{name:"Update every 10th row",ms:[27.4,29.4,30.9,30.3,32,33.7,37.3,32.7]},{name:"Select a row",ms:[6,6.3,7,7.5,11.6,8.4,11.4,11.2]},{name:"Swap two rows",ms:[33,35.5,36.9,37.2,37.8,38.7,230,41.8]},{name:"Remove a row",ms:[26.3,27.6,28.2,27.4,28.8,34.6,30.5,31.7]},{name:"Create 10,000 rows",ms:[567.1,647.7,616.5,611.2,627.1,665.7,781.9,747.1]},{name:"Add 1,000 rows to 1,000",ms:[60.2,68.4,64.1,62.5,65.3,70.3,73.4,81.7]},{name:"Clear 1,000 rows",ms:[20.6,25,24.4,25.5,25.8,32.6,41.8,36.1]}]},demos:{count:`import { $, Mut, button, div, p } from "fia";

/** The landing page's example: its body is the code shown next to it (ui/examples.ts) */
export default function Count() {
  return div({ class: "live count" }, () => {
    const count = $(Mut(0));

    p(count);
    button("Add one", () => count.value++);
  });
}
`,counter:`import { $, Mut, button, div, p } from "fia";

export default function Counter() {
  const count = $(Mut(0));
  const doubled = $(() => count.value * 2);

  return div({ class: "row" }, () => {
    button("−", { ariaLabel: "One less", onclick: () => count.value-- });
    p($(() => \`\${count.value} × 2 = \${doubled.value}\`));
    button("+", { ariaLabel: "One more", onclick: () => count.value++ });
  });
}
`,"home-components":`import { $, Mut, button, div, p } from "fia";

/** Landing page example: a component is a function (ui/examples.ts shows what the div() holds) */
export default function Components() {
  return div({ class: "live" }, () => {
    function Vote(props: { name: string }) {
      const votes = $(Mut(0));
      const label = $(() => \`\${props.name}: \${votes.value}\`);
      return button(label, () => votes.value++);
    }

    p("Tea or coffee?");
    Vote({ name: "Tea" });
    Vote({ name: "Coffee" });
  });
}
`,"home-computed":`import { $, Mut, div, input, p } from "fia";

/** Landing page example: a value worked out from another (ui/examples.ts shows what the div() holds) */
export default function Computed() {
  return div({ class: "live" }, () => {
    const text = $(Mut("Hello"));
    const left = $(() => 40 - text.value.length);

    input({
      type: "text",
      ariaLabel: "Message",
      maxLength: 40,
      value: text,
      oninput: (e) => (text.value = e.currentTarget.value),
    });
    p($(() => \`\${left.value} characters left\`));
  });
}
`,"home-each":`import { $, Each, button, div, li, ol } from "fia";

/** Landing page example: Each (ui/examples.ts shows what the div() holds) */
export default function Lists() {
  return div({ class: "live" }, () => {
    const planets = ["Venus", "Earth", "Mars"];
    const state = $({ planets }, "planets");

    ol(() => {
      Each(() => state.planets, (name) => li(name));
    });

    // Rows move: none is made again
    button("Reverse", () => {
      state.planets = [...state.planets].reverse();
    });
  });
}
`,"home-effects":`import { $, $e, Mut, button, div, onCleanup, p } from "fia";

/** Landing page example: an effect that cleans up (ui/examples.ts shows what the div() holds) */
export default function Effects() {
  return div({ class: "live" }, () => {
    const seconds = $(Mut(0));
    const running = $(Mut(false));

    $e(() => {
      if (!running.value) return;
      const timer = setInterval(() => seconds.value++, 1000);
      onCleanup(() => clearInterval(timer));
    });

    p($(() => \`\${seconds.value} s\`));
    const label = $(() => (running.value ? "Stop" : "Start"));
    button(label, () => (running.value = !running.value));
  });
}
`,"home-elements":`import { a, div, h2, li, p, ul } from "fia";

/** Landing page example: elements, plain loops (ui/examples.ts shows what the div() holds) */
export default function Elements() {
  return div({ class: "live" }, () => {
    const steps = ["Mix", "Rest", "Fry"];

    h2("Pancakes");
    p("Ready in 20 minutes.");
    ul(() => {
      for (const step of steps) li(step);
    });
    a("#/guide/elements", "More about elements");
  });
}
`,"home-match":`import { $, Match, Mut, button, div, p } from "fia";

/** Landing page example: Match (ui/examples.ts shows what the div() holds) */
export default function Choices() {
  return div({ class: "live" }, () => {
    const lights = ["red", "amber", "green"] as const;
    const light = $(Mut<(typeof lights)[number]>("red"));

    // Leave a color out and it doesn't compile
    Match(light, {
      red: () => p("Stop"),
      amber: () => p("Slow down"),
      green: () => p("Go"),
    });

    for (const color of lights) {
      button(color, () => (light.value = color));
    }
  });
}
`,"home-resource":`import { $, Match, Mut, button, div, fetchJson, p, resource, type FetchError } from "fia";

/**
 * Landing page example: resource and fetchJson (ui/examples.ts shows what the
 * div() holds). It loads src/docs/assets/people, where nobody is number 4.
 */
export default function Loading() {
  return div({ class: "live" }, () => {
    const isPerson = (it: unknown): it is { name: string } =>
      typeof it === "object" && it !== null &&
      "name" in it && typeof it.name === "string";

    const explain = (error: FetchError) =>
      error.kind === "status" && error.status === 404
        ? "Nobody has this number."
        : "That didn't work.";

    const id = $(Mut(1));
    const url = $(() => \`assets/people/\${id.value}.json\`);
    const person = resource(url, (url, signal) =>
      fetchJson(url, isPerson, { signal }),
    );

    div({ role: "status" }, () => {
      Match(person, "status", {
        loading: () => p("Loading…"),
        ready: (it) => p($(() => it.value.data.name)),
        error: (it) => p($(() => explain(it.value.error))),
      });
    });

    button("Next person", () => (id.value = (id.value % 4) + 1));
  });
}
`,"home-show":`import { $, Mut, Show, button, div, p } from "fia";

/** Landing page example: Show (ui/examples.ts shows what the div() holds) */
export default function Conditions() {
  return div({ class: "live" }, () => {
    const open = $(Mut(false));

    p("What does a signal update?");
    button("Answer", {
      ariaExpanded: open,
      onclick: () => (open.value = !open.value),
    });

    Show(open, () => {
      p("Only the text that reads it.");
    });
  });
}
`,"home-stores":`import { $, button, div, p } from "fia";

/** Landing page example: an object whose named keys may change (ui/examples.ts shows what the div() holds) */
export default function Stores() {
  return div({ class: "live" }, () => {
    // Only cups may change: tea.price = 1 doesn't compile
    const tea = $({ price: 3, cups: 1 }, "cups");

    p($(() => \`\${tea.cups} × tea\`));
    p($(() => \`Total: €\${tea.cups * tea.price}\`));

    button("Add a cup", () => tea.cups++);
    button("Start over", () => (tea.cups = 1));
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
      ariaLabel: "New task",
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
          ariaLabel: "New task",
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

  const visible = $(() => {
    const f = filter.value;
    return state.tasks.filter((t) => f === "all" || t.done === (f === "done"));
  });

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
        ariaLabel: "New task",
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
          input({ type: "checkbox", ariaLabel: \`Done: \${task.title}\`, checked: task.done, onchange: () => toggle(task.id) });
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
        ariaLabel: "New task",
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
    input({ type: "checkbox", ariaLabel: \`Done: \${task.title}\`, checked: task.done, onchange: props.onToggle });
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
  const visible = $(() => {
    const f = filter.value;
    return state.tasks.filter((t) => f === "all" || t.done === (f === "done"));
  });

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
`,"tutorial-6":`import { $, $e, Each, Match, Mut, Show, batch, button, div, form, h1, input, li, onCleanup, p, section, span, tryCatch, ul, unwrapOr } from "fia";
import type { Signal, WritableSignal } from "fia";

interface Task {
  id: number;
  title: string;
  done: boolean;
}
type Filter = "all" | "active" | "done";

const STORAGE_KEY = "fia-tutorial-tasks";

function load(): Task[] {
  return unwrapOr(
    tryCatch(() => {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
      return Array.isArray(saved) ? (saved as Task[]) : [];
    }),
    [],
  );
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
        ariaLabel: "New task",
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
    input({ type: "checkbox", ariaLabel: \`Done: \${task.title}\`, checked: task.done, onchange: props.onToggle });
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

  const visible = $(() => {
    const f = filter.value;
    return state.tasks.filter((t) => f === "all" || t.done === (f === "done"));
  });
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
`}},{repo:Ze,version:Dt}=Te,ma="https://o-sofos.github.io/fia-ui/",Qe="api",$i="api.md",Re=l(S("idle")),bn=We(Fs(yn,{[Qe]:`# API reference
`}),[]),Nt=new Map(bn.map((e)=>[e.slug,e])),Rs=(e)=>{let t=Ws(e.slug,e.title,e.blocks);return e.slug===Qe?t.map((n)=>n.kind==="section"?{...n,kind:"api"}:n):t},fa=bn.filter((e)=>e.slug!==Qe).flatMap(Rs),pa;function et(){if(Re.peek()==="ready")return Promise.resolve();return pa??=(async()=>{Re.value="loading";let e=await Bt($i),t=e.ok?await Mn(()=>e.value.text()):e;if(t.ok){let n=Nt.get(Qe),{blocks:a,title:o,headings:s}=ua(t.value);Object.assign(n,{source:t.value,blocks:a,headings:s,title:o??n.title}),fa.push(...Rs(n)),Re.value="ready"}else Re.value="failed";pa=void 0})(),pa}function ga(e){if(!e||e==="docs")return"#/introduction";for(let n of bn)if(n.headings.some((a)=>a.id===e))return`#/${n.slug}#${e}`;let t=e.replace(/^(control-flow|match)-/,"");for(let n of bn)if(n.headings.some((a)=>a.id===t))return`#/${n.slug}#${t}`;return null}var tt=[{id:"signals",file:"signals.ts"},{id:"elements",file:"elements.ts"},{id:"computed",file:"computed.ts"},{id:"stores",file:"stores.ts"},{id:"show",file:"conditions.ts"},{id:"each",file:"lists.ts"},{id:"match",file:"match.ts"},{id:"components",file:"components.ts"},{id:"loading",file:"loading.ts"},{id:"effects",file:"effects.ts"}];function Me(e,t,n){let{code:a,cls:o}=Bo(Te.demos[t]??""),s=l(S(a)),r=l(S(a)),i=l(S(0)),h=l(S("built")),g=l(S("")),f=()=>de(()=>{r.value=s.value,h.value="running",i.value++}),y=()=>de(()=>{s.value=a,r.value=a,h.value="built",i.value=0}),b=(u)=>de(()=>{h.value=u?"failed":"ran",g.value=u?`${u.line===null?"":`Line ${u.line}: `}${u.message}`:""});return{phase:h,status:l(()=>{if(h.value==="failed")return g.value;if(s.value!==r.value)return"Edited. Press Run to see the change.";if(h.value==="running")return"Running…";return h.value==="ran"?"Ran without errors. Types aren't checked here.":"No problems"}),view:()=>{c({class:"ide-code"},()=>{c({class:"ide-bar"},()=>{x({class:"ide-file"},()=>Ls(e)),c({class:"ide-actions"},()=>{T("Reset",{type:"button",class:"ide-reset",onclick:y}),T("Run",{type:"button",class:"ide-run",onclick:f})})}),zo({label:`Code of ${e}`,text:s,onrun:f})}),c({class:"ide-preview"},()=>{c({class:"ide-bar",textContent:"Preview"}),Y(()=>i.value===0,()=>n()),te(()=>i.value===0?[]:[i.value],()=>Zo({title:`Preview of ${e}`,code:r.peek(),cls:o,onresult:b}))})}}}function Ii(e,t){let n=tt.findIndex((a)=>a.id===t);switch(e){case"ArrowDown":case"ArrowRight":return tt.at((n+1)%tt.length)?.id;case"ArrowUp":case"ArrowLeft":return tt.at(n-1)?.id;case"Home":return tt.at(0)?.id;case"End":return tt.at(-1)?.id;default:return}}function Ls(e){x({class:"ide-ts",ariaHidden:!0,textContent:"TS"}),x(e)}function $s(){let e=l(S("signals")),t={signals:Me("signals.ts","count",Wt),elements:Me("elements.ts","home-elements",$t),computed:Me("computed.ts","home-computed",Ft),stores:Me("stores.ts","home-stores",Ot),show:Me("conditions.ts","home-show",Gt),each:Me("lists.ts","home-each",Rt),match:Me("match.ts","home-match",It),components:Me("components.ts","home-components",Pt),loading:Me("loading.ts","home-resource",Vt),effects:Me("effects.ts","home-effects",Lt)};function n(a){let o=Ii(a.key,e.value);if(!o)return;a.preventDefault(),e.value=o;let s=me(`button#example-${o}`);if(s.ok)s.value.focus()}return c({class:"ide"},()=>{c({class:"ide-files"},()=>{c({class:"ide-bar",textContent:"Examples"}),c({class:"ide-tabs",role:"tablist",ariaLabel:"Examples",ariaOrientation:"vertical",onkeydown:n},()=>{for(let{id:a,file:o}of tt)T({type:"button",role:"tab",id:`example-${a}`,tabIndex:l(()=>e.value===a?0:-1),ariaSelected:l(()=>e.value===a?"true":"false"),ariaControls:"example",onclick:()=>e.value=a},()=>Ls(o))})}),c({class:"ide-open",id:"example",role:"tabpanel",ariaLabelledBy:l(()=>`example-${e.value}`)},()=>{ne(e,{signals:t.signals.view,elements:t.elements.view,computed:t.computed.view,stores:t.stores.view,show:t.show.view,each:t.each.view,match:t.match.view,components:t.components.view,loading:t.loading.view,effects:t.effects.view})}),c({class:"ide-status"},()=>{x({role:"status",class:l(()=>t[e.value].phase.value==="failed"?"failed":""),textContent:l(()=>t[e.value].status.value)}),x("TypeScript")})})}var Vi={search:"M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35",sun:"M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42",moon:"M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z",menu:"M3 6h18M3 12h18M3 18h18",close:"M18 6 6 18M6 6l12 12",arrowRight:"M5 12h14m-6-6 6 6-6 6",arrowLeft:"M19 12H5m6 6-6-6 6-6",external:"M15 3h6v6m-11 5L21 3m-3 10v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",edit:"M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z",hash:"M4 9h16M4 15h16M10 3 8 21m8-18-2 18"},Gi="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z";function Ce(e,t=18){let n=sa({class:"icon",ariaHidden:!0,width:t,height:t,viewBox:"0 0 24 24",fill:e==="github"?"currentColor":"none",stroke:e==="github"?"none":"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"},()=>{ra({d:e==="github"?Gi:Vi[e]})});return n}var ya=(e,t="")=>`#/${e}${t?`#${t}`:""}`;function Is(e,t){if(/^[a-z][a-z0-9+.-]*:/i.test(e))return{kind:"external",href:e};if(e.startsWith("#/")){let[r="",i=""]=e.slice(2).split("#");return{kind:"internal",slug:r.replace(/\/$/,""),anchor:i,route:e}}if(e.startsWith("#")){let r=e.slice(1);return{kind:"internal",slug:t,anchor:r,route:ya(t,r)}}let[n="",a=""]=e.split("#");if(/(^|\/)docs\/api\.md$/.test(n))return{kind:"internal",slug:"api",anchor:a,route:ya("api",a)};let o=t.split("/").slice(0,-1);for(let r of n.replace(/\.md$/,"").split("/"))if(r==="..")o.pop();else if(r&&r!==".")o.push(r);let s=o.join("/");return{kind:"internal",slug:s,anchor:a,route:ya(s,a)}}function ba(){let e=l(S(0)),t=l(()=>e.value*2);return c({class:"row"},()=>{T("−",{ariaLabel:"One less",onclick:()=>e.value--}),p(l(()=>`${e.value} × 2 = ${t.value}`)),T("+",{ariaLabel:"One more",onclick:()=>e.value++})})}function wa(){return c({class:"tasks"},()=>{X("My tasks"),p("Nothing is reactive yet: these are plain elements."),U(()=>{for(let e of["Read the tutorial","Build something small"])N(e)})})}function va(){let e=l(S("")),t=l(()=>e.value.trim().length);return c({class:"tasks"},()=>{X("My tasks"),B({type:"text",ariaLabel:"New task",placeholder:"What needs doing?",maxLength:80,value:e,oninput:(n)=>e.value=n.currentTarget.value}),p(l(()=>t.value===0?"Type a task above.":`Next up: ${e.value.trim()}`)),p({class:"hint",textContent:l(()=>`${t.value} / 80 characters`)})})}function ka(){let e=l({draft:"",nextId:1,tasks:[]},"draft","nextId","tasks"),t=()=>{let n=e.draft.trim();if(!n)return;de(()=>{e.tasks=[...e.tasks,{id:e.nextId,title:n,done:!1}],e.nextId++,e.draft=""})};return c({class:"tasks"},()=>{X("My tasks"),Ke({onsubmit:(n)=>{n.preventDefault(),t()}},()=>{B({type:"text",ariaLabel:"New task",placeholder:"What needs doing?",value:l(()=>e.draft),oninput:(n)=>e.draft=n.currentTarget.value}),T({type:"submit",textContent:"Add",disabled:l(()=>!e.draft.trim())})}),p(l(()=>`${e.tasks.length} ${e.tasks.length===1?"task":"tasks"}`))})}function xa(){let e=l({draft:"",nextId:3,tasks:[{id:1,title:"Read the tutorial",done:!0},{id:2,title:"Build something small",done:!1}]},"draft","nextId","tasks"),t=l(S("all")),n=l(()=>{let r=t.value;return e.tasks.filter((i)=>r==="all"||i.done===(r==="done"))}),a=()=>{let r=e.draft.trim();if(!r)return;de(()=>{e.tasks=[...e.tasks,{id:e.nextId,title:r,done:!1}],e.nextId++,e.draft=""})},o=(r)=>{e.tasks=e.tasks.map((i)=>i.id===r?{...i,done:!i.done}:i)},s=(r)=>{e.tasks=e.tasks.filter((i)=>i.id!==r)};return c({class:"tasks"},()=>{X("My tasks"),Ke({onsubmit:(r)=>(r.preventDefault(),a())},()=>{B({type:"text",ariaLabel:"New task",placeholder:"What needs doing?",value:l(()=>e.draft),oninput:(r)=>e.draft=r.currentTarget.value}),T({type:"submit",textContent:"Add"})}),c({class:"filters"},()=>{for(let r of["all","active","done"])T({textContent:r,class:l(()=>t.value===r?"active":""),onclick:()=>t.value=r})}),U(()=>{te(n,(r)=>{N({class:r.done?"done":""},()=>{B({type:"checkbox",ariaLabel:`Done: ${r.title}`,checked:r.done,onchange:()=>o(r.id)}),x(r.title),T({textContent:"×",ariaLabel:`Delete ${r.title}`,onclick:()=>s(r.id)})})})}),Y(()=>n.value.length===0,()=>{p(ne(t,{all:()=>"No tasks yet.",active:()=>"Nothing left to do.",done:()=>"Nothing finished yet."}))})})}function Oi(e,t){return ae({class:"card"},()=>{X(e),t()})}function Di(e){let t=l(S(""));return Ke({onsubmit:(n)=>{n.preventDefault();let a=t.value.trim();if(a)e.onAdd(a);t.value=""}},()=>{B({type:"text",ariaLabel:"New task",placeholder:"What needs doing?",value:t,oninput:(n)=>t.value=n.currentTarget.value}),T({type:"submit",textContent:"Add"})})}function Ni(e){return c({class:"filters"},()=>{for(let t of["all","active","done"])T({textContent:t,class:l(()=>e.filter.value===t?"active":""),onclick:()=>e.filter.value=t})})}function ji(e){let{task:t}=e;return N({class:t.done?"done":""},()=>{B({type:"checkbox",ariaLabel:`Done: ${t.title}`,checked:t.done,onchange:e.onToggle}),x(t.title),T({textContent:"×",ariaLabel:`Delete ${t.title}`,onclick:e.onRemove})})}function Hi(e){return p(ne(e.filter,{all:()=>"No tasks yet.",active:()=>"Nothing left to do.",done:()=>"Nothing finished yet."}))}function Sa(){let e=l({nextId:1,tasks:[]},"nextId","tasks"),t=l(S("all")),n=l(()=>{let r=t.value;return e.tasks.filter((i)=>r==="all"||i.done===(r==="done"))}),a=(r)=>de(()=>{e.tasks=[...e.tasks,{id:e.nextId,title:r,done:!1}],e.nextId++}),o=(r)=>e.tasks=e.tasks.map((i)=>i.id===r?{...i,done:!i.done}:i),s=(r)=>e.tasks=e.tasks.filter((i)=>i.id!==r);return Oi("My tasks",()=>{Di({onAdd:a}),Ni({filter:t}),U(()=>{te(n,(r)=>{ji({task:r,onToggle:()=>o(r.id),onRemove:()=>s(r.id)})})}),Y(()=>n.value.length===0,()=>{Hi({filter:t})})})}var Vs="fia-tutorial-tasks";function Ki(){return We(Oe(()=>{let e=JSON.parse(localStorage.getItem(Vs)??"[]");return Array.isArray(e)?e:[]}),[])}function zi(e,t){return ae({class:"card"},()=>{X(e),t()})}function Bi(e){let t=l(S(""));return Ke({onsubmit:(n)=>{n.preventDefault();let a=t.value.trim();if(a)e.onAdd(a);t.value=""}},()=>{B({type:"text",ariaLabel:"New task",placeholder:"What needs doing?",value:t,oninput:(n)=>t.value=n.currentTarget.value}),T({type:"submit",textContent:"Add"})})}function Ui(e){return c({class:"filters"},()=>{for(let t of["all","active","done"])T({textContent:t,class:l(()=>e.filter.value===t?"active":""),onclick:()=>e.filter.value=t})})}function qi(e){let{task:t}=e;return N({class:t.done?"done":""},()=>{B({type:"checkbox",ariaLabel:`Done: ${t.title}`,checked:t.done,onchange:e.onToggle}),x(t.title),T({textContent:"×",ariaLabel:`Delete ${t.title}`,onclick:e.onRemove})})}function _i(e){return p(ne(e.filter,{all:()=>"No tasks yet.",active:()=>"Nothing left to do.",done:()=>"Nothing finished yet."}))}function Ta(){let e=Ki(),t=l({nextId:Math.max(0,...e.map((f)=>f.id))+1,tasks:e},"nextId","tasks"),n=l(S("all")),a=l(S(!1)),o=l(()=>{let f=n.value;return t.tasks.filter((y)=>f==="all"||y.done===(f==="done"))}),s=l(()=>t.tasks.filter((f)=>!f.done).length);K(()=>{localStorage.setItem(Vs,JSON.stringify(t.tasks)),a.value=!0;let f=setTimeout(()=>a.value=!1,1200);H(()=>clearTimeout(f))});let r=(f)=>de(()=>{t.tasks=[...t.tasks,{id:t.nextId,title:f,done:!1}],t.nextId++}),i=(f)=>t.tasks=t.tasks.map((y)=>y.id===f?{...y,done:!y.done}:y),h=(f)=>t.tasks=t.tasks.filter((y)=>y.id!==f),g=()=>t.tasks=t.tasks.filter((f)=>!f.done);return zi("My tasks",()=>{Bi({onAdd:r}),Ui({filter:n}),U(()=>{te(o,(f)=>{qi({task:f,onToggle:()=>i(f.id),onRemove:()=>h(f.id)})})}),Y(()=>o.value.length===0,()=>{_i({filter:n})}),c({class:"row hint"},()=>{x(l(()=>`${s.value} left`)),x({textContent:"Saved",style:{visibility:l(()=>a.value?"visible":"hidden")}}),T({textContent:"Clear done",onclick:g})})})}var Gs={count:Wt,counter:ba,"home-components":Pt,"home-computed":Ft,"home-each":Rt,"home-effects":Lt,"home-elements":$t,"home-match":It,"home-resource":Vt,"home-show":Gt,"home-stores":Ot,"tutorial-1":wa,"tutorial-2":va,"tutorial-3":ka,"tutorial-4":xa,"tutorial-5":Sa,"tutorial-6":Ta};function Os(e){let t=Gs[e],n=Te.demos[e];return c({class:"demo"},()=>{if(c({class:"demo-head"},()=>{x({class:"demo-dot"}),x("Live result")}),c({class:"demo-preview"},(a)=>{if(t){t();let o=Hn("h1",a);for(let s of o.ok?o.value:[])s.setAttribute("role","heading"),s.setAttribute("aria-level","2")}else p(`Unknown demo "${e}".`)}),n)gn(n,"ts",`demos/${e}.ts`)})}var Ji={note:"Note",tip:"Tip",important:"Important",warning:"Warning",caution:"Caution"};function Aa(e,t){return e.map((n)=>{switch(n.type){case"text":return document.createTextNode(n.text);case"code":{let a=document.createElement("code");return a.textContent=n.text,a}case"strong":case"em":{let a=document.createElement(n.type);return a.append(...Aa(n.children,t)),a}case"link":{let a=document.createElement("a"),o=Is(n.href,t);if(o.kind==="external")a.href=o.href,a.target="_blank",a.rel="noopener noreferrer",a.className="external";else a.href=o.route;return a.append(...Aa(n.children,t)),a}}})}function jt(e,t,n){e.append(...Aa(Et(t),n))}function Yi(e,t,n,a){let o=(r)=>{if(jt(r,t,a),e>1)F({class:"anchor",href:`#/${a}#${n}`,ariaLabel:`Link to ${xe(t)}`,textContent:"#"})},s=xe(t);if(e===1)X({id:n,class:"page-title",ariaLabel:s},o);else if(e===2)he({id:n,ariaLabel:s},o);else if(e===3)Je({id:n,ariaLabel:s},o);else wo({id:n,ariaLabel:s},o)}function nt(e,t,n=!1){for(let a of e)switch(a.type){case"heading":Yi(a.level,a.text,a.id,t);break;case"paragraph":if(n)c({class:"tight"},(o)=>jt(o,a.text,t));else p((o)=>jt(o,a.text,t));break;case"code":gn(a.code,a.lang,/title="([^"]+)"/.exec(a.meta)?.[1]);break;case"list":{let o=()=>{for(let s of a.items)N(()=>nt(s,t,s.length===1||s.every((r)=>r.type!=="paragraph"||r===s[0])))};if(a.ordered)ft({start:a.start},o);else U(o);break}case"quote":if(a.callout){let o=a.callout;c({class:`callout callout-${o}`,role:"note"},()=>{p({class:"callout-title",textContent:Ji[o]}),nt(a.blocks,t)})}else xo(()=>nt(a.blocks,t));break;case"table":c({class:"table-wrap"},(o)=>{Ct(o,"Table"),cn(()=>{un(()=>gt(()=>a.head.forEach((s,r)=>{let i={textAlign:a.align[r]||"left"};if(s==="")At({style:i});else mt({style:i,scope:"col"},(h)=>jt(h,s,t))}))),hn(()=>{for(let s of a.rows)gt(()=>s.forEach((r,i)=>At({style:{textAlign:a.align[i]||"left"}},(h)=>jt(h,r,t))))})})});break;case"hr":To();break;case"demo":Os(a.name);break}}var Xi=()=>We(Oe(()=>decodeURIComponent(location.hash)),location.hash),Ds=()=>{let e=Xi();if(!e.startsWith("#/"))return{slug:"",anchor:e.slice(1)};let[t="",n=""]=e.slice(2).split("#");return{slug:t.replace(/\/$/,""),anchor:n}},wn=l(S(location.hash)),Le=l(()=>(wn.value,Ds()));function Ea(e){let t=e?me(`#${CSS.escape(e)}`):void 0;if(t?.ok)t.value.scrollIntoView();else window.scrollTo(0,0)}function Ns(){let e=location.hash&&!location.hash.startsWith("#/")?location.hash:"",t=e?ga(e.slice(1)):null;if(t)history.replaceState(null,"",t);else if(e)et().then(()=>{let n=location.hash===e?ga(e.slice(1)):null;if(!n)return;history.replaceState(null,"",n),wn.value=location.hash});wn.value=location.hash,window.addEventListener("hashchange",()=>wn.value=location.hash),document.addEventListener("click",(n)=>{if(!(n.target instanceof Element))return;let a=Kn("a[href^='#']",n.target);if(!a.ok||a.value.getAttribute("href")!==location.hash)return;Ea(Ds().anchor)})}var at;function Ma(){if(!at||at.open)return;et(),at.showModal();let e=me("input",at);if(e.ok)e.value.select()}function js(){document.addEventListener("keydown",(e)=>{if(e.key==="k"&&(e.metaKey||e.ctrlKey))e.preventDefault(),Ma()})}function Hs(){let e=l(S("")),t=l(S(0)),n=l(()=>(Re.value,Ps(fa,e.value))),a=(s)=>{at?.close(),location.hash=s},o=Eo({class:"search",ariaLabel:"Search the docs"},()=>{c({class:"search-box"},()=>{Ce("search"),B({type:"text",role:"combobox",ariaExpanded:l(()=>n.value.length>0?"true":"false"),ariaControls:"search-results",ariaActiveDescendant:l(()=>n.value.length>0?`search-hit-${t.value}`:void 0),ariaAutoComplete:"list",placeholder:"Search the docs",ariaLabel:"Search the docs",autocomplete:"off",spellcheck:!1,value:e,oninput:(s)=>{e.value=s.currentTarget.value,t.value=0},onkeydown:(s)=>{let r=n.value.length;if(s.key==="ArrowDown"&&r)s.preventDefault(),t.value=(t.value+1)%r;else if(s.key==="ArrowUp"&&r)s.preventDefault(),t.value=(t.value-1+r)%r;else if(s.key==="Enter"){let i=n.value[t.value];if(!i)return;s.preventDefault(),a(i.doc.href)}}}),Xe("Esc")}),c({class:"search-results",id:"search-results",role:"listbox",ariaLabel:"Search results"},()=>{te(n,(s,r)=>{F({role:"option",id:`search-hit-${r}`,tabIndex:-1,ariaSelected:l(()=>t.value===r?"true":"false"),href:s.doc.href,class:l(()=>t.value===r?"hit active":"hit"),onclick:()=>at?.close(),onmouseenter:()=>t.value=r},()=>{if(x({class:"hit-page",textContent:s.doc.kind==="api"?"API":s.doc.pageTitle}),x({class:"hit-title",textContent:s.doc.heading}),s.snippet){let[i,h,g]=s.snippet;x({class:"hit-snippet"},(f)=>{let y=document.createElement("mark");y.textContent=h,f.append(i,y,g)})}})})}),Y(()=>e.value.trim()!==""&&n.value.length===0,()=>{p({class:"search-empty",textContent:l(()=>`No results for “${e.value.trim()}”.`)})}),Y(()=>e.value.trim()==="",()=>{p({class:"search-empty",textContent:"Search guides, the tutorial and the API reference."})}),c({class:"search-foot"},()=>{x(()=>{Xe("↑"),Xe("↓"),x(" to move")}),x(()=>{Xe("↵"),x(" to open")})})});return o.addEventListener("click",(s)=>{if(s.target===o)o.close()}),at=o,o}var bt=l(S(!1));function Bs(){return ko({class:"topbar"},()=>{c({class:"topbar-inner"},()=>{T({class:"icon-btn menu-btn",ariaLabel:"Toggle navigation",ariaExpanded:l(()=>bt.value?"true":"false"),onclick:()=>bt.value=!bt.value},()=>{Ce("menu")}),F({class:"brand",href:"#/"},()=>{yo({src:"assets/logo.svg",alt:"",width:26,height:26}),x({class:"brand-name",textContent:"fia"}),x({class:"version",textContent:`v${Dt}`})}),pn({class:"topnav",ariaLabel:"Main"},()=>{let e=(t,n,a)=>F({href:n,textContent:t,class:l(()=>a(Le.value.slug)?"active":"")});e("Docs","#/introduction",(t)=>t!==""&&!t.startsWith("tutorial")&&t!=="api"),e("Tutorial","#/tutorial/1-first-app",(t)=>t.startsWith("tutorial")),e("API","#/api",(t)=>t==="api"),F({href:ma,textContent:"Components"})}),c({class:"topbar-actions"},()=>{T({class:"search-trigger",ariaKeyShortcuts:"Control+K Meta+K",onclick:Ma},()=>{Ce("search",16),x({class:"search-trigger-label",textContent:"Search"}),Xe({class:"search-trigger-kbd",textContent:navigator.platform.startsWith("Mac")?"⌘K":"Ctrl K"})}),F({class:"icon-btn",href:Ze,target:"_blank",rel:"noopener noreferrer",ariaLabel:"Fia on GitHub"},()=>{Ce("github")}),T({class:"icon-btn",ariaLabel:l(()=>Se.value==="dark"?"Switch to light theme":"Switch to dark theme"),onclick:Yo},(e)=>{K(()=>{e.replaceChildren(Ce(Se.value==="dark"?"sun":"moon"))})})})})})}function Zi(){return pn({class:"sidebar",ariaLabel:"Documentation"},()=>{for(let e of yn)c({class:"sidebar-section"},()=>{p({class:"sidebar-title",textContent:e.title}),U(()=>{for(let t of e.pages){let n=Nt.get(t.slug);if(!n)continue;N(()=>{F({href:`#/${n.slug}`,textContent:n.title.replace(/^\d+\.\s*/,""),class:l(()=>Le.value.slug===n.slug?"active":""),ariaCurrent:l(()=>Le.value.slug===n.slug?"page":void 0),onclick:()=>{bt.value=!1}})})}})})})}function Qi(e){let t=e.headings.filter((s)=>s.level<=3),n=t[0];if(!n||t.length<2)return;let a=l(S(n.id));vo({class:"outline",ariaLabel:"On this page"},()=>{p({class:"outline-title",textContent:"On this page"}),U(()=>{for(let s of t)N({class:s.level===3?"sub":""},()=>{F({href:`#/${e.slug}#${s.id}`,textContent:s.text,class:l(()=>a.value===s.id?"active":"")})})})});let o=()=>{let s=n.id;for(let r of t){let i=me(`#${CSS.escape(r.id)}`);if(i.ok&&i.value.getBoundingClientRect().top<window.innerHeight*.25)s=r.id}a.value=s};window.addEventListener("scroll",o,{passive:!0}),H(()=>window.removeEventListener("scroll",o))}function el(e){if(!e.prev&&!e.next)return;pn({class:"pager",ariaLabel:"Previous and next page"},()=>{if(e.prev){let t=e.prev;F({class:"pager-link prev",href:`#/${t.slug}`},()=>{x({class:"pager-label",textContent:"Previous"}),x({class:"pager-title",textContent:t.title})})}else x();if(e.next){let t=e.next;F({class:"pager-link next",href:`#/${t.slug}`},()=>{x({class:"pager-label",textContent:"Next"}),x({class:"pager-title",textContent:t.title})})}})}function tl(e){let t=Nt.get(e);dn({class:"docs-main"},()=>{if(!t){ln({class:"prose"},()=>{p({class:"eyebrow",textContent:"404"}),nt([{type:"heading",level:1,text:"Page not found",id:"not-found"},{type:"paragraph",text:"That page doesn't exist (any more). Try [the introduction](#/introduction) or search with Ctrl K."}],"")});return}if(t.slug!==Qe){Ks(t);return}et(),ne(()=>Re.value,{ready:()=>Ks(t),failed:()=>zs(t,"failed"),_:()=>zs(t,"loading")})})}function Ks(e){ln({class:"prose"},()=>{p({class:"eyebrow",textContent:e.section}),nt(e.blocks,e.slug),el(e),oa({class:"page-meta"},()=>{let t=e.file?`${Ze}/edit/main/${e.file}`:`${Ze}/tree/main/src/core`;F({href:t,target:"_blank",rel:"noopener noreferrer"},()=>{Ce("edit",14),x(e.file?"Edit this page on GitHub":"Generated from the JSDoc in src/core")})})}),Qi(e)}function zs(e,t){ln({class:"prose"},()=>{if(p({class:"eyebrow",textContent:e.section}),nt([{type:"heading",level:1,text:e.title,id:"api-reference"}],e.slug),t==="loading"){p({role:"status",textContent:"Loading the API reference…"});return}p({role:"alert"},()=>{x("The API reference didn't load. Check your connection and "),T({class:"link-button",textContent:"try again",onclick:()=>void et()}),x(", or read "),F({href:"api.md",textContent:"the reference as Markdown"}),x(".")})})}function Us(){return c({class:"docs"},()=>{c({class:"scrim",onclick:()=>{bt.value=!1}}),Zi(),te(()=>[Le.value.slug],(e)=>tl(e))})}function vn(){return oa({class:"site-footer"},()=>{c({class:"site-footer-inner"},()=>{x(`Fia v${Dt} · MIT licensed · This site is built with Fia.`),c({class:"site-footer-links"},()=>{F({href:ma,textContent:"Components"}),F({href:Ze,target:"_blank",rel:"noopener noreferrer",textContent:"GitHub"}),F({href:"https://jsr.io/@fia/core",target:"_blank",rel:"noopener noreferrer",textContent:"JSR"}),F({href:"llms.txt",textContent:"llms.txt"})})})})}function qs(e=bt){K(()=>{let{slug:t,anchor:n}=Le.value;e.value=!1;let a=Nt.get(t);document.title=t===""?"Fia · Reactive UI in plain TypeScript":`${a?.title??"Not found"} · Fia`,requestAnimationFrame(()=>Ea(n))}),K(()=>{if(Re.value!=="ready")return;let{slug:t,anchor:n}=Le.peek();if(t!==Qe||!n)return;requestAnimationFrame(()=>{let a=me(`#${CSS.escape(n)}`);if(a.ok)a.value.scrollIntoView()})}),K(()=>{document.body.classList.toggle("nav-open",e.value)})}var Ca=[{title:"A picture nobody described",body:"Someone who can't see it never learns what it shows.",source:`// @ts-expect-error
img({ src: "team.jpg" });`,by:"TypeScript",error:"alt is missing.",fix:"Say what the picture shows.",fixed:'img({ src: "team.jpg", alt: "The team on a hike" });'},{title:"A field without a label",body:"A screen reader says “edit text”, and not what to type.",source:'input({ type: "email" }); // ❌ W205',by:"fia-analyzer",error:"input() has no label.",fix:"Wrap it in label().",fixed:`label(() => {
  span("Email");
  input({ type: "email" });
});`},{title:"A menu that needs a mouse",body:"Someone using a keyboard can't open it.",source:`const isOpen = $(Mut(false)); // @hide
const openMenu = (): void => { isOpen.value = true; }; // @hide
div({ onclick: openMenu }, () => { // ❌ W219
  p("Menu");
});`,by:"fia-analyzer",error:"The onclick on div() works only with a mouse.",fix:"Use button().",fixed:`const isOpen = $(Mut(false)); // @hide
const openMenu = (): void => { isOpen.value = true; }; // @hide
button("Menu", openMenu);`},{title:"An icon without a name",body:"A screen reader says “button”, and not what it does.",source:`const close = (): void => {}; // @hide
button({ onclick: close }, () => { // ❌ W203
  span("×", { ariaHidden: true });
});`,by:"fia-analyzer",error:"button() has no name.",fix:"Name it with ariaLabel.",fixed:`const close = (): void => {}; // @hide
button({ ariaLabel: "Close", onclick: close }, () => {
  span("×", { ariaHidden: true });
});`},{title:"Text too pale to read",body:"Light grey on white disappears for many people, and for everyone in the sun.",source:`p("Sold out", { // ❌ W224
  style: { color: "#aaaaaa", backgroundColor: "#ffffff" },
});`,by:"fia-analyzer",error:"The contrast is 2.32:1. Text needs at least 4.5:1.",fix:"Darken the text.",fixed:`p("Sold out", {
  style: { color: "#595959", backgroundColor: "#ffffff" },
});`},{title:"A video without captions",body:"Someone who can't hear it misses what is said.",source:'video({ src: "talk.mp4", controls: true }); // ❌ W225',by:"fia-analyzer",error:"video() has no captions.",fix:"Add a captions track.",fixed:`video({ src: "talk.mp4", controls: true }, () => {
  track({ kind: "captions", src: "talk.vtt", srclang: "en", label: "English" });
});`}],Wa={title:"A number that never changes",body:"The value is read once, so the page keeps showing the first one.",source:`const count = $(Mut(0));

p(count.value); // ❌ W104
button("Add one", () => count.value++);`,by:"fia-analyzer",error:"p() shows its first value and never updates.",fix:"Pass the signal itself.",fixed:`const count = $(Mut(0)); // @hide
p(count);`},Ht={title:"It follows every function call",body:"In Fia, what you call inside an element goes inside it. fia-analyzer follows those calls in order, however many functions deep, and checks that elements end up under a parent that allows them.",source:`const Item = () => div("Milk");
const Items = () => Item();

ul(() => {
  Items(); // ❌ W114
});`,by:"fia-analyzer",error:"Items() → Item() → div(): <div> cannot be a direct child of <ul>.",fix:"Use li().",fixed:`const Item = () => li("Milk");
const Items = () => Item(); // @hide
ul(() => { Items(); }); // @hide`},Pa=[{title:"A failure nobody handles",body:"Saving can fail. Here, the person using the page would never know.",source:`declare function save(): Promise<import("fia").Result<void, "offline">>; // @hide
button("Save", () => {
  save(); // ❌ W109
});`,by:"fia-analyzer",error:"save() can fail, and nothing checks whether it did.",fix:"Check the result.",fixed:`declare function save(): Promise<import("fia").Result<void, "offline">>; // @hide
button("Save", async () => {
  const saved = await save();
  if (!saved.ok) alert("Not saved. Try again.");
});`},{title:"An error shown as data",body:"When the server fails, fetch() still hands over its answer. Here, the page takes the error message for the user.",source:`const user = resource((signal) =>
  fetch("/api/me", { signal }).then((r) => r.json()) // ❌ W126
);`,by:"fia-analyzer",error:"fetch() gives a 500 as a normal answer, and its json() can be anything.",fix:"Use fetchJson, and say what a user looks like.",fixed:`declare const isUser: (value: unknown) => value is { name: string }; // @hide
const user = resource((signal) =>
  fetchJson("/api/me", isUser, { signal })
);`},{title:"A button that also sends the form",body:"In HTML, a button in a form submits it unless you say otherwise.",source:`const sendOrder = (e: SubmitEvent): void => e.preventDefault(); // @hide
const addItem = (): void => {}; // @hide
form({ onsubmit: sendOrder }, () => {
  button("Add an item", addItem); // ❌ W120
  button("Order", { type: "submit" });
});`,by:"fia-analyzer",error:"button() runs its click handler and also submits the form.",fix:'Add type: "button".',fixed:`const addItem = (): void => {}; // @hide
button("Add an item", { type: "button" }, addItem);`},{title:"A listener that stays behind",body:"The menu goes away, but its listener doesn't. Every new menu adds one more.",source:`const onKey = (): void => {}; // @hide
const Menu = () => {
  document.addEventListener("keydown", onKey); // ❌ W121
  nav(() => a("/", "Home"));
};`,by:"fia-analyzer",error:"This listener stays after the component is removed.",fix:"Remove it with the component.",fixed:`const onKey = (): void => {}; // @hide
document.addEventListener("keydown", onKey);
onCleanup(() => document.removeEventListener("keydown", onKey));`},{title:"A list that does extra work",body:"The chosen team is looked up again for every person.",source:`const people = $([{ name: "Ada", team: 1 }, { name: "Alan", team: 2 }]); // @hide
const team = $(Mut(1)); // @hide
const members = $(() =>
  people.filter((person) => person.team === team.value) // ❌ P302
);`,by:"fia-analyzer",error:"team.value is read once per person, and never changes in between.",fix:"Read it once, before the loop.",fixed:`const people = $([{ name: "Ada", team: 1 }, { name: "Alan", team: 2 }]); // @hide
const team = $(Mut(1)); // @hide
const members = $(() => {
  const chosen = team.value;
  return people.filter((person) => person.team === chosen);
});`}],Fa=[{title:"An event knows its element",body:"The handler is on an input, so e.currentTarget is that input, with a value.",source:`input({
  ariaLabel: "Search",
  oninput: (e) => {
    // @ts-expect-error
    console.log(e.currentTarget.valeu);
  },
});`,by:"TypeScript",error:"valeu does not exist on HTMLInputElement.",fix:"Did you mean value?",fixed:`input({ // @hide
  ariaLabel: "Search", // @hide
  oninput: (e) => { // @hide
console.log(e.currentTarget.value);
  }, // @hide
}); // @hide`},{title:"One prop decides the others",body:"A number field has a highest value. A checkbox doesn't.",source:`input({ type: "number", ariaLabel: "Guests", max: 8 });

// @ts-expect-error
input({ type: "checkbox", ariaLabel: "Pets", max: 8 });`,by:"TypeScript",error:"A checkbox takes no max.",fix:"Remove it.",fixed:'input({ type: "checkbox", ariaLabel: "Pets" });'},{title:"A role decides them too",body:"A switch is checked or not. Only a toggle button is pressed.",source:`const isOn = $(Mut(false)); // @hide
button("Bold", { ariaPressed: isOn });

// @ts-expect-error
button("Dark", { role: "switch", ariaPressed: isOn });`,by:"TypeScript",error:"A switch takes no ariaPressed.",fix:"Use ariaChecked.",fixed:`const isOn = $(Mut(false)); // @hide
button("Dark", { role: "switch", ariaChecked: isOn });`},{title:"State changes only where you allow it",body:"You name what may change, here the score. The rest is read-only.",source:`const player = $({ name: "Ada", score: 0 }, "score");

player.score++;
// @ts-expect-error
player.name = "Grace";`,by:"TypeScript",error:"name is a read-only property.",fix:"If it should change, name it too.",fixed:'const player = $({ name: "Ada", score: 0 }, "name", "score");'},{title:"Each case knows its own data",body:"A sent order has a day, and a lost one has a reason. Forget a case, and that is an error too.",source:'declare const order: Signal<{ status: "sent"; day: string } | { status: "lost"; reason: string }>; // @hide\nMatch(order, "status", {\n  sent: (o) => p(`Arrives ${o.value.day}`),\n  // @ts-expect-error\n  lost: (o) => p(`Lost: ${o.value.day}`),\n});',by:"TypeScript",error:"A lost order has no day.",fix:"Show the reason.",fixed:'declare const order: Signal<{ status: "sent"; day: string } | { status: "lost"; reason: string }>; // @hide\nMatch(order, "status", { // @hide\n  sent: (o) => p(`Arrives ${o.value.day}`), // @hide\nlost: (o) => p(`Lost: ${o.value.reason}`),\n}); // @hide'},{title:"A request knows how it can fail",body:"No connection, an error status, too much time: each failure has its own type, down to the status code.",source:`const saved = await fetchOk("/api/save", { method: "POST" });

if (!saved.ok && saved.error.kind === "status") {
  // @ts-expect-error
  if (saved.error.status === 440) alert("Sign in again.");
}`,by:"TypeScript",error:"440 is not an HTTP status.",fix:"Use 401.",fixed:`const saved = await fetchOk("/api/save", { method: "POST" }); // @hide
if (!saved.ok && saved.error.kind === "status") { // @hide
if (saved.error.status === 401) alert("Sign in again.");
} // @hide`},{title:"A list knows its items",body:"The types come from the data itself, all the way into the row.",source:`const cart = $([{ name: "Tea", price: 4 }]);

ul(() => {
  // @ts-expect-error
  Each(cart, (item) => li(item.nmae));
});`,by:"TypeScript",error:"nmae does not exist on the item.",fix:"Use name.",fixed:`const cart = $([{ name: "Tea", price: 4 }]); // @hide
ul(() => { // @hide
Each(cart, (item) => li(item.name));
}); // @hide`}],dm=[Wa,Ht,...Pa,...Ca,...Fa];var kn=16,nl=200,al=0;function xn(e){let t=`problem-${++al}`,n=e.source.split(`
`),a=n.findIndex((i)=>i.includes("❌")),o=a>=0?a:n.findIndex((i)=>i.includes("@ts-expect-error"))+1,s=(n[o]??"").replace(/\s*\/\/ ❌.*$/,""),r=Mt(n.with(o,s).join(`
`)).split(`
`);return c(()=>{let i,h=()=>clearTimeout(i),g=()=>{if(h(),!u.matches(":popover-open"))u.showPopover();let m=b.getBoundingClientRect(),{offsetWidth:w,offsetHeight:A}=u,M=m.bottom+A+kn>innerHeight&&m.top>A+kn;u.style.top=`${scrollY+(M?m.top-A-4:m.bottom+4)}px`,u.style.left=`${scrollX+Math.max(kn,Math.min(m.left,document.documentElement.clientWidth-w-kn))}px`},f=()=>{if(h(),u.matches(":popover-open"))u.hidePopover()},y=()=>{h(),i=setTimeout(()=>{if(document.activeElement!==b)f()},nl)};H(h);let b;Tt({class:"code-lines"},()=>{Ye(()=>{for(let m of r)x({class:"line"},(w)=>{if(m!==s){yt(w,`${m}
`,"ts");return}let A=m.trimStart();w.append(m.slice(0,m.length-A.length)),b=T({type:"button",class:"wrong",ariaLabel:`${A} (has a problem)`,ariaDescribedBy:t,onmouseenter:g,onmouseleave:y,onfocus:g,onblur:f,onclick:g},(M)=>yt(M,A,"ts")),w.append(`
`)})})});let u=c({id:t,class:"problem",popover:"auto",onmouseenter:h,onmouseleave:y},()=>{p(()=>{pt(e.error),x({class:"by",textContent:` ${e.by}`})}),p({class:"fix",textContent:`Fix: ${e.fix}`}),Ko(Mt(e.fixed))})})}var{benchmark:$e}=Te,_s=(e)=>$e.frameworks.find(({name:t})=>t===e)?.score??NaN,ol=Math.round((_s("Fia")/_s("Vanilla JS")-1)*100);function sl(){let e=$e.frameworks.toSorted((n,a)=>n.score-a.score),t=Math.max(...e.map(({score:n})=>n));ft({class:"speed-bars"},()=>{for(let{name:n,version:a,score:o}of e)N({class:n==="Fia"?"fia":""},()=>{x({class:"speed-name"},()=>{if(pt(n),a)x(` ${a}`)}),x({class:"speed-track"},()=>{x({class:"speed-bar",style:{width:`${o/t*100}%`}}),x({class:"speed-value",textContent:`${o.toFixed(2)}×`})})})})}function rl(){Ao({class:"speed-all"},()=>{bo("See all nine tests, in milliseconds"),c({class:"table-wrap",tabIndex:0,role:"region",ariaLabel:"Results of all nine tests"},()=>{cn(()=>{So("Median milliseconds. Lower is better."),un(()=>{gt(()=>{mt({scope:"col",textContent:"Test"});for(let{name:e,version:t}of $e.frameworks)mt({scope:"col",class:e==="Fia"?"fia":"",textContent:`${e} ${t}`.trim()})})}),hn(()=>{for(let{name:e,ms:t}of $e.tests)gt(()=>{mt({scope:"row",textContent:e}),t.forEach((n,a)=>At({class:$e.frameworks[a]?.name==="Fia"?"fia":"",textContent:n.toFixed(1)}))})})})})})}function Js(){ae({class:"band speed"},()=>{he("How fast Fia is"),p({class:"band-lead",textContent:`We timed the same table app in each framework: creating, changing, swapping and removing rows in Chrome. Fia takes ${ol}% longer than plain JavaScript with no framework.`}),p({class:"speed-note",textContent:"Shorter is better. The score compares each one's time with the fastest in every test, so 1.00× means fastest at everything."}),sl(),rl(),p({class:"speed-note"},()=>{x(`js-framework-benchmark, keyed, Chrome ${$e.chrome} on ${$e.cpu}, ${$e.date}. Medians of at least ${$e.samples} runs per test. Your numbers will differ. `),F(`${Ze}/tree/main/bench/frameworks`,"How it was measured, and every sample")})})}var Ys="bun create fia my-app";function ze(e,t){return F({class:"more",href:e},()=>{x(t),Ce("arrowRight",16)})}function il(){ae({class:"band hero"},()=>{X(()=>{x("Almost vanilla. "),x("Safe for agents.")}),p({class:"lead",textContent:"No dependencies, no compiler, no JSX, no virtual DOM. Just TypeScript."}),c({class:"hero-actions"},()=>{F({class:"btn primary",href:"#/tutorial/1-first-app",textContent:"Start the tutorial"}),F({class:"btn",href:"#/introduction",textContent:"Read the docs"})}),p({class:"status",textContent:`v${Dt}, under active development: APIs may change.`})})}function Ra(e,t,n){c(()=>{he(e),pt(t),p(n)})}function ll(){let{all:e,accessibility:t}=Te.caught,n=((Te.sizes.find((a)=>a.name==="full")?.gzip??0)/1024).toFixed(1);ae({class:"band strengths",ariaLabel:"Why Fia"},()=>{Ra("Fast",`${n} KB`,"That's all of Fia, gzipped. When something changes, only that spot on the page is updated."),Ra("Reliable",`${e}`,"kinds of mistakes are caught before the code runs."),Ra("Accessible",`${t}`,"accessibility rules are checked before the code runs.")})}function La(e){U({class:"mistakes"},()=>{for(let t of e)N(()=>{c(()=>{Je(t.title),p(t.body)}),xn(t)})})}function dl(){ae({class:"analyzer"},()=>{c({class:"band"},()=>{c({class:"analyzer-row"},()=>{c(()=>{p({class:"analyzer-name",textContent:"fia-analyzer"}),he("It reads your code before anyone runs it"),p({class:"band-lead",textContent:"Some mistakes look fine to TypeScript. fia-analyzer finds them: numbers that never update, failures nobody handles, slow code, and pages some people can't use. It comes with Fia and adds nothing to your bundle."}),p({class:"hint",textContent:"Point at a red line, or tap it, to see the problem and the fix."}),ze("#/guide/type-safety#fia-check","What fia-analyzer finds")}),xn(Wa)}),c({class:"analyzer-row"},()=>{c(()=>{Je(Ht.title),p({class:"band-lead",textContent:Ht.body}),ze("#/guide/type-safety#dom-nesting","How nesting is checked")}),xn(Ht)}),La(Pa)})})}function cl(){ae({class:"band"},()=>{he("Accessibility is checked before the code runs"),p({class:"band-lead",textContent:"Fia stops code that would leave someone out, and says how to fix it. The rules follow WCAG 2.2 level AA, the level accessibility laws point to."}),La(Ca),ze("#/guide/accessibility","How Fia checks accessibility")})}function hl(){ae({class:"band types"},()=>{he("Fia works out the types for you"),p({class:"band-lead",textContent:"None of the code below names a type. Fia infers what each element, event and value can be from what you wrote, and TypeScript stops what doesn't fit."}),La(Fa),ze("#/guide/type-safety","What Fia's types check")})}function ul(){ae({class:"band"},()=>{he("An early error is a cheap error"),c({class:"helps"},()=>{c(()=>{Je("For developers"),p("You see the mistake while you build, with the line it's on and what to change. There's less to track down later, and less for a visitor to find."),ze("#/guide/type-safety","See what Fia checks")}),c(()=>{Je("For coding agents"),p("An agent can't always see that a page is broken, but it can read an error. The error says what to change, so the agent fixes the cause instead of spending tokens hunting for it."),ze("#/agents","Set up an agent")})})})}function pl(){ae({class:"band start"},()=>{he("Start a new app"),c({class:"install-line"},()=>{Ye(Ys),ca(Ys)}),c({class:"start-actions"},()=>{ze("#/tutorial/1-first-app","Start the tutorial"),ze("#/installation","Other ways to install")})})}function Xs(){return dn({class:"home"},()=>{il(),ae({class:"band tight",ariaLabel:"Examples"},()=>{$s()}),ll(),Js(),dl(),cl(),hl(),ul(),pl(),vn()})}Ns();var ml=()=>(Jo(),qs(),c({class:"app"},()=>{Bs(),Y(()=>Le.value.slug==="",{then:()=>Xs(),else:()=>{Us(),vn()}}),Hs()})),Zs=Po(ml,"#app");if(!Zs.ok)console.error(Zs.error.message);js();
