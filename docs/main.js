function z(e,t){return`[Fia ${e}] ${t} See https://o-sofos.github.io/fia/#/errors#${e.toLowerCase()}`}var A=void 0;var We=0,De=[],it=[],lt=[],Ut=[],_t=[],T=void 0,ot=0,le=0,Ie=[],tt=!1,ne=void 0;function ct(e){let t=P;if(t!==void 0)if(t.owned===void 0)t.owned=[e];else t.owned.push(e)}function qt(){return{owned:void 0,parent:P,context:void 0}}var P=void 0;function N(e){ct(e)}function Ne(){return P}function dt(e){let t=qt();return Me(t,()=>me(()=>e(()=>ce(t))))}function Me(e,t){let n=P;P=e;try{return t()}finally{P=n}}function ce(e){let t=e.owned;if(!t)return;e.owned=void 0;for(let n=t.length-1;n>=0;n--){let a=t[n];if(typeof a==="function")a();else a.dispose()}}var zt=Symbol("fia.catch");function ja(e,t){for(;e!==void 0;e=e.parent){let n=e.context?.[zt];if(n!==void 0)return n(t),!0}return!1}function Oe(e){rt++;try{return me(e)}finally{rt--}}var rt=0;function me(e){let t=T;T=void 0;try{return e()}finally{T=t}}function Ha(e){if(P!==void 0&&rt===0)A("W104",e)}function Ke(e){let t={notify(){},deps:[],depVersions:[],depSlots:[],runStart:++We},n=T;T=t;try{e()}catch{}finally{T=n}let a=t.deps.length>0;return ke(t),a}function Jt(e){let t=T;if(t!==void 0)Yt(t,e)}function Yt(e,t){if(t.trackedAt>e.runStart){if(t.tracker===e||e.deps.includes(t)){t.tracker=e;return}}let n=e.deps.length,a=t.subs.length;if(e.deps===lt)e.deps=[t],e.depVersions=[t.version],e.depSlots=[a];else e.deps.push(t),e.depVersions.push(t.version),e.depSlots.push(a);if(t.subs===De)t.subs=[e],t.subSlots=[n];else t.subs.push(e),t.subSlots.push(n);t.tracker=e,t.trackedAt=++We}function Le(e){if(A!==void 0&&T!==void 0){if(!("owned"in T))A("W102",e);else if(T.deps.includes(e))A("W106",e)}e.version=++ot;let t=e.subs;for(let n=0;n<t.length;n++)t[n].notify();if(le===0)je()}function je(){if(tt)return;tt=!0;let e,t=!1;for(let n=0;n<Ie.length;n++)try{Ie[n].validate()}catch(a){if(!t)t=!0,e=a}if(Ie.length=0,tt=!1,t)throw e}function Zt(e){let{deps:t,depVersions:n}=e;for(let a=0;a<t.length;a++){let o=t[a];if(o.refresh)o.refresh();if(o.version!==n[a])return!0}return!1}function ke(e){let t=e.deps;if(t.length===0)return;let n=e.depSlots;for(let a=0;a<t.length;a++){let o=t[a],r=n[a],{subs:s,subSlots:i}=o,c=s.pop(),l=i.pop();if(r<s.length)s[r]=c,i[r]=l,c.depSlots[l]=r;else if(r===0&&o.release!==void 0)o.release(o)}t.length=0,e.depVersions.length=0,n.length=0}function Y(e){le++;try{e()}finally{if(--le===0)je()}}function Z(e){let t=O(e);return()=>t.dispose()}class Xt{deps=lt;depVersions=Ut;depSlots=_t;runStart=0;owned=void 0;parent;context=void 0;#t=!0;#o=!1;#r;constructor(e,t){this.#r=e,this.parent=t}notify(){if(this.#t&&!this.#o)this.#o=!0,Ie.push(this)}validate(){if(this.#o=!1,this.#t&&Zt(this))this.run()}run(){if(ne!==void 0)ne("run",this);ce(this),ke(this);let e=T,t=P;this.runStart=++We,T=this,P=this;try{this.#r()}catch(n){if(!ja(this.parent,n))throw n}finally{T=e,P=t}}dispose(){if(!this.#t)return;this.#t=!1,ce(this),ke(this)}}function O(e){if(A!==void 0&&P===void 0)A("W101",e);return Ba(e)}function Ba(e){let t=new Xt(e,P);if(ct(t),ne!==void 0)ne("effect",t);return t.run(),t}var Qt=Symbol("signal"),ut=Symbol("peek"),en=Object.create(Function.prototype,{value:{get(){return this()}},peek:{value(){return this(ut)}},[Qt]:{value:!0}}),Ua=Object.create(en,{value:{get(){return this()},set(e){this(e)}}});function jt(e,t=!1){let n={version:0,subs:De,subSlots:it,tracker:void 0,trackedAt:0},a=e,o=function(r){if(arguments.length>0){if(r===ut)return a;if(t)throw TypeError(qa());if(!Object.is(a,r))a=r,Le(n);return}if(Jt(n),T===void 0&&A!==void 0&&!t)Ha(o);return a};return Object.setPrototypeOf(o,Ua),o}class tn{version=0;subs=De;subSlots=it;tracker=void 0;trackedAt=0;deps=lt;depVersions=Ut;depSlots=_t;runStart=0;#t;#o=void 0;#r=!1;#n=!0;#e=!1;#a=!1;#s=void 0;constructor(e){this.#t=e}notify(){if(this.#n)return;this.#n=!0;let e=this.subs;for(let t=0;t<e.length;t++)e[t].notify()}refresh(){if(!this.#n)return;if(this.#n=!1,this.#r&&!this.#e&&!Zt(this))return;if(this.#e=!1,ne!==void 0)ne("run",this);ke(this);let e=T,t=P;this.runStart=++We,T=this,P=void 0;let n;try{n=this.#t()}catch(a){this.#s=a,this.#a=!0,this.#r=!0,this.version=++ot;return}finally{T=e,P=t}if(!this.#r||this.#a||!Object.is(this.#o,n))this.#o=n,this.#r=!0,this.#a=!1,this.#s=void 0,this.version=++ot}read(e){if(this.refresh(),!e)Jt(this);if(this.#a)throw this.#s;return this.#o}dispose(){ke(this),this.#n=!0,this.#e=!0}}function _a(e){let t=new tn(e);if(ct(t),ne!==void 0)ne("computed",t,t);t.refresh();let n=function(a){return t.read(a===ut)};return Object.setPrototypeOf(n,en),n}var nn=Symbol("mutable"),qa=()=>z("E001","Cannot write a read-only signal. Create it with $(Mut(value)), or derive it with $(() => ...)."),Ht=(e,t,n)=>z(e,`Cannot ${t} the read-only store key "${String(n)}". Make it writable where the store is created: $(obj, "${String(n)}"), $(Mut(obj)) or Mut(value).`);function S(e){return{value:e,[nn]:!0}}function J(e){return e!==null&&typeof e==="object"&&e[nn]===!0}var st=Symbol("reactive-proxy"),$e=Symbol("raw"),nt=Symbol("iterate"),xe=Symbol("items");function an(e){if(T!==void 0&&Re(e))e[xe]}var za={push:!0,pop:!0,shift:!0,unshift:!0,splice:!0,sort:!0,reverse:!0,fill:!0,copyWithin:!0};function Ja(e){return function(...t){let n=T;T=void 0,le++;try{return e.apply(this,t)}finally{if(T=n,--le===0)je()}}}function Bt(e){if(e.length===1){Le(e[0]);return}le++;try{for(let t=0;t<e.length;t++)Le(e[t])}finally{if(--le===0)je()}}function Re(e){return e!==null&&typeof e==="object"&&st in e}function at(e,t){return typeof e==="boolean"?e:e.has(t)}class on{#t=void 0;#o=void 0;#r=void 0;#n;#e;constructor(e,t){this.#n=e,this.#e=t}#a(e){let t=T;if(t===void 0)return;let n=this.#t??=new Map,a=n.get(e);if(a===void 0)a={version:0,subs:De,subSlots:it,tracker:void 0,trackedAt:0},n.set(e,a);Yt(t,a)}#s(e,t,n){let a=this.#o??=new WeakMap,o=a.get(t);if(o!==void 0){let s=n?o.mutable:o.readonly;if(s!==void 0)return s}else o={},a.set(t,o);let r=Te(e,n);if(n)o.mutable=r;else o.readonly=r;return r}get(e,t,n){if(t===$e||t==="$raw")return e;if(t===st)return!0;if(t===xe){if(this.#n)this.#a(xe);return}let a=Reflect.get(e,t,n);if(this.#n&&typeof a==="function"&&za[t]===!0)return(this.#r??={})[t]??=Ja(a);if(this.#a(t),J(a)){let o=a.value;if(o!==null&&typeof o==="object")return this.#s(o,a,!0);return o}if(a!==null&&typeof a==="object"&&!Re(a))return this.#s(a,a,at(this.#e,t));return a}set(e,t,n,a){let o=at(this.#e,t),r=Reflect.get(e,t,a);if(!o&&J(r)){if(r.value===null||typeof r.value!=="object")this.#i(t),o=!0}if(!o)throw TypeError(Ht("E002","write",t));let s=n!==null&&typeof n==="object"&&$e in n?n[$e]:n,i=r!==void 0||Object.prototype.hasOwnProperty.call(e,t);if(i&&Object.is(r,s))return!0;let c=this.#n,l=c?e.length:0;Reflect.set(e,t,s,a);let h=this.#t;if(h===void 0)return!0;let b=h.get(t);if(i&&!c){if(b)Le(b);return!0}let f=[];if(b)f.push(b);if(!i){let y=h.get(nt);if(y)f.push(y)}if(c){let y=h.get(xe);if(y)f.push(y);let u=e.length;if(t!=="length"&&u!==l){let g=h.get("length");if(g)f.push(g)}else if(t==="length"&&u<l)for(let g=u;g<l;g++){let k=h.get(String(g));if(k)f.push(k)}}if(f.length>0)Bt(f);return!0}#i(e){if(this.#e===!1)this.#e=new Set;if(this.#e instanceof Set)this.#e.add(e)}has(e,t){if(t===st||t===$e||t==="$raw")return!0;return this.#a(t),Reflect.has(e,t)}ownKeys(e){if(this.#a(nt),Array.isArray(e))this.#a("length");return Reflect.ownKeys(e)}deleteProperty(e,t){let n=at(this.#e,t);if(!n){let s=Reflect.get(e,t);if(J(s)){if(s.value===null||typeof s.value!=="object")this.#i(t),n=!0}}if(!n)throw TypeError(Ht("E003","delete",t));let a=Reflect.has(e,t),o=Reflect.deleteProperty(e,t),r=this.#t;if(a&&o&&r!==void 0){let s=[],i=r.get(t);if(i)s.push(i);let c=r.get(nt);if(c)s.push(c);if(this.#n){let l=r.get(xe);if(l)s.push(l)}if(s.length>0)Bt(s)}return o}}function Te(e,t=!1){if(t===!1||t instanceof Set&&t.size===0){let o=!1;for(let r in e)if(J(e[r])){o=!0;break}if(Array.isArray(e)&&!o){for(let r=0;r<e.length;r++)if(J(e[r])){o=!0;break}}if(!o){if(Array.isArray(e))for(let r=0;r<e.length;r++){let s=e[r];if(s&&typeof s==="object"&&!J(s)&&!Re(s))e[r]=Te(s,!1)}else for(let r in e){let s=e[r];if(s&&typeof s==="object"&&!J(s)&&!Re(s))e[r]=Te(s,!1)}Object.freeze(e)}}return new Proxy(e,new on(Array.isArray(e),t))}function d(e,...t){if(typeof e==="function")return _a(e);if(e!==null&&typeof e==="object"&&!J(e))return Te(e,new Set(t));if(J(e)){if(typeof e.value==="object"&&e.value!==null)return Te(e.value,!0);return jt(e.value,!1)}return jt(e,!0)}function L(e){return typeof e==="function"&&e[Qt]===!0}var X=0;var K="http://www.w3.org/1999/xhtml",p;var He=[];function Q(e){He.push(e)}function ee(){He.pop()}function V(){let e=He[He.length-1];if(e!==void 0)return e;if(A!==void 0)A("W103");return document.body}function ft(e){let t=p!==void 0?p.region(e):null;if(t!==null)return t;let n=V(),a=document.createComment(e),o=document.createComment(`/${e}`);return n.appendChild(a),n.appendChild(o),{start:a,end:o,cursor:void 0}}function gt(e){let t=e.cursor;if(t===void 0)return;if(e.cursor=void 0,p!==void 0)p.leave(t,e.start);else Ue(e)}function Ue(e){if(e.cursor!==void 0){if(p!==void 0)return;e.cursor=void 0}let t=e.end.parentNode;if(!t)return;if(t.firstChild===e.start&&t.lastChild===e.end&&t.nodeType===1){if(e.start.nextSibling===e.end)return;t.textContent="",t.appendChild(e.start),t.appendChild(e.end);return}let n=e.start.nextSibling;while(n&&n!==e.end){let a=n.nextSibling;t.removeChild(n),n=a}}function mt(e,t){let n=document.createDocumentFragment();if(t!==void 0&&t.cursor!==void 0)p?.enter(n,t.cursor);Q(n);try{return{frag:n,result:me(e)}}finally{if(ee(),t!==void 0)gt(t)}}function Ya(e){let t=[],n=Array(e.length);for(let r=0;r<e.length;r++){let s=e[r];if(s<0)continue;let i=0,c=t.length;while(i<c){let l=i+c>>1;if(e[t[l]]<s)i=l+1;else c=l}n[r]=i>0?t[i-1]:-1,t[i]=r}let a=new Set,o=t.length>0?t[t.length-1]:-1;while(o>=0)a.add(o),o=n[o];return a}function j(e,t,n){let a=ft("Show");if(A!==void 0&&!Ke(e))A("W107","Show");let o=n===void 0?void 0:t,r=n??t,s=typeof r==="function"?r:r.then,i=typeof r==="function"?void 0:r.else,c=(b)=>o?!!o(b):!!b,l,h=d(()=>{let b=e();return l=b,c(b)});O(()=>{let b=h.value;if(Ue(a),!b){if(i)a.end.parentNode?.insertBefore(mt(i,a).frag,a.end);else gt(a);return}let f={last:l,retired:!1};N(()=>{f.retired=!0});let y=d(()=>{if(f.retired)return f.last;let u=e();if(c(u))f.last=u;return f.last});a.end.parentNode?.insertBefore(mt(()=>s(y),a).frag,a.end)})}var ht=new WeakMap,Za=0;function Xa(e,t,n){if(n)return n(e,t);if(typeof e==="object"&&e!==null){if(!ht.has(e))ht.set(e,Za++);return`_o:${ht.get(e)}`}return`${typeof e}:${e}`}function U(e,t,n){let a=ft("Each"),o=[],r=new Map;N(()=>{for(let c of o)ce(c)});let s=(c,l,h)=>{let b={owned:void 0,parent:Ne(),context:void 0,key:h,item:c,first:null,pending:null},f=document.createDocumentFragment(),y=p!==void 0?a.cursor:void 0;if(y!==void 0)p?.enter(f,y);Q(f);try{Me(b,()=>me(()=>t(c,l)))}finally{ee()}let u=f.firstChild;return b.first=(y!==void 0?y.first:null)??u,b.pending=u!==null&&u===f.lastChild?u:f,b};if(A!==void 0&&!Ke(()=>(typeof e==="function"?e():e).length))A("W107","Each");O(()=>{let c=typeof e==="function"&&!Array.isArray(e)?e():e;an(c),me(()=>i(c))});function i(c){let l=Array(c.length),h=new Set,b=new Set;for(let u=0;u<c.length;u++){let g=c[u],k=Xa(g,u,n);if(b.has(k)){console.warn(z("W001",`Each got the key "${String(k)}" twice, so the duplicate is rendered unkeyed. Return a unique id from the key function, or remove duplicates.`)),l[u]=s(g,u,Symbol());continue}b.add(k);let M=r.get(k);if(M&&!h.has(M)&&(!n||M.item===g))h.add(M),l[u]=M;else l[u]=s(g,u,k)}gt(a);let f=a.end.parentNode,y=new Map;if(o.length>0){let u=new Set;for(let g of o)if(g.first)u.add(g.first);for(let g of o){let k=[],M=g.first;while(M&&M!==a.end)if(k.push(M),M=M.nextSibling,M&&u.has(M))break;y.set(g,k)}}if(h.size===0&&o.length>0){for(let u of o)ce(u);Ue(a)}else for(let u of o){if(h.has(u))continue;ce(u);for(let g of y.get(u)??[])g.parentNode?.removeChild(g)}if(f)if(h.size===0){let u=a.end;for(let g=0;g<l.length;g++){let k=l[g].pending;if(k)f.insertBefore(k,u)}}else{let u=new Map;for(let I=0;I<o.length;I++)u.set(o[I],I);let g=l.map((I)=>I.pending?-1:u.get(I)??-1),k=Ya(g),M=a.end;for(let I=l.length-1;I>=0;I--){let Se=l[I];if(Se.pending)f.insertBefore(Se.pending,M);else if(!k.has(I)){let Fe=y.get(Se)??[];if(Fe.length===1)f.insertBefore(Fe[0],M);else if(Fe.length>1){let Kt=document.createDocumentFragment();for(let Ka of Fe)Kt.appendChild(Ka);f.insertBefore(Kt,M)}}if(Se.first)M=Se.first}}for(let u of l)u.pending=null;o=l,r.clear();for(let u of l)r.set(u.key,u)}}var pt=Object.prototype.hasOwnProperty;function Be(e){let t=e===""?NaN:Number(e);return Number.isNaN(t)?void 0:t}function Qa(e){let t=Be(e);if(t!==void 0)return[t,t,!1,!1];let n=e.match(/^(?:([[(])?(.+?)\.\.(.+?)([\])])?|([<>])(=?)(.+))$/);if(!n)return;if(n[5]){let r=Be(n[7]);if(r===void 0)return;let s=!n[6];return n[5]==="<"?[-1/0,r,!1,s]:[r,1/0,s,!1]}let a=Be(n[2]),o=Be(n[3]);return a===void 0||o===void 0?void 0:[a,o,n[1]==="(",n[4]===")"]}function eo(e){let t,n=pt.call(e,"_")?e._:void 0;return(a)=>{let o=String(a);if(pt.call(e,o))return e[o];if(typeof a==="number"){if(!t){t=[];for(let r in e){let s=r!=="_"&&pt.call(e,r)?Qa(r):void 0;if(s)t.push([s,e[r]])}}for(let r=0;r<t.length;r++){let[s,i,c,l]=t[r][0];if((c?a>s:a>=s)&&(l?a<i:a<=i))return t[r][1]}}if(n)return n;throw TypeError(z("E004",`Match has no case for "${o}" and no "_" default. List every value of the matched type, or add _: () => ... for the rest.`))}}function de(e,t,n){let a=ft("Match"),o=n!==void 0,r=o?n:t,s=t,i=eo(r),c,l=d(S(0)),h=typeof e==="function"?e:()=>e.value,b,f;if(A!==void 0&&!Ke(h))A("W107","Match");let y=d(()=>{let u=h();b=u;let g=o&&u!=null?u[s]:u,k=i(g);if(f?.handler===k)f.last=u;return k});return O(()=>{Ue(a);let u=y.value,g={handler:u,last:b,retired:!1};f=g,N(()=>{g.retired=!0});let k=d(()=>{if(g.retired)return g.last;let I=h();return y.value===u?I:g.last}),M=mt(()=>u(k),a);c=M.result,l.value=l.peek()+1,a.end.parentNode?.insertBefore(M.frag,a.end)}),d(()=>(l.value,c))}var to=new Set(["click","dblclick","input","change","keydown","keyup","keypress","mousedown","mouseup","mouseover","mouseout","mousemove","touchstart","touchend","touchmove","focusin","focusout","submit"]),bt=new WeakMap,rn=new Set;function no(e){let t=e.type,n=e.composedPath(),a=!1;try{for(let o=0;o<n.length;o++){let r=n[o];if(!(r instanceof Element))continue;let i=bt.get(r)?.[t];if(!i)continue;if(Object.defineProperty(e,"currentTarget",{configurable:!0,value:r}),a=!0,i(e),e.cancelBubble)break}}finally{if(a)delete e.currentTarget}}function _e(e,t,n){if(X)return;if(to.has(t)){if(!rn.has(t))document.addEventListener(t,no,{capture:!1,passive:!1}),rn.add(t);let a=bt.get(e);if(!a)a={},bt.set(e,a);a[t]=n}else e.addEventListener(t,n)}function ao(e,t){if(X)return;let n=Ne(),a=!1;if(n)N(()=>a=!0);let o=()=>{if(a)return;a=!0;let r=()=>{for(let s of t){let i=s();if(typeof i==="function")N(i)}};if(n)Me(n,()=>Oe(r));else Oe(r)};queueMicrotask(()=>{if(a)return;if(e.isConnected)o();else requestAnimationFrame(o)})}function ae(e,t){let n;Q(e);try{t(e,(a)=>{if(n===void 0)n=[a];else n.push(a)})}finally{ee()}if(n!==void 0)ao(e,n)}function q(e){return(t,n)=>{let a=p!==void 0?p.claim(e,K):null,o=a??document.createElement(e),r,s;if(t===void 0);else if(B(t))s=t;else if(R(t)){if(r=t,n!==void 0)s=n}if(r)H(o,r);if(s)ae(o,s);if(a===null)V().appendChild(o);else p?.close(o);return o}}function E(e){return(t,n,a)=>{let o=p!==void 0?p.claim(e,K):null,r=o??document.createElement(e),s,i,c;if(t===void 0);else if(fe(t)){if(s=t,n===void 0);else if(B(n))c=n;else if(R(n)){if(i=n,a!==void 0)c=a}}else if(B(t))c=t;else if(R(t)){if(i=t,n!==void 0&&B(n))c=n}if(s!==void 0)ge(r,s);if(i)H(r,i);if(c)ae(r,c);if(o===null)V().appendChild(r);else p?.close(r);return r}}function sn(e){return(t,n,a)=>{let o=p!==void 0?p.claim(e,K):null,r=o??document.createElement(e),s,i,c,l;if(t===void 0);else if(fe(t)){s=t;let h=a;if(typeof n==="function")h=n;else if(R(n))c=n;if(h!==void 0)if(ln(h)){if(A!==void 0)A("W105");l=h}else i=h}else if(B(t))l=t;else if(R(t)){if(c=t,n!==void 0&&B(n))l=n}if(s!==void 0)ge(r,s);if(c)H(r,c);if(i)_e(r,"click",i);if(l)ae(r,l);if(o===null)V().appendChild(r);else p?.close(r);return r}}function yt(e){return(t)=>{let n=p!==void 0?p.claim(e,K):null,a=n??document.createElement(e);if(t)H(a,t);if(n===null)V().appendChild(a);else p?.close(a);return a}}function cn(){return(e,t,n)=>{let a=p!==void 0?p.claim("img",K):null,o=a??document.createElement("img"),r,s,i;if(e===void 0);else if(typeof e==="string"){if(r=e,t===void 0);else if(typeof t==="string"){if(s=t,n!==void 0)i=n}else if(R(t))i=t}else if(R(e))i=e;if(r!==void 0){if(a!==null)p?.attr(o,"src");o.src=r}if(s!==void 0){if(a!==null)p?.attr(o,"alt");o.alt=s}if(i)H(o,i);if(a===null)V().appendChild(o);else p?.close(o);return o}}function dn(){return(e,t,n)=>{let a=p!==void 0?p.claim("a",K):null,o=a??document.createElement("a"),r,s,i,c;if(e===void 0);else if(typeof e==="string"){if(r=e,t===void 0);else if(fe(t)){if(s=t,n!==void 0)i=n}else if(R(t))i=t}else if(B(e))c=e;else if(R(e)){if(i=e,t!==void 0&&B(t))c=t}if(r!==void 0){if(a!==null)p?.attr(o,"href");o.href=r}if(s!==void 0)ge(o,s);if(i)H(o,i);if(c)ae(o,c);if(a===null)V().appendChild(o);else p?.close(o);return o}}function fe(e){return typeof e==="string"||typeof e==="number"||L(e)}function ln(e){return typeof e==="function"&&!L(e)&&e.length>=2}var oo={className:"class",htmlFor:"for",httpEquiv:"http-equiv",acceptCharset:"accept-charset",accessKey:"accesskey",autoCapitalize:"autocapitalize",autoComplete:"autocomplete",autoFocus:"autofocus",autoPlay:"autoplay",colSpan:"colspan",contentEditable:"contenteditable",crossOrigin:"crossorigin",dateTime:"datetime",defaultChecked:"checked",defaultValue:"value",encType:"enctype",enterKeyHint:"enterkeyhint",fetchPriority:"fetchpriority",formAction:"formaction",formEnctype:"formenctype",formMethod:"formmethod",formNoValidate:"formnovalidate",formTarget:"formtarget",hrefLang:"hreflang",inputMode:"inputmode",isMap:"ismap",maxLength:"maxlength",minLength:"minlength",noModule:"nomodule",noValidate:"novalidate",playsInline:"playsinline",readOnly:"readonly",referrerPolicy:"referrerpolicy",rowSpan:"rowspan",srcDoc:"srcdoc",srcLang:"srclang",srcSet:"srcset",tabIndex:"tabindex",useMap:"usemap",itemScope:"itemscope",itemType:"itemtype",itemId:"itemid",itemProp:"itemprop",itemRef:"itemref",popoverTarget:"popovertarget",popoverTargetAction:"popovertargetaction",shadowRootMode:"shadowrootmode",shadowRootDelegatesFocus:"shadowrootdelegatesfocus",shadowRootClonable:"shadowrootclonable",shadowRootSerializable:"shadowrootserializable",controlsList:"controlslist",disablePictureInPicture:"disablepictureinpicture",disableRemotePlayback:"disableremoteplayback",allowFullscreen:"allowfullscreen",attributionSrc:"attributionsrc",elementTiming:"elementtiming"},ro={value:!0,checked:!0,selected:!0,muted:!0,currentTime:!0,volume:!0,indeterminate:!0,defaultValue:!0,defaultChecked:!0,textContent:!0,innerText:!0};function so(e){return ro[e]===!0}function io(e,t,n){switch(t){case"value":if("value"in e){let a=String(n??"");if(X&&"defaultValue"in e)e.defaultValue=a;if(p!==void 0&&p.keep(e,"value"))break;e.value=a}break;case"checked":if("checked"in e){if(X)e.defaultChecked=Boolean(n);if(p!==void 0&&p.keep(e,"checked"))break;e.checked=Boolean(n)}break;case"selected":if("selected"in e){if(X)e.defaultSelected=Boolean(n);e.selected=Boolean(n)}break;case"muted":if("muted"in e)e.muted=Boolean(n);break;case"currentTime":if("currentTime"in e)e.currentTime=Number(n??0);break;case"volume":if("volume"in e)e.volume=Number(n??1);break;case"indeterminate":if("indeterminate"in e)e.indeterminate=Boolean(n);break;case"defaultValue":if("defaultValue"in e)e.defaultValue=String(n??"");break;case"defaultChecked":if("defaultChecked"in e)e.defaultChecked=Boolean(n);break;case"textContent":{let a=String(n??"");if(p===void 0||!p.text(e,a))e.textContent=a;break}case"innerText":{let a=String(n??"");if(p===void 0||!p.text(e,a))e.innerText=a;break}}}var lo=new Set(["draggable","spellcheck"]);function un(e){let t=oo[e];if(t!==void 0)return t;if(e.length>4&&e.startsWith("aria")){let n=e.charCodeAt(4);if(n>=65&&n<=90)return"aria-"+e.slice(4).toLowerCase()}return e}function vt(e,t,n){if(p!==void 0)p.attr(e,t==="className"||t==="classList"?"class":un(t));if(t==="class"||t==="className"||t==="classList")co(e,n);else if(t==="style")po(e,n);else if(so(t))io(e,t,n);else{let a=un(t);if(n===null||n===void 0)e.removeAttribute(a);else if(typeof n==="boolean")if(lo.has(a)||a.startsWith("aria-"))e.setAttribute(a,String(n));else if(n)e.setAttribute(a,"");else e.removeAttribute(a);else e.setAttribute(a,String(n))}}function H(e,t){for(let n in t){let a=t[n];if(a===null||a===void 0)continue;if(typeof a!=="function")vt(e,n,a);else if(n.startsWith("on")){let o=n.slice(2).toLowerCase();_e(e,o,a)}else if(L(a))O(()=>vt(e,n,a.value));else vt(e,n,a)}}function co(e,t){if(t===null||t===void 0||t===!1)e.removeAttribute("class");else if(typeof t==="string")e.className=t;else if(Array.isArray(t))e.className=t.filter(Boolean).join(" ");else if(typeof t==="object"&&t!==null){let n=!1;for(let o in t)if(L(t[o])){n=!0;break}let a=()=>{let o=[];for(let r in t){let s=t[r];if(L(s)?s.value:s)o.push(r)}e.className=o.join(" ")};if(n)O(a);else a()}}function uo(e){return typeof e==="object"&&e!==null&&"type"in e&&typeof e.type==="string"}function wt(e){switch(e.type){case"rgb":return e.a!==void 0?`rgba(${e.r}, ${e.g}, ${e.b}, ${e.a})`:`rgb(${e.r}, ${e.g}, ${e.b})`;case"hsl":return e.a!==void 0?`hsla(${e.h}, ${e.s}%, ${e.l}%, ${e.a})`:`hsl(${e.h}, ${e.s}%, ${e.l}%)`;case"hwb":return e.a!==void 0?`hwb(${e.h} ${e.w}% ${e.b}% / ${e.a})`:`hwb(${e.h} ${e.w}% ${e.b}%)`;case"oklch":return e.a!==void 0?`oklch(${e.l}% ${e.c} ${e.h} / ${e.a})`:`oklch(${e.l}% ${e.c} ${e.h})`;case"lab":return e.alpha!==void 0?`lab(${e.l}% ${e.a} ${e.b} / ${e.alpha})`:`lab(${e.l}% ${e.a} ${e.b})`;case"lch":return e.alpha!==void 0?`lch(${e.l}% ${e.c} ${e.h} / ${e.alpha})`:`lch(${e.l}% ${e.c} ${e.h})`;case"oklab":return e.alpha!==void 0?`oklab(${e.l}% ${e.a} ${e.b} / ${e.alpha})`:`oklab(${e.l}% ${e.a} ${e.b})`;case"hex":return e.value;case"color":{let t=e.components.join(" ");return e.alpha!==void 0?`color(${e.space} ${t} / ${e.alpha})`:`color(${e.space} ${t})`}case"color-mix":{let t=typeof e.color1==="object"?wt(e.color1):e.color1,n=typeof e.color2==="object"?wt(e.color2):e.color2,a=e.percentage1!==void 0?`${e.percentage1}%`:"",o=e.percentage2!==void 0?`${e.percentage2}%`:"";return`color-mix(${e.method}, ${t} ${a}, ${n} ${o})`}}}var ho=new Set(["animationIterationCount","aspectRatio","borderImageOutset","borderImageSlice","borderImageWidth","columnCount","flex","flexGrow","flexShrink","fontSizeAdjust","fontWeight","gridArea","gridColumn","gridColumnEnd","gridColumnStart","gridRow","gridRowEnd","gridRowStart","lineClamp","lineHeight","opacity","order","orphans","scale","tabSize","webkitLineClamp","widows","zIndex","zoom","fillOpacity","floodOpacity","stopOpacity","strokeDasharray","strokeDashoffset","strokeMiterlimit","strokeOpacity"]);function hn(e,t){if(t===null||t===void 0)return"";if(typeof t==="number")return ho.has(e)||e.startsWith("--")?String(t):`${t}px`;if(uo(t))return wt(t);return String(t)}function pn(e,t,n){if(t.startsWith("--")){e.setProperty(t,n);return}if(/^(webkit|moz|ms|o)[A-Z]/.test(t)){let a="-"+t.replace(/([A-Z])/g,"-$1").toLowerCase();e.setProperty(a,n);return}try{e[t]=n}catch{e.setProperty(t,n)}}function po(e,t){if(typeof t==="string")e.setAttribute("style",t);else if(typeof t==="object"&&t!==null){let n=!1;for(let a in t)if(L(t[a])){n=!0;break}if(n)O(()=>{for(let a in t){let o=t[a],r=L(o)?o.value:o;pn(e.style,a,hn(a,r))}});else for(let a in t){let o=t[a];pn(e.style,a,hn(a,o))}}}function ge(e,t){if(L(t))O(()=>{let n=String(t.value);if(p===void 0||!p.text(e,n))e.textContent=n});else{let n=String(t);if(p===void 0||!p.text(e,n))e.textContent=n}}function R(e){return typeof e==="object"&&e!==null&&!L(e)&&!Array.isArray(e)}function B(e){return typeof e==="function"&&!L(e)}var C=dn(),mn=cn(),x=sn("button");var G=E("h1"),Ae=E("h2"),Ee=E("h3"),fn=E("h4");var w=E("p"),m=E("div"),St=E("article"),te=E("section"),gn=E("aside"),bn=E("header"),xt=E("footer"),qe=E("main"),yn=E("blockquote");var vn=E("pre");var v=E("span");var wn=E("code");var ue=E("kbd");var Sn=E("td"),xn=E("th"),W=E("li");var F=yt("input");var kn=yt("hr");var D=q("ul"),Tn=q("ol");var Mn=q("table"),An=q("tbody"),En=q("thead");var kt=q("tr");var oe=q("form");var Cn=q("dialog"),ze=q("nav");function mo(e,t){let n=typeof e==="string"?document.querySelector(e):e;if(!n)throw Error(z("E101",`${t}() found no element for "${e}". Check the selector, and call ${t}() after the element exists.`));if(!(n instanceof HTMLElement))throw Error(z("E102",`${t}() needs an HTMLElement, not an SVG or text node.`));return n}function fo(e,t){return dt((n)=>{Q(e);let a;try{a=t()}finally{ee()}if(a.parentNode!==e)e.appendChild(a);let o=!0;return()=>{if(!o)return;o=!1,n(),a.remove()}})}function Vn(e,t=document.body){let n=mo(t,"mount");return n.innerHTML="",fo(n,e)}var Je="http://www.w3.org/2000/svg",Gn="http://www.w3.org/1999/xlink";class Fn{nodes=[];appendChild(e){return this.nodes.push(e),e}}var Pn={fillOpacity:"fill-opacity",fillRule:"fill-rule",strokeOpacity:"stroke-opacity",strokeWidth:"stroke-width",strokeLinecap:"stroke-linecap",strokeLinejoin:"stroke-linejoin",strokeDasharray:"stroke-dasharray",strokeDashoffset:"stroke-dashoffset",strokeMiterlimit:"stroke-miterlimit",clipPath:"clip-path",clipRule:"clip-rule",colorInterpolation:"color-interpolation",colorInterpolationFilters:"color-interpolation-filters",fontFamily:"font-family",fontSize:"font-size",fontStyle:"font-style",fontWeight:"font-weight",fontVariant:"font-variant",fontStretch:"font-stretch",textAnchor:"text-anchor",dominantBaseline:"dominant-baseline",letterSpacing:"letter-spacing",wordSpacing:"word-spacing",textDecoration:"text-decoration",shapeRendering:"shape-rendering",textRendering:"text-rendering",imageRendering:"image-rendering",pointerEvents:"pointer-events",transformOrigin:"transform-origin",vectorEffect:"vector-effect",markerStart:"marker-start",markerMid:"marker-mid",markerEnd:"marker-end",stopColor:"stop-color",stopOpacity:"stop-opacity",floodColor:"flood-color",floodOpacity:"flood-opacity",lightingColor:"lighting-color"},go={begin:"beginEvent",end:"endEvent",repeat:"repeatEvent"};function $n(e,t){for(let[n,a]of Object.entries(t)){if(a===null||a===void 0)continue;if(n.startsWith("on")&&typeof a==="function"){let o=n.slice(2).toLowerCase();e.addEventListener(go[o]??o,a)}else if(L(a))O(()=>{let o=Pn[n]??n;if(n.startsWith("xlink:"))e.setAttributeNS(Gn,n,String(a.value));else e.setAttribute(o,String(a.value))});else{let o=Pn[n]??n;if(n.startsWith("xlink:"))e.setAttributeNS(Gn,n,String(a));else e.setAttribute(o,String(a))}}}function bo(e){return typeof e==="object"&&e!==null&&!Array.isArray(e)&&!L(e)}function yo(e){return(t,n)=>{let a=p!==void 0?p.claim(e,Je):null,o=a??document.createElementNS(Je,e),r=null,s=null;if(typeof t==="function")s=t;else if(bo(t)){if(r=t,typeof n==="function")s=n}if(r)$n(o,r);if(s){let i=new Fn;if(a!==null)p?.share(i,o);Q(i);try{s()}finally{ee()}for(let c of i.nodes)o.appendChild(c)}if(a===null)V().appendChild(o);else p?.close(o);return o}}function vo(e){return(t)=>{let n=p!==void 0?p.claim(e,Je):null,a=n??document.createElementNS(Je,e);if(t)$n(a,t);if(n===null)V().appendChild(a);else p?.close(a);return a}}var Tt=yo("svg");var Mt=vo("path");function Ce(){let e=d(S(0)),t=d(()=>e.value*2);return m({class:"row"},()=>{x("−",()=>e.value--),w(d(()=>`${e.value} × 2 = ${t.value}`)),x("+",()=>e.value++)})}var wo=new Set(["const","let","var","import","from","export","default","function","return","if","else","for","while","do","switch","case","break","continue","new","delete","typeof","instanceof","class","extends","implements","interface","type","enum","async","await","yield","throw","try","catch","finally","true","false","null","undefined","void","this","super","of","in","as","keyof","readonly","declare","satisfies","infer","is"]),So=new Set(["string","number","boolean","object","any","never","unknown","bigint","symbol"]),xo=/\/\/[^\n]*|\/\*[\s\S]*?\*\/|`(?:[^`\\]|\\[\s\S])*`|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\b\d[\d_]*(?:\.\d+)?\b|[A-Za-z_$][\w$]*|=>|[{}()[\];,.<>:?|&=+\-*/%!~^@]|\s+|./g;function ko(e){let t=e.match(xo)??[],n=[];for(let a=0;a<t.length;a++){let o=t[a],r="";if(o.startsWith("//")||o.startsWith("/*"))r="c";else if(o[0]==='"'||o[0]==="'"||o[0]==="`")r="s";else if(/^\d/.test(o))r="n";else if(/^[A-Za-z_$]/.test(o)){let s=a+1;while(s<t.length&&/^\s+$/.test(t[s]))s++;let i=t[s],c=t[a-1];if(wo.has(o)&&c!==".")r="k";else if(So.has(o))r="t";else if(i==="("||i==="<"&&/^[a-z$]/.test(o)&&t[s+2]!=="=")r="f";else if(/^[A-Z]/.test(o))r="t"}else if(!/^\s/.test(o))r="o";n.push({text:o,cls:r})}return n}function To(e){let t=[];for(let n of e.split(/(\n)/)){if(n===`
`){t.push({text:n,cls:""});continue}let a=/^(\s*)(#.*)$/.exec(n);if(a){t.push({text:a[1],cls:""},{text:a[2],cls:"c"});continue}let o=n.match(/"[^"]*"|'[^']*'|\s+|[^\s"']+/g)??[],r=!0;for(let s of o)if(/^\s+$/.test(s))t.push({text:s,cls:""});else t.push({text:s,cls:r?"f":s[0]==='"'||s[0]==="'"?"s":s.startsWith("-")?"k":""}),r=!1}return t}function In(e,t){if(["ts","typescript","js","javascript","tsx","jsx","json"].includes(t))return ko(e);if(["bash","sh","shell","console"].includes(t))return To(e);return[{text:e,cls:""}]}var Rn=/^(\s*)(`{3,}|~{3,})\s*([\w+-]*)\s*(.*)$/,Wn=/^(#{1,4})\s+(.*?)\s*(?:\{#([\w$-]+)\})?\s*$/,Ye=/^(\s*)([-*]|\d+\.)\s+(.*)$/,Ln=/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/,Dn=/^:::demo\s+([\w-]+)\s*$/,Nn=/^\s*(-{3,}|\*{3,}|_{3,})\s*$/;function Mo(e){return re(e).toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu,"").trim().replace(/\s+/g,"-").replace(/-+/g,"-")}function re(e){return e.replace(/`([^`]*)`/g,"$1").replace(/\[([^\]]*)\]\([^)]*\)/g,"$1").replace(/\*\*([^*]+)\*\*/g,"$1").replace(/(^|[^\w*])\*([^*\s][^*]*)\*/g,"$1$2")}var Et=(e)=>e.length-e.trimStart().length;function On(e){return Rn.test(e)||Wn.test(e)||Ye.test(e)||Nn.test(e)||Dn.test(e)||/^\s*>/.test(e)}function At(e){let t=e.trim();if(t.startsWith("|"))t=t.slice(1);if(t.endsWith("|")&&!t.endsWith("\\|"))t=t.slice(0,-1);let n=[],a="",o=!1;for(let r=0;r<t.length;r++){let s=t[r];if(s==="`")o=!o;if(s==="\\"&&t[r+1]==="|"){a+="|",r++;continue}if(s==="|"&&!o){n.push(a.trim()),a="";continue}a+=s}return n.push(a.trim()),n}function Kn(e){let t=new Map,n=(a)=>{let o=t.get(a)??0;return t.set(a,o+1),o===0?a:`${a}-${o}`};return Ct(e.replace(/\r\n?/g,`
`).split(`
`),0,n)}function Ct(e,t,n){let a=[],o=0;while(o<e.length){let r=e[o];if(!r.trim()){o++;continue}let s=Rn.exec(r);if(s){let b=s[1].length,f=s[2],y=o,u=[];o++;while(o<e.length&&!e[o].trimStart().startsWith(f)){let g=e[o];u.push(g.slice(Math.min(b,Et(g)))),o++}o++,a.push({type:"code",lang:s[3].toLowerCase(),meta:s[4].trim(),code:u.join(`
`),line:t+y+1});continue}let i=Wn.exec(r);if(i){let b=i[2];a.push({type:"heading",level:i[1].length,text:b,id:n(i[3]??Mo(b))}),o++;continue}if(Nn.test(r)){a.push({type:"hr"}),o++;continue}let c=Dn.exec(r);if(c){a.push({type:"demo",name:c[1]}),o++;continue}if(/^\s*>/.test(r)){let b=o,f=[];while(o<e.length&&/^\s*>/.test(e[o]))f.push(e[o].replace(/^\s*> ?/,"")),o++;let y=null,u=/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/i.exec(f[0]??"");if(u)y=u[1].toLowerCase(),f.shift();a.push({type:"quote",callout:y,blocks:Ct(f,t+b+(u?1:0),n)});continue}if(r.includes("|")&&o+1<e.length&&Ln.test(e[o+1])){let b=At(r),f=At(e[o+1]).map((u)=>u.startsWith(":")&&u.endsWith(":")?"center":u.endsWith(":")?"right":u.startsWith(":")?"left":"");o+=2;let y=[];while(o<e.length&&e[o].includes("|")&&e[o].trim())y.push(At(e[o])),o++;a.push({type:"table",head:b,align:f,rows:y});continue}if(Ye.exec(r)){o=Ao(e,o,t,n,a);continue}let h=[r.trim()];o++;while(o<e.length&&e[o].trim()&&!On(e[o])&&!(e[o].includes("|")&&o+1<e.length&&Ln.test(e[o+1])))h.push(e[o].trim()),o++;a.push({type:"paragraph",text:h.join(" ")})}return a}function Ao(e,t,n,a,o){let r=Ye.exec(e[t]),s=r[1].length,i=/\d/.test(r[2]),c=[];while(t<e.length){let l=Ye.exec(e[t]);if(!l||l[1].length!==s||/\d/.test(l[2])!==i)break;let h=s+l[2].length+1,b=t,f=[l[3]];t++;while(t<e.length){let y=e[t];if(!y.trim()){let g=t;while(g<e.length&&!e[g].trim())g++;if(g<e.length&&Et(e[g])>=h){for(;t<g;t++)f.push("");continue}break}let u=Et(y);if(u>=h)f.push(y.slice(h));else if(u>s)f.push(y.slice(u));else if(!On(y))f.push(y.trim());else break;t++}c.push(Ct(f,n+b,a))}return o.push({type:"list",ordered:i,start:i?parseInt(r[2],10):1,items:c}),t}var Eo=/(`+)([\s\S]*?[^`]|[^`])\1(?!`)|\*\*([\s\S]+?)\*\*|(?<![\w*])\*(?!\s)([^*]+?)\*(?![\w*])|\[([^\]]+)\]\(([^)\s]+)\)/g;function Ve(e){let t=[],n=0,a=new RegExp(Eo.source,"g");for(let o=a.exec(e);o;o=a.exec(e)){if(o.index>n)t.push({type:"text",text:e.slice(n,o.index)});if(o[1])t.push({type:"code",text:o[2].replace(/^ (.*) $/,"$1")});else if(o[3]!==void 0)t.push({type:"strong",children:Ve(o[3])});else if(o[4]!==void 0)t.push({type:"em",children:Ve(o[4])});else t.push({type:"link",href:o[6],children:Ve(o[5])});n=a.lastIndex}if(n<e.length)t.push({type:"text",text:e.slice(n)});return t}var Co=new Set(["ts","typescript"]);function Vo(e){let t=e.trim();return t.startsWith("// @ts-expect-error")||/\/\/\s*@hide\s*$/.test(t)}function jn(e,t="ts"){if(!Co.has(t))return e;return e.split(`
`).filter((n)=>!Vo(n)).join(`
`)}var Go={ts:"TypeScript",typescript:"TypeScript",js:"JavaScript",bash:"Terminal",sh:"Terminal",html:"HTML",json:"JSON",text:"Text"};function Vt(e,t="Copy"){let n=d(S(!1));return x({type:"button",class:"copy",textContent:d(()=>n.value?"Copied":t),onclick:()=>{navigator.clipboard?.writeText(typeof e==="function"?e():e).then(()=>{n.value=!0,setTimeout(()=>n.value=!1,1500)})}})}function be(e,t,n){let a=jn(e,t).replace(/\n+$/,"");return m({class:"code"},()=>{m({class:"code-head"},()=>{v({class:"code-lang",textContent:n??Go[t]??t??""}),Vt(a)}),vn((o)=>{let r=document.createElement("code");for(let s of In(a,t))if(!s.cls)r.append(s.text);else{let i=document.createElement("span");i.className=`tok-${s.cls}`,i.textContent=s.text,r.append(i)}o.append(r)})})}var Po={search:"M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.35-4.35",sun:"M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42",moon:"M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z",menu:"M3 6h18M3 12h18M3 18h18",close:"M18 6 6 18M6 6l12 12",arrowRight:"M5 12h14m-6-6 6 6-6 6",arrowLeft:"M19 12H5m6 6-6-6 6-6",external:"M15 3h6v6m-11 5L21 3m-3 10v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",edit:"M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z",hash:"M4 9h16M4 15h16M10 3 8 21m8-18-2 18"},Fo="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z";function _(e,t=18){let n=Tt({class:"icon",width:t,height:t,viewBox:"0 0 24 24",fill:e==="github"?"currentColor":"none",stroke:e==="github"?"none":"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"},()=>{Mt({d:e==="github"?Fo:Po[e]})});return n.setAttribute("aria-hidden","true"),n}var Hn='# Introduction\n\nFia is a small library for building reactive user interfaces in TypeScript. You describe the DOM with plain functions (`div`, `button`, `ul`, …), keep state in signals, and Fia updates exactly the nodes that read the state that changed.\n\n```ts\nimport { $, Mut, button, div, p } from "fia";\n\nconst count = $(Mut(0));\n\ndiv(() => {\n  p($(() => `Clicked ${count.value} times`));\n  button("Click me", () => count.value++);\n});\n```\n\nThere\'s no JSX to compile, no virtual DOM to diff and no component re-render. The `p` above holds one binding to `count`; a click updates that one text node and nothing else runs.\n\n> [!WARNING]\n> Fia is under active development. APIs may change between minor versions until 1.0.\n\n## Why Fia\n\n- **Plain functions.** Elements are functions, components are functions, and static structure is ordinary `if` and `for`. Nothing to compile, nothing to learn twice.\n- **Fine-grained reactivity.** `$()` creates signals, computed values and stores. Effects track what they read and re-run only when that changes.\n- **Immutable by default.** State is read-only until you opt in, with `Mut()` or by naming the keys that may change. The types and the runtime both enforce it. See [Stores and immutability](guide/stores.md).\n- **A typed DOM.** Props, attributes, ARIA, CSS values and event handlers are typed per element. In an `input`\'s `oninput`, `e.currentTarget` is an `HTMLInputElement`.\n- **Exhaustive control flow.** `Match` checks at compile time that every member of a union is handled.\n- **Accessible by default.** The types reject images without `alt` and invalid ARIA, development builds audit every render against WCAG 2.2 AA, and `expectAccessible()` turns accessibility into a test. See [Accessibility](guide/accessibility.md).\n- **Small, with no dependencies.** About 10 KB gzipped for everything and under 2.5 KB for signals alone. CI fails if a bundle outgrows its budget.\n\n## How it works\n\nThree ideas carry the library:\n\n1. **Signals hold state.** Reading `signal.value` inside an effect, a computed value or a reactive prop subscribes to it; writing it notifies the subscribers.\n2. **Elements append themselves.** Calling `div()` creates a `<div>` and appends it to the current parent. A children callback, `div(() => { … })`, makes the new element the parent of everything created inside it, so nesting in code is nesting in the DOM.\n3. **Bindings, not re-renders.** When you pass a signal as text or as a prop, Fia binds that one property to it. Your component function runs once.\n\n## Compared with other libraries\n\n| | Fia | React | Solid | Svelte |\n|---|---|---|---|---|\n| Templates | Function calls | JSX | JSX | Compiled templates |\n| Updates | Fine-grained signals | Re-render and diff a virtual DOM | Fine-grained signals | Compiled fine-grained updates |\n| Build step | None required | JSX transform | JSX compiler | Compiler |\n| Changing state | Read-only unless opted in | `setState` with new values | Setter functions | Assigning to `$state` |\n\n## Where to go next\n\n- New to Fia? Start the [tutorial](tutorial/1-first-app.md): it builds a small app in six steps.\n- Setting up a project? See [Installation](installation.md).\n- Coming from another framework? Read [Reactivity](guide/reactivity.md) and [Best practices](best-practices.md); a few habits differ.\n- Looking for a function? The [API reference](../../../docs/api.md) lists every export.\n';var Bn=`# Installation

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
import { $, Mut, body, button, h1, head, html, title } from "fia";

const count = $(Mut(0));

html({ lang: "en" }, () => {
  head(() => title("Hello, Fia!"));
  body(() => {
    h1("Hello, Fia!");
    button({ textContent: $(() => \`Clicked \${count.value} times\`), onclick: () => count.value++ });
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

\`mount(component, target)\` clears \`target\`, renders the component inside its own scope and returns a function that unmounts it. Unmounting removes the app's element and disposes every effect, computed value and control-flow block the app created.

\`\`\`ts
declare const App: () => HTMLElement; // @hide
const unmount = mount(App, "#app");

// Later, e.g. in a test or before hot-reloading
unmount();
\`\`\`

\`mount\` renders into a container that's already in the page. When \`main.ts\` owns the whole page, use [\`body()\`](guide/elements.md#the-page-html-head-and-body) instead, which renders into \`<body>\` the same way.

## Entry points

\`fia\` exports everything. Smaller entry points exist to say what a module uses:

| Import | Contains | Use it for |
|---|---|---|
| \`fia\` | Everything | Apps |
| \`fia/signals\` | \`$\`, \`$e\`, \`batch\`, \`Mut\`, \`untrack\`, \`onCleanup\`, \`root\`, \`selector\`, context and \`resource\` | Reactive state without the DOM |
| \`fia/elements\` | Signals, HTML elements and \`mount\` | UI code that doesn't need control flow |
| \`fia/control\` | Signals and \`Show\`, \`Each\`, \`Match\`, \`Catch\`, \`Portal\` | Control-flow helpers |
| \`fia/svg\` | SVG elements, under their tag names (\`svgTitle\`, \`svgMask\`, \`svgFilter\`, \`svgSwitch\`, \`svgSet\` keep a prefix) | Graphics |
| \`fia/testing\` | \`render\`, \`fire\`, \`expectAccessible\`, \`expectNoLeaks\`, \`checkProperty\` and the rest of the [test harness](guide/testing.md) | Tests |
| \`fia/dev\` | \`enableDiagnostics\` ([dev diagnostics](errors.md#dev-diagnostics), including the live accessibility audit) | Development builds only |
| \`fia/a11y\` | \`audit\`, \`accessibleName\`, \`contrastRatio\`, \`A11Y_RULES\` ([accessibility](guide/accessibility.md)) | Tests, CI scripts, development tools |
| \`fia/server\` | \`renderToString\`, \`renderToStringAsync\` ([server rendering](guide/server-rendering.md)) | Rendering HTML on the server |
| \`fia/check\` | \`check\`, \`checkFile\`, \`formatProblem\` ([what types can't see](guide/type-safety.md#fia-check)) | A build step after \`tsc\`: fails on mistakes that type-check but misbehave; \`checkFile\` is for editors |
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
`;var Un=`# 1. Your first app

In this tutorial you'll build a small task list, one idea at a time: elements, signals, stores, lists, components and effects. Each step ends with the complete code running live, so you can compare it with yours.

You need a project with Fia installed; [Installation](../installation.md#your-first-page) sets one up in two files. Then open \`main.ts\`.

## Elements are functions

Every HTML tag has a function with the same name. Calling it creates the element and appends it to the current parent:

\`\`\`ts
import { body, h1, p } from "fia";

body(() => {
  h1("My tasks");
  p("Nothing is reactive yet.");
});
\`\`\`

\`body()\` renders into the page's own \`<body>\`. Everything created inside its callback is appended to it, and every element takes a callback the same way: pass a **children callback** to nest, and everything created inside it is appended to the new element.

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
`;var _n=`# 2. State with signals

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
`;var qn=`# 3. Stores and immutability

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
`;var zn="# 4. Lists and conditions\n\nSo far the structure of the page never changed. A task list does: tasks come and go, and an empty list needs a message. That's what Fia's three control-flow helpers are for.\n\n| Helper | Renders | Instead of |\n|---|---|---|\n| `Each` | One block per item, kept in sync with an array | `for` |\n| `Show` | One of two blocks, by a condition | `if` / `else` |\n| `Match` | The block for the current case of a value | `switch` |\n\nUse them only when the structure depends on state that changes. Static structure stays plain `for` and `if`.\n\n## Render a list with `Each`\n\n`Each` takes the items (an array, or a function or signal that returns one) and a function that renders one item:\n\n```ts\ninterface Task { id: number; title: string; done: boolean } // @hide\nconst state = $({ tasks: [] as Task[] }, \"tasks\"); // @hide\nul(() => {\n  Each(() => state.tasks, (task) => {\n    li(task.title);\n  });\n});\n```\n\nWhen the array changes, `Each` reconciles by key: items that stayed keep their DOM nodes (and their input state); only new items render and only removed items are destroyed. Objects are keyed by identity and unique primitives by value, so you rarely need a key function. See [Control flow](../guide/control-flow.md#each).\n\n## Update items immutably\n\nTo toggle a task, replace it with a new object. Its old row is removed and a fresh row renders with the new state; every other row is untouched.\n\n```ts\ninterface Task { id: number; title: string; done: boolean } // @hide\nconst state = $({ tasks: [] as Task[] }, \"tasks\"); // @hide\nconst toggle = (id: number) => {\n  state.tasks = state.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));\n};\nconst remove = (id: number) => {\n  state.tasks = state.tasks.filter((t) => t.id !== id);\n};\n```\n\nUse the task's `id`, not its index: the `index` argument `Each` passes is the position when the row rendered, and it doesn't change when rows move.\n\n## Filter with a computed list\n\n`Each` also accepts a signal, so a computed list is all a filter needs:\n\n```ts\ninterface Task { id: number; title: string; done: boolean } // @hide\nconst state = $({ tasks: [] as Task[] }, \"tasks\"); // @hide\ntype Filter = \"all\" | \"active\" | \"done\";\nconst filter = $(Mut<Filter>(\"all\"));\n\nconst visible = $(() => {\n  const f = filter.value;\n  return state.tasks.filter((t) => f === \"all\" || t.done === (f === \"done\"));\n});\n\nul(() => Each(visible, (task) => li(task.title)));\n```\n\nRead `filter.value` once, before `filter()`, not inside the callback: the callback runs once per task, and each signal read runs dependency tracking again. The computed still depends on `filter` either way; `fia/check` reports the slow version as [P302](../errors.md#p302).\n\n## Conditions with `Show`\n\n`Show` renders its block while the condition is true, and removes it (disposing its bindings) when it turns false. Pass `{ then, else }` for two branches.\n\n```ts\ndeclare const visible: Signal<readonly unknown[]>; // @hide\nShow(() => visible.value.length === 0, () => {\n  p(\"No tasks yet.\");\n});\n```\n\n## Cases with `Match`\n\nThe empty message should depend on the filter. `Match` picks a case by value, and because `Filter` is a union, it must handle every member: leave one out and it's a compile error.\n\n```ts\ntype Filter = \"all\" | \"active\" | \"done\"; // @hide\nconst filter = $(Mut<Filter>(\"all\")); // @hide\np(\n  Match(filter, {\n    all: () => \"No tasks yet.\",\n    active: () => \"Nothing left to do.\",\n    done: () => \"Nothing finished yet.\",\n  }),\n);\n```\n\n`Match` returns a signal of the case's result, so here it's simply the paragraph's text.\n\n## The result\n\nAdd a few tasks, tick them off, and switch filters. Watch the empty message change with the filter.\n\n:::demo tutorial-4\n\n`App` is getting long. Next: [5. Components](5-components.md).\n";var Jn=`# 5. Components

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
`;var Yn=`# 6. Effects and cleanup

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
`;var Zn='# Elements\n\nEvery HTML tag has a function of the same name: `div`, `button`, `input`, `table`, … Calling one creates the element, applies its props, renders its children and appends it to the current parent.\n\n## Call shapes\n\nElements that hold children accept four shapes (void elements, below, take props only):\n\n```ts\nsection();                                 // empty\nsection({ id: "intro", class: "card" });   // props\nsection(() => {                            // children\n  h2("Title");\n});\nsection({ class: "card" }, () => {         // props, then children\n  h2("Title");\n});\n```\n\nA children callback makes the new element the parent of everything created inside it. It also receives the element itself and an `onMount` helper (see [Lifecycle](#lifecycle)).\n\n### Text first\n\nElements that usually hold text (`h1`–`h6`, `p`, `span`, `div`, `li`, `td`, `label`, `strong`, `code`, …) also take text as the first argument, followed by props and children:\n\n```ts\nconst count = $(Mut(0)); // @hide\nh1("Hello");                                   // text\nh1($(() => `Count: ${count.value}`));          // reactive text\nh1("Hello", { class: "title" });               // text, props\nh1("Main title", { class: "hero" }, () => {    // text, props, children\n  span(" subtitle");\n});\n```\n\n### Buttons and click handlers\n\n`button`, `summary`, `option` and `optgroup` add one more shape: text followed by a click handler, with or without props in between.\n\n```ts\nconst count = $(Mut(0)); // @hide\nbutton("Increment", () => count.value++);\nbutton("Reset", { class: "secondary" }, () => (count.value = 0));\n```\n\nThe handler receives the click event, typed for the element:\n\n```ts\nbutton("Save", { type: "button" }, (e) => {\n  e.currentTarget.disabled = true;\n});\n```\n\n> [!NOTE]\n> On these four elements, a function after text is always the **click handler**. To give a button children, use the props form, with the text in props or inside the callback: `button({ class: "icon", ariaLabel: "Close" }, () => { … })`. Text elements like `p` and `div` have no handler shorthand, so a function after their text is always children.\n\n> [!WARNING]\n> Deprecated: `button(text, (el, onMount) => …)` and `button(text, props, (el, onMount) => …)` still render children, told apart from a handler only by the parameter count. They\'ll be removed before 1.0, and [dev diagnostics](../errors.md#w105) flag them as W105.\n\n### Void elements\n\nElements that can\'t have children (`input`, `img`, `br`, `hr`, `meta`, `link`, …) take props only:\n\n```ts\ninput({ type: "email", placeholder: "you@example.com", required: true });\nimg({ src: "/photo.jpg", alt: "A photo", loading: "lazy" });\nhr();\n```\n\n`img` requires `alt`, in the props and in the `img(src, alt)` shorthand: describe what the image shows or does, or pass `""` for a decorative image. See [Accessibility](accessibility.md).\n\n## Props\n\nProps set DOM properties or attributes, by name. Fia knows which names are properties (`value`, `checked`, `textContent`, …) and which are attributes.\n\n- `class` takes a string, or an object of class names to booleans.\n- `style` takes an object of CSS properties, typed per property.\n- `aria*` props (`ariaLabel`, `ariaExpanded`, …) become `aria-*` attributes, with typed values.\n- `on*` props are event handlers (see below).\n\n```ts\nconst active = $(Mut(false)); // @hide\ndiv({\n  id: "panel",\n  class: { panel: true, active },\n  style: { display: "flex", gap: "1rem" },\n  ariaLabel: "Settings",\n});\n```\n\n### Reactive props\n\nAny prop can be a signal. Fia binds it, and updates only that property when the signal changes:\n\n```ts\nconst progress = $(Mut(40));\nconst error = $(Mut(""));\n\ndiv({\n  class: $(() => (error.value ? "field invalid" : "field")),\n  style: { width: $(() => `${progress.value}%`) },\n  title: $(() => error.value || undefined), // undefined removes the attribute\n});\n```\n\nA signal that yields `null` or `undefined` removes the attribute (or resets the property).\n\n## Events\n\nEvent handlers are props named `on` + the event name, in lower case:\n\n```ts\ninput({\n  type: "text",\n  oninput: (e) => console.log(e.currentTarget.value), // e.currentTarget: HTMLInputElement\n  onkeydown: (e) => {\n    if (e.key === "Escape") e.currentTarget.blur();\n  },\n});\n```\n\nHandlers are typed for the element, so `e.currentTarget` needs no cast. Common events (click, input, keydown, …) are **delegated**: Fia keeps one listener per event type on the document instead of one per element. See [Performance](performance.md#event-delegation).\n\n## Lifecycle\n\nA children callback receives the element and `onMount`. Callbacks passed to `onMount` run after the element is in the document, when layout can be measured. Return a function to clean up when the element\'s scope is disposed.\n\n```ts\ndiv((el, onMount) => {\n  p("Measured after mount");\n  onMount(() => {\n    console.log(el.offsetHeight); // layout is available here\n  });\n});\n```\n\nFor resources tied to a component rather than an element, use [`onCleanup`](reactivity.md#cleanup).\n\n## The page: `html()`, `head()` and `body()`\n\nAt the top level of `main.ts`, `html`, `head` and `body` don\'t create new elements: they render into the page\'s own. The page\'s language, title, metadata and content all come from TypeScript:\n\n```ts\nimport { $, Mut, html, head, body, title, meta, h1, button } from "fia";\n\nconst count = $(Mut(0));\nconst label = $(() => `Clicked ${count.value} times`);\n\nhtml({ lang: "en" }, () => {\n  head(() => {\n    title(label); // the tab title follows the count\n    meta({ name: "description", content: "A counter" });\n    meta({ property: "og:title", content: "A counter" });\n  });\n  body({ class: "app" }, () => {\n    h1("Counter");\n    button({ textContent: label, onclick: () => count.value++ });\n  });\n});\n```\n\n- `html(props, children)` sets attributes on `<html>` (`lang` is how screen readers pick a voice) and runs its children with `<html>` as the parent. It\'s optional: `head()` and `body()` work at the top level on their own.\n- `body()` replaces the body\'s content, as `mount()` replaces its target\'s, and applies its props to `<body>`.\n- `head()` adds its tags to `<head>`. A `<title>` or `<base>`, a `<meta>` with the same `name`, `property`, `http-equiv`, `itemprop` or `charset`, and a `<link>` with the same `rel` and `href` replace the tag already in the page, so an HTML file can keep a fallback title. `<style>` and `<script>` are always added. Keep `<meta charset>` in the HTML file: the browser reads it from the first bytes of the page, before any script runs.\n- Each renders under a root of its own, so effects inside have an owner, and each returns the page\'s element. Calling one again (when hot reload re-runs the module) disposes what the last call rendered and renders afresh.\n- `bun run build` runs `main.ts` once to write the page\'s HTML ahead of time, and the browser\'s run of `main.ts` takes it over: see [Dev server and build](dev-and-build.md).\n- Inside any other parent they\'re ordinary element functions: in a [server render](server-rendering.md), `html(() => { head(...); body(...) })` builds a whole document.\n\n`fia/check` and `fia/dev` don\'t report these three at the top level of a module: [W103](../errors.md#w103) is for the other elements.\n\n## How nesting works\n\nFia keeps a stack of parents. An element function appends its element to the top of the stack; a children callback pushes the new element, runs, and pops it, and only then is the element appended to its parent. That\'s why code nesting is DOM nesting, and why an element created outside any callback lands in `document.body` (reported as [W103](../errors.md#w103): at the top level, put it in `body()`). (While the callback runs, its children are in the element but the element isn\'t in the document yet, so a layout read like `el.offsetHeight` belongs in `onMount`.) `fragment(fn)` gives the same batching to siblings created outside a children callback. When nesting surprises you, `debugContext()` logs the current stack to the console.\n\n## Element types at a glance\n\n| Kind | Examples | Extra shapes |\n|---|---|---|\n| Standard | `section`, `nav`, `form`, `ul`, `table`, `dialog` | none |\n| Text | `h1`–`h6`, `p`, `div`, `span`, `li`, `td`, `label`, `code` | text first |\n| Interactive | `button`, `summary`, `option`, `optgroup` | text + click handler |\n| Void | `input`, `img`, `br`, `hr`, `meta`, `link` | props only |\n| Document | `html`, `head`, `body` | the page\'s own at the top level |\n\nThe [API reference](../../../../docs/api.md#html-elements) lists every element function.\n';var Xn=`# Reactivity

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
      td({ textContent: row.label, onclick: () => { state.selected = row.id; } });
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
`;var Qn='# Stores and immutability\n\nPass an object or array to `$()` and you get a **store**: a proxy whose properties are each reactive. Reading `store.key` inside a binding, computed value or effect subscribes to that key alone.\n\n```ts\nconst user = $({ name: "Ada", role: "admin" });\n\np($(() => `${user.name} (${user.role})`)); // subscribes to name and role\n```\n\nThere\'s no `.value` on a store: read and write its properties directly.\n\n## Immutable by default\n\nFia makes state read-only until you opt in. This is deliberate: every place that changes state is visible in the code, and TypeScript catches accidental writes before they ship.\n\n| You write | You get | Writable |\n|---|---|---|\n| `$({ a: 1, b: 2 })` | A frozen store | Nothing |\n| `$({ a: 1, b: 2 }, "a")` | A store with named mutable keys | `a` only |\n| `$(Mut({ a: 1, b: 2 }))` | A fully mutable store | Every top-level key, and array methods |\n| `$([1, 2, 3])` | A read-only array store | Nothing |\n| `$(Mut([1, 2, 3]))` | A mutable array store | Items, `push`, `splice`, … |\n\nWrites to read-only keys are compile errors. At runtime they throw, and the message says how to opt in:\n\n```ts\nconst config = $({ theme: "dark", version: 1 });\n// @ts-expect-error\nconfig.theme = "light"; // ❌ [Fia] Cannot mutate immutable store property "theme". Opt in with $(obj, "theme") or wrap the value in Mut().\n```\n\n### Named mutable keys\n\nList the keys that may change. Everything else stays read-only, which documents the shape of your state:\n\n```ts\nconst form = $({ email: "", password: "", submittedAt: 0 }, "email", "password");\n\nform.email = "ada@example.com"; // ✅\n// @ts-expect-error\nform.submittedAt = Date.now();   // ❌ not listed\n```\n\n### Fully mutable stores\n\n`Mut` makes every top-level key writable and enables in-place array methods:\n\n```ts\nconst todos = $(Mut({ items: [] as string[] }));\n\ntodos.items.push("Buy milk");  // reactive: readers of its items and length update\ntodos.items.splice(0, 1);\n```\n\n## Two ways to update\n\n**Replace values** (the default style in these docs): assign a new object or array to a mutable key.\n\n```ts\nconst state = $({ items: [] as string[] }, "items");\nstate.items = [...state.items, "Buy milk"];\nstate.items = state.items.filter((item) => item !== "Buy milk");\n```\n\nReplacing is explicit and works with `Each`\'s keying out of the box: a replaced object is a new item.\n\n**Mutate in place** with a `Mut` store: `push`, `splice` and item assignments are reactive. It\'s convenient for forms and large collections where copying would be wasteful. Prefer one style per piece of state.\n\n## Nested objects\n\nNested objects and arrays are reactive too: they\'re wrapped lazily, when first read, and within a store the same object always yields the same proxy, so `===` comparisons work.\n\nA nested object follows the same rule as the store: its own keys are read-only. To change it, **replace it**: assign a plain object of its type to a mutable key. Readers of any of its fields update.\n\n```ts\nconst state = $({ user: { name: "Ada", address: { city: "London" } } }, "user");\n\nstate.user = { name: "Grace", address: { city: "Arlington" } }; // ✅ replace the object\n// @ts-expect-error\nstate.user.name = "Grace"; // ❌ its own keys are read-only\n\n// Objects inside an array: replace the array\ninterface Todo { id: number; done: boolean } // @hide\nconst todos = $({ items: [] as Todo[] }, "items");\ntodos.items = todos.items.map((t) => (t.id === 1 ? { ...t, done: true } : t));\n\n// Or make one object\'s keys writable with Mut()\nconst prefs = $({ settings: Mut({ theme: "dark" }) });\nprefs.settings.theme = "light";\n```\n\nLiteral types widen at a mutable key, as they do for primitives: `state.user.name` is a `string`, so any name can be assigned. A declared union of literals is kept.\n\n## Unions\n\nA store is typed like the plain object it wraps, so a field that holds a union keeps each member\'s fields and narrows on its tag:\n\n```ts\ntype Load =\n  | { status: "loading" }\n  | { status: "ready"; items: string[] }\n  | { status: "error"; message: string };\n\nconst page = $({ load: { status: "loading" } as Load }, "load");\n\nif (page.load.status === "ready") {\n  console.log(page.load.items.length); // narrowed: items exists here\n}\npage.load = { status: "error", message: "Offline" }; // replace the whole value\n```\n\nChange a union by replacing the value, never by writing its tag: a member\'s keys are read-only, so `page.load.status = "ready"` is a compile error. `Match` reads a union straight from a store field; see [discriminated unions](control-flow.md#discriminated-unions).\n\n## Snapshots and raw values\n\nSpreading a store gives a non-reactive snapshot of its top-level values. Nested objects in it are still the store\'s proxies:\n\n```ts\nconst user = $({ name: "Ada", age: 36 });\nconst snapshot = { ...user };     // plain object, not reactive\nconst copy = $({ ...user });      // a new store over the same values\n```\n\n`store.$raw` returns the object the store wraps. A fully read-only store (`$(obj)` with no mutable keys) **freezes the object you pass in** and replaces its nested objects with read-only proxies, so its `$raw` still contains proxies. Stores with mutable keys leave the object as it is, and write through to it: a store made from a shared object changes that object. Make it from a copy:\n\n```ts\nconst DEFAULTS = { fontSize: 16, dark: false };\n\nconst settings = $({ ...DEFAULTS }, "fontSize", "dark"); // ✅ DEFAULTS stays 16\nsettings.fontSize = 18;\n// ❌ $(DEFAULTS, "fontSize", "dark"): the write would change DEFAULTS too, so the next store made from it starts at 18\n```\n\nFor a plain deep copy to hand to other code, use `JSON.parse(JSON.stringify(store))`.\n\n## Pitfalls\n\n> [!WARNING]\n> **Destructuring breaks reactivity.** `const { name } = user` copies the current value once. Read `user.name` where you need it, inside the binding or effect.\n\n- A store tracks **keys**, not deep equality. Assigning an equal-but-new object notifies readers.\n';var ea='# Control flow\n\n`Show`, `Each` and `Match` change the **structure** of the page when state changes. Each drops a marker into the DOM and re-renders only its own region.\n\n> [!TIP]\n> Use them only for structure that depends on reactive state. For structure that\'s fixed once rendered, plain `if`, `for` and `forEach` are simpler and faster.\n\n```ts\nconst items = ["Apple", "Banana", "Cherry"];\nconst showFooter = true;\n\nul(() => items.forEach((item) => li(item))); // static list: plain loop\nif (showFooter) p("Thanks for visiting");     // static condition: plain if\n```\n\n## Show\n\n`Show(when, render)` renders `render` while `when()` is truthy. With `{ then, else }`, it switches between two branches:\n\n```ts\nconst loggedIn = $(Mut(false));\n\nShow(loggedIn, () => p("Welcome back"));\n\nShow(() => loggedIn.value, {\n  then: () => button("Log out", () => (loggedIn.value = false)),\n  else: () => button("Log in", () => (loggedIn.value = true)),\n});\n```\n\nA branch re-renders only when the condition flips between truthy and falsy. Changes inside a branch flow through that branch\'s own bindings. When a branch is removed, its effects and cleanups are disposed.\n\n### The shown value\n\nThe branch receives a signal of the value, **narrowed**: `null`, `undefined`, `false`, `0` and `""` are removed from its type, so a nullable value needs no `!`:\n\n```ts\ntype User = { name: string; role: "admin" | "member" };\nconst session = $({ user: null as User | null }, "user");\n\nShow(() => session.user, (user) => {\n  p($(() => `Signed in as ${user.value.name}`)); // user: Signal<User>\n});\n```\n\nIt\'s a signal rather than a plain value because the branch doesn\'t re-render while the value stays truthy: when `session.user` changes to another user, bindings that read `user.value` update. After the branch is removed, the signal keeps its last value.\n\n### Narrowing with a type predicate\n\nPass a type predicate before the branches to show only values it accepts, narrowed to the type it guards:\n\n```ts\ntype User = { name: string; role: "admin" | "member" }; // @hide\nconst session = $({ user: null as User | null }, "user"); // @hide\ntype Admin = User & { role: "admin" };\nconst isAdmin = (u: User | null): u is Admin => u?.role === "admin";\n\nShow(() => session.user, isAdmin, {\n  then: (admin) => p($(() => `${admin.value.name} can manage users`)), // admin: Signal<Admin>\n  else: () => p("Ask an admin for access"),\n});\n```\n\n## Each\n\n`Each(items, render, key?)` renders one block per item and keeps the blocks in sync with the array. `items` can be an array, a function that returns one, or a signal.\n\n```ts\ninterface Todo { id: number; text: string } // @hide\nconst todos = $({ items: [] as Todo[] }, "items");\n\nul(() => {\n  Each(() => todos.items, (todo) => {\n    li(todo.text);\n  });\n});\n```\n\n### Keys\n\n`Each` reconciles by key. Items whose key is still present keep their DOM nodes and aren\'t re-rendered, so their input state and running transitions are kept. Only new items render, and only removed items are disposed. A kept row that moves is re-inserted, which in browsers can drop focus inside it; rows that stay in place keep focus and scroll position.\n\nKeys are automatic:\n\n- **Objects** are keyed by identity. A new object (for example after `{ ...todo, done: true }`) is a new item.\n- **Primitives** are keyed by value: `"apple"` and `42` are their own keys.\n\nPass a key function when the automatic keys collide: duplicate primitive values, or the same object listed more than once. Keys must be unique.\n\n```ts\ninterface Todo { id: number; text: string } // @hide\nconst todos = $({ items: [] as Todo[] }, "items"); // @hide\nEach(\n  () => todos.items,\n  (todo) => li(todo.text),\n  (todo) => todo.id,\n);\n\nconst tags = ["new", "sale", "new"]; // duplicate primitive values\nEach(tags, (tag) => span(tag), (tag, index) => `${tag}-${index}`);\n```\n\nThe key function isn\'t tracked: `Each` re-runs when the array changes, not when a field the key reads changes. Key by something that stays the same for the item\'s lifetime, such as an id.\n\nWith a key function, an item whose key matches but whose object changed is re-rendered, so rows never show stale data. This means a key function doesn\'t keep rows for refetched data: objects recreated from a server response re-render even when their ids match. To keep those rows, keep the objects that didn\'t change (reuse the previous object for an id whose fields are the same).\n\n> [!NOTE]\n> The `index` argument is the item\'s position when its row rendered. Rows that are kept aren\'t re-rendered when they move, so don\'t use `index` to identify an item later; use the item or its id.\n\n| Good keys | Bad keys |\n|---|---|\n| `(item) => item.id` | `(item, index) => index` (rows follow positions, not items) |\n| `(item) => item.uuid` | `() => Math.random()` (nothing is ever reused) |\n| `(item) => item.category + "/" + item.slug` | `(item) => item.category` (collides) |\n\nReconciliation moves the fewest nodes it can (it keeps the longest run of items already in order). Adding or removing one item among thousands touches one row.\n\nTo highlight the selected row of a long list, use [`selector`](reactivity.md#selection-one-value-many-keys): a selection change then updates two rows, not every row.\n\n## Match\n\n`Match(value, cases)` renders the case that matches the current value, and returns a signal of that case\'s result. `value` is a signal or a function. Matching is checked like a `switch` over a union:\n\n- Case names must be values of the matched type. A misspelled case is a compile error.\n- A finite union (`"a" | "b"`, `boolean`, `0 | 1 | 2`, `T | null`) must handle every value, unless `_` handles the rest. A missing case is a compile error that names it.\n- Open types (`string`, `number`) always need `_`.\n- The result type is the union of what the cases return.\n\n### Unions\n\n```ts\ntype Status = "idle" | "loading" | "error";\nconst status = $(Mut<Status>("idle"));\n\nMatch(status, {\n  idle: () => p("Ready"),\n  loading: () => p("Loading…"),\n  error: () => p("Something went wrong"),\n});\n\n// @ts-expect-error\nMatch(status, { idle: () => p("Ready"), loading: () => p("…") }); // ❌ property \'error\' is missing\n```\n\n### Strings\n\nA plain `string` is open, so `_` is required:\n\n```ts\ndeclare function Home(): HTMLElement; // @hide\ndeclare function Docs(): HTMLElement; // @hide\ndeclare function NotFound(): HTMLElement; // @hide\nconst route = $(Mut("#home"));\n\nMatch(route, {\n  "#home": () => Home(),\n  "#docs": () => Docs(),\n  _: () => NotFound(),\n});\n```\n\n### Booleans\n\nBooleans are matched by name:\n\n```ts\nconst online = $(Mut(true));\n\nconst label = Match(online, {\n  true: () => "Online",\n  false: () => "Offline",\n}); // Signal<string>\n```\n\n### Numbers and ranges\n\nBesides exact values, number cases can be comparisons (`"<18"`, `">=65"`) or ranges: `"18..64"` is inclusive, and interval notation picks each end with `[`/`]` (inclusive) or `(`/`)` (exclusive). Exact values are tried first, then patterns in the order written. A malformed pattern is a compile error.\n\n```ts\nconst age = $(Mut(25));\n\nMatch(age, {\n  "<13": () => "Child",\n  "[13..18)": () => "Teen",\n  "[18..65)": () => "Adult",\n  _: () => "Senior",\n});\n```\n\n### Discriminated unions\n\nPass the name of the tag field before the cases. Each case receives a signal of its own member, so its fields are typed without casts:\n\n```ts\ntype Load =\n  | { status: "loading" }\n  | { status: "ready"; items: string[] }\n  | { status: "error"; message: string };\n\ndeclare const load: Signal<Load>; // @hide\nMatch(load, "status", {\n  loading: () => p("Loading…"),\n  ready: (s) => ul(() => s.value.items.forEach((item) => li(item))),\n  error: (s) => p(s.value.message),\n});\n```\n\n`load` can be any signal or function that returns a `Load`, including a store field: `Match(() => page.load, "status", { … })`, where `page.load` holds the union ([Unions](stores.md#unions)). [Loading data](../examples.md#loading-data) shows the pattern.\n\nWhen the value changes to a different tag, the case switches. Replace the value to change its tag (`page.load = { status: "ready", items }`); don\'t change the tag of an object in place.\n\n### The case\'s value\n\nEvery case receives a signal of the matched value, narrowed to that case (`_` receives the full type). A case re-renders only when the **matched case** changes, so read the signal inside a binding to follow changes within the same case:\n\n```ts\nconst age = $(Mut(25)); // @hide\nMatch(age, {\n  "[18..65)": (a) => p($(() => `Adult, ${a.value}`)), // updates as age changes within 18..64\n  _: (a) => p(a),\n});\n```\n\n### Match as a value\n\nBecause `Match` returns a signal, it works anywhere a reactive value does. It still drops its markers into the current parent where it\'s called, so call it inside the element it belongs to:\n\n```ts\nconst score = $(Mut(10));\n\np({\n  textContent: Match(score, {\n    10: () => "Perfect score!",\n    0: () => "Maybe next time…",\n    _: (s) => `Score: ${s.value}`,\n  }),\n});\n```\n\n## Catch\n\n`Catch(render, fallback)` is an error boundary. If `render` throws, or an effect, binding or control-flow block inside it throws later, the content is disposed and `fallback(error, reset)` renders in its place. `reset()` tries the content again:\n\n```ts\ntype Point = { x: number; y: number };\ndeclare function Chart(points: Point[]): void; // @hide\nconst data = $({ points: [] as Point[] }, "points");\n\nCatch(\n  () => Chart(data.points),\n  (error, reset) =>\n    div({ class: "error" }, () => {\n      p(`The chart failed: ${String(error)}`);\n      button("Try again", reset);\n    }),\n);\n```\n\n- The nearest boundary handles the error. An error thrown by a fallback goes to the next `Catch` up.\n- Without a boundary, an error thrown during an update propagates to the code that wrote the signal, as before.\n- Event handlers, timers and promise callbacks run outside the render tree, so `Catch` doesn\'t see their errors. Handle those where they happen; for requests, [`resource`](reactivity.md#async-data) turns failures into its `error` state.\n\n## Portal\n\n`Portal(target, render)` renders content into another element, typically `document.body` for modals, toasts and menus that must escape `overflow: hidden` or a stacking context. The content still belongs to the component that rendered it: it sees that component\'s [context](components.md#context), and it\'s removed when the component is.\n\n```ts\nconst ui = $({ open: false }, "open");\n\nbutton("Open", () => (ui.open = true));\nShow(() => ui.open, () => {\n  Portal(document.body, () =>\n    div({ class: "modal", role: "dialog", ariaModal: true, ariaLabel: "Example" }, () => {\n      p("Rendered at the end of <body>");\n      button("Close", () => (ui.open = false));\n    }),\n  );\n});\n```\n\n`target` can also be a selector. A selector that matches nothing throws [E103](../errors.md#e103).\n';var ta=`# Components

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
`;var na="# Accessibility\n\nFia checks accessibility at every stage: the types reject inaccessible markup as you write it, development builds audit the rendered page after every change, and tests fail when the UI breaks WCAG. The standard is **WCAG 2.2 level AA**, the level the European Accessibility Act, the ADA and Section 508 point to.\n\n| Stage | What checks it | What it catches |\n|---|---|---|\n| Writing code | The types | Images without `alt`, invalid ARIA values, roles missing a required name or state |\n| Developing | `enableDiagnostics()` from `fia/dev` | Every rule below, live in the console, after each DOM change |\n| Testing | `expectAccessible()` from `fia/testing` | Every rule below, as a failing test |\n| Anywhere | `audit()` from `fia/a11y` | Every rule below, as data |\n\nNone of it reaches production: the audit lives in its own entry point, so it adds nothing to your bundle.\n\n## In the types\n\nMany accessibility mistakes are compile errors in Fia.\n\n`img` requires `alt` in every form. Say what the image shows or does, or pass `\"\"` for a purely decorative image so screen readers skip it:\n\n```ts\nimg({ src: \"/team.jpg\", alt: \"The team at the 2025 offsite\" });\nimg(\"/avatar.png\", \"Your profile picture\");\nimg({ src: \"/divider.svg\", alt: \"\" }); // decorative\n\n// @ts-expect-error - an image needs alt text\nimg({ src: \"/team.jpg\" });\n```\n\nARIA props take only the values the spec allows, and roles get the attributes they require. A `listbox`, `dialog` or `slider` without a name doesn't compile, nor does a `checkbox` role without `aria-checked`. See [Type safety](type-safety.md#aria).\n\n## While you develop\n\n`enableDiagnostics()` from `fia/dev` audits the page after every render and DOM change, and logs each problem once, with the element, so you can reveal it in the browser's inspector:\n\n```ts\nimport { enableDiagnostics } from \"fia/dev\";\n\nif (location.hostname === \"localhost\") enableDiagnostics();\n```\n\n```text\n[Fia W219] <div class=\"card\"> (\"Project Apollo\") has a click handler but isn't a control, so keyboard and screen-reader users can't use it. Use button() for actions and a() for navigation: they take focus and fire click on Enter and Space by themselves. ... (WCAG 2.1.1) See https://o-sofos.github.io/fia/#/errors#w219\n```\n\nThe audit is on by default. The `a11y` option takes the same options as `audit()`, or `false` to turn it off:\n\n```ts\nimport { enableDiagnostics } from \"fia/dev\"; // @hide\nenableDiagnostics({ a11y: { level: \"AAA\" } });           // stricter contrast\nenableDiagnostics({ a11y: { disable: [\"heading-order\"] } });\nenableDiagnostics({ a11y: false });\n```\n\nProjects made with `bun create fia` turn diagnostics on in development already.\n\n## In tests\n\n`expectAccessible()` from `fia/testing` fails the test with every violation, each with its fix. Check each state of a component, not only the first render:\n\n```ts\nimport { expectAccessible, fire, render } from \"fia/testing\";\ndeclare function test(name: string, fn: () => void): void; // @hide\ndeclare function App(): HTMLElement; // @hide\n\ntest(\"the todo list is accessible\", () => {\n  const view = render(() => App());\n  expectAccessible(view);\n\n  fire.input(view.get(\"input[type=text]\"), \"Write tests\");\n  fire.submit(view.get(\"form\"));\n  expectAccessible(view); // with a todo in the list\n\n  view.dispose();\n});\n```\n\nPass `document` instead of a render result to add the page-level rules (`<html lang>`, `<title>`, zoom, a main landmark, focus styles in stylesheets).\n\n## Running the audit yourself\n\n`audit(root, options)` from `fia/a11y` returns the violations as data, for a custom report, a CI script, or a browser extension of your own. Each `A11yViolation` has the `code`, `rule` id, `wcag` criterion, `level`, `element` and the full `message`:\n\n```ts\nimport { audit } from \"fia/a11y\";\n\nfor (const v of audit(document)) {\n  console.warn(`${v.code} ${v.rule} (WCAG ${v.wcag})`, v.element);\n}\n```\n\n`AuditOptions` has three settings:\n\n- `level`: a `WcagLevel`, `\"A\"`, `\"AA\"` (the default) or `\"AAA\"`. AAA raises the contrast minimum to 7:1.\n- `bestPractices`: run the rules marked as best practice below. Default `true`.\n- `disable`: rule ids or codes to skip, such as `[\"color-contrast\"]` or `[\"W224\"]`.\n\n`A11Y_RULES` lists every rule as an `A11yRule` with its code, id, criterion, level and title. Two helpers are exported too. `contrastRatio(foreground, background)` measures a colour pair the way WCAG does, so you can check a palette before it ships. `accessibleName(element)` returns what a screen reader announces for an element.\n\n```ts\nimport { accessibleName, contrastRatio } from \"fia/a11y\";\n\ncontrastRatio(\"#767676\", \"#ffffff\"); // 4.54: passes AA for body text\naccessibleName(document.querySelector(\"button\")!); // \"Close dialog\"\n```\n\n## The rules\n\nEach rule links to its entry on the [errors page](../errors.md#accessibility), which explains the problem and the fix.\n\n| Code | Rule | WCAG | What it requires |\n|---|---|---|---|\n| [W201](../errors.md#w201) | `img-alt` | 1.1.1 A | Images, image buttons, image-map areas and `role=\"img\"` have a text alternative |\n| [W202](../errors.md#w202) | `alt-text-quality` | 1.1.1 A | Alt text isn't a file name or a placeholder word |\n| [W203](../errors.md#w203) | `button-name` | 4.1.2 A | Buttons have an accessible name |\n| [W204](../errors.md#w204) | `link-name` | 2.4.4 A | Links have an accessible name |\n| [W205](../errors.md#w205) | `form-label` | 3.3.2 A | Form fields have a label; a placeholder isn't one |\n| [W206](../errors.md#w206) | `frame-title` | 4.1.2 A | Frames have a title |\n| [W207](../errors.md#w207) | `html-lang` | 3.1.1 A | The page declares a valid language |\n| [W208](../errors.md#w208) | `lang-valid` | 3.1.2 AA | `lang` attributes are valid language tags |\n| [W209](../errors.md#w209) | `document-title` | 2.4.2 A | The page has a title |\n| [W210](../errors.md#w210) | `heading-order` | 1.3.1, best practice | Heading levels go down one at a time |\n| [W211](../errors.md#w211) | `empty-heading` | 2.4.6 AA | Headings have text |\n| [W212](../errors.md#w212) | `list-structure` | 1.3.1 A | Lists contain list items, and list items sit in lists |\n| [W213](../errors.md#w213) | `table-headers` | 1.3.1 A | Data tables have header cells with valid scope |\n| [W214](../errors.md#w214) | `duplicate-id` | 4.1.2 A | Ids are unique |\n| [W215](../errors.md#w215) | `aria-valid` | 4.1.2 A | Roles and ARIA attributes exist and have valid values |\n| [W216](../errors.md#w216) | `aria-required` | 4.1.2 A | Roles have the states they require |\n| [W217](../errors.md#w217) | `aria-idref` | 1.3.1 A | ARIA and `label for` references point at existing ids |\n| [W218](../errors.md#w218) | `aria-hidden-focus` | 4.1.2 A | Content hidden from screen readers can't take focus |\n| [W219](../errors.md#w219) | `keyboard-click` | 2.1.1 A | Anything with a click handler works from the keyboard |\n| [W220](../errors.md#w220) | `tabindex-positive` | 2.4.3 A | No positive `tabindex` |\n| [W221](../errors.md#w221) | `role-focusable` | 2.1.1 A | Elements with a widget role can take focus |\n| [W222](../errors.md#w222) | `focus-visible` | 2.4.7 AA | Focus outlines aren't removed without a replacement |\n| [W223](../errors.md#w223) | `nested-interactive` | 4.1.2 A | Buttons and links don't contain other controls |\n| [W224](../errors.md#w224) | `color-contrast` | 1.4.3 AA (1.4.6 AAA) | Text contrasts enough with its background |\n| [W225](../errors.md#w225) | `media-captions` | 1.2.2 A | Videos have captions |\n| [W226](../errors.md#w226) | `media-autoplay` | 1.4.2 A | Nothing plays sound by itself |\n| [W227](../errors.md#w227) | `meta-viewport` | 1.4.4 AA | The page can be zoomed |\n| [W228](../errors.md#w228) | `meta-refresh` | 2.2.1 A | The page doesn't refresh or redirect on a timer |\n| [W229](../errors.md#w229) | `no-blink` | 2.2.2 A | Nothing blinks or scrolls without a way to stop it |\n| [W230](../errors.md#w230) | `autocomplete-valid` | 1.3.5 AA | `autocomplete` uses valid autofill tokens |\n| [W231](../errors.md#w231) | `landmark-main` | 2.4.1, best practice | The page has a main landmark |\n| [W232](../errors.md#w232) | `aria-name` | 4.1.2 A | Dialogs and custom widgets have an accessible name |\n| [W233](../errors.md#w233) | `label-in-name` | 2.5.3 A | A control's accessible name contains its visible label |\n\nContent that is hidden (`hidden`, `display: none`, `aria-hidden=\"true\"`, `inert`) is skipped wherever the rule allows. The keyboard rule (W219) can be exact because Fia registers every `on*` handler itself, so the audit knows which elements react to clicks.\n\n## What no tool can check\n\nAn automated audit catches the mistakes a machine can see. Many WCAG criteria need a person's judgement, and passing the audit is where testing starts, not where it ends. Before you ship, check by hand:\n\n- **Alt text is accurate.** The audit can tell that alt text exists, not that it describes the image.\n- **Keyboard flow.** Tab through every screen: the order follows the reading order, focus is always visible, nothing traps it, and dialogs move focus in and give it back when they close.\n- **Screen reader.** Use the main tasks with VoiceOver, NVDA or TalkBack. Listen for changes that happen silently, and announce them with `role: \"status\"` or `ariaLive: \"polite\"`.\n- **Zoom and reflow.** At 200% zoom and at a 320px-wide viewport, nothing is cut off and nothing needs scrolling in two directions.\n- **Colour alone.** Errors, required fields and states are not shown by colour alone.\n- **Motion.** Animations respect `prefers-reduced-motion`.\n- **Errors and help.** Form errors say what is wrong and how to fix it, next to the field, and link to it with `ariaDescribedBy`.\n- **Contrast the audit can't measure**, such as text over images and gradients, and the contrast of icons, borders and focus rings against what's next to them (3:1, WCAG 1.4.11).\n\n## Patterns\n\nPrefer native elements: `button`, `a`, `input`, `select`, `dialog` and `details` come with focus, keyboard support and screen-reader semantics. Use an ARIA role only when no element fits.\n\n```ts\nconst open = $(Mut(false));\n\nbutton({\n  textContent: \"Menu\",\n  ariaExpanded: $(() => (open.value ? \"true\" : \"false\")),\n  ariaControls: \"main-menu\",\n  onclick: () => (open.value = !open.value),\n});\nnav({ id: \"main-menu\", ariaLabel: \"Main\", hidden: $(() => !open.value) }, () => {\n  ul(() => {\n    li(() => a(\"/\", \"Home\"));\n    li(() => a(\"/docs\", \"Docs\"));\n  });\n});\n```\n\nAnnounce changes that happen without a page load, such as a saved form or a filtered list, in a status region that exists before the change:\n\n```ts\nconst results = $(Mut(12));\np($(() => `${results.value} results`), { role: \"status\" });\n```\n";var aa=`# Performance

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

The repository's benchmark suite compares builds against any git ref (\`bun run bench --against <ref>\`), and Fia runs in the [js-framework-benchmark](https://github.com/krausest/js-framework-benchmark) harness. See [Contributing](../contributing.md).
`;var oa=`# Type safety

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

\`img\` requires \`alt\` the same way. The types catch what can be known from one call; the [accessibility audit](accessibility.md) checks the rendered page for the rest, such as contrast, labels and keyboard access.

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

Use \`"strict": true\`: Fia's guarantees about \`null\`, read-only state and narrowing depend on it. Add the flags Fia itself compiles with, \`noUncheckedIndexedAccess\` and \`exactOptionalPropertyTypes\` above all, so reading past the end of an array or setting an optional prop to \`undefined\` is a compile error rather than a runtime one. Projects from \`bun create fia\` have them on. See [Installation](../installation.md#typescript-settings) for the full list and what each catches.

Fia's own types are tested under the same flags. A store holding an array is typed as an array, so its reads are \`T | undefined\` too:

\`\`\`ts
const tags = $(Mut(["fia", "signals"]));
const first = tags[0]; // string | undefined
p(first ?? "no tags");
\`\`\`

## What types can't see: \`fia/check\` {#fia-check}

Some mistakes have the right types and still misbehave, because the problem is *when* the code runs. \`p(count.value)\` passes a valid string, but the string is read once, so the paragraph shows the first count forever. \`fia/check\` finds these at compile time. It reads your project with the TypeScript compiler's own type information, and reports each mistake with the code the runtime would warn with:

| Code | It reports |
|---|---|
| [W101](../errors.md#w101) | \`$e()\` at the top level of a module, where nothing owns or disposes it |
| [W102](../errors.md#w102) | a computed \`$(() => ...)\` that writes a signal |
| [W103](../errors.md#w103) | an element, \`Show\`, \`Each\`, \`Match\` or \`Portal\` at the top level of a module, with no parent |
| [W104](../errors.md#w104) | a writable signal read in the arguments of an element or control-flow call: \`p(count.value)\`, \`div({ class: open.value ? ... })\` |
| [W106](../errors.md#w106) | an effect that writes a signal it also reads |

\`\`\`text
src/App.ts:12:7 - error W104: [Fia W104] count.value is read once while rendering, so p() shows its first value and never updates. Pass the signal itself (count), or derive the value: $(() => ...count.value...). See https://o-sofos.github.io/fia/#/errors#w104
\`\`\`

It only reports what it can prove from the source, so correct code never fails it. Reads inside functions (handlers, \`$(() => ...)\`, \`Show\`'s condition, \`untrack\`) aren't reported, because those run later or are tracked. \`enableDiagnostics()\` from \`fia/dev\` still catches, while the app runs, the cases the source alone can't show.

### Code that works but is slow {#fia-check-performance}

\`fia/check\` also fails the build on code that is correct but provably slow, and says what to change:

| Code | It reports |
|---|---|
| [P301](../errors.md#p301) | \`delete obj.key\` on a property the type declares: V8 then stores the object as a dictionary, and every later property access on it is slower |
| [P302](../errors.md#p302) | a signal or store property read on every iteration of a loop, or every call of a \`.map()\`-style callback, inside an effect or computed, though nothing in the loop writes it |

Each rule is there because the slowdown was measured, in V8 (Chrome, Edge, Node) and JavaScriptCore (Safari, Bun), not because a style guide says so; the errors page gives the numbers. Most engine slowdowns depend on values the source can't show (whether a number stays a small integer, how many object shapes reach one call), so \`fia/check\` doesn't guess at those.

Apps made with \`bun create fia\` run it in \`bun run check\`, between \`tsc\` and the tests, from \`scripts/fia-check.ts\`. To add it to another project, save that script:

\`\`\`ts nocheck
// scripts/fia-check.ts: run with \`bun scripts/fia-check.ts\` after \`tsc --noEmit\`
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { check, formatProblem } from "@fia/core/check";

const api = new API({ cwd: process.cwd() });
const problems = await check({ api, SyntaxKind, project: "tsconfig.json" });
await api.close();

for (const problem of problems) console.error(formatProblem(problem, process.cwd()));
if (problems.length > 0) process.exit(1);
\`\`\`

Fia doesn't depend on TypeScript: you pass in the compiler's API, which your project already has. \`check()\` takes TypeScript 7.0's API (\`typescript/unstable/async\` and \`typescript/unstable/ast\`, as above) or 7.1's, which moved to \`typescript/async\` and \`typescript/ast\`: on 7.1, change the two import paths and nothing else. The [errors page](../errors.md#caught-by) lists, for every code, whether the compiler, \`fia/check\` or only the running app catches it.

### In your editor {#fia-check-editor}

The [Fia extension for VS Code](https://github.com/o-sofos/fia/tree/main/vscode-fia) shows the same problems as you type. Each one is underlined on the exact code, with the fix in the hover and the code linking to its errors-page entry. It runs on the language server of the [TypeScript 7 extension](https://marketplace.visualstudio.com/items?itemName=TypeScriptTeam.native-preview), version 1.1 or later, the server that already gives you completions and type errors. So it sees your unsaved changes and starts no second compiler. TypeScript 7 has no in-editor plugins, which is why this is an extension rather than a \`tsconfig.json\` entry. It needs TypeScript 7.1 or later as the editor's TypeScript version. The TypeScript 7 extension's bundled version is recent enough, and your project can keep building with 7.0.

Every other editor tool can do the same with \`checkFile()\`. It checks one file of a project the language server already has open:

\`\`\`ts nocheck
import { API } from "typescript/async";
import { SyntaxKind } from "typescript/ast";
import { checkFile } from "@fia/core/check";

// The pipe comes from the language server's custom/initializeAPISession request
const api = await API.fromLSPConnection({ pipe });
// Naming the file in openFiles brings the editor's latest changes to it into the snapshot
const snapshot = await api.getCurrentLanguageServerSnapshot({ openFiles: [fileName] });
const project = await snapshot.getDefaultProjectForFile(fileName);
const problems = project ? await checkFile({ project, SyntaxKind, file: fileName }) : [];
await snapshot.dispose();
\`\`\`

Each problem has \`line\`, \`column\`, \`endLine\` and \`endColumn\` (1-based, the end just past the code), so an editor can underline exactly the code it is about.
`;var ra='# SVG\n\nSVG elements live in their own entry point, `fia/svg`, because several SVG tag names (`a`, `title`, …) clash with HTML ones. They\'re created in the SVG namespace and take typed SVG attributes. Most are exported under their tag names; five carry an `svg` prefix even here: `svgTitle`, `svgMask`, `svgFilter`, `svgSwitch` and `svgSet`.\n\n```ts\nimport { svg, circle, path } from "fia/svg";\n\nsvg({ width: 120, height: 120, viewBox: "0 0 120 120" }, () => {\n  circle({ cx: 60, cy: 60, r: 50, fill: "none", stroke: "currentColor", strokeWidth: 4 });\n  path({ d: "M40 60 L55 75 L82 45", fill: "none", stroke: "currentColor", strokeWidth: 6 });\n});\n```\n\n## From the main entry point\n\n`fia` re-exports the most common SVG elements with an `svg` prefix, so they can sit next to HTML elements in one import:\n\n```ts\nimport { div, svg, svgCircle } from "fia";\n\ndiv({ class: "badge" }, () => {\n  svg({ width: 16, height: 16, viewBox: "0 0 16 16" }, () => {\n    svgCircle({ cx: 8, cy: 8, r: 6, fill: "currentColor" });\n  });\n});\n```\n\n## Reactive attributes\n\nLike HTML props, any SVG attribute can be a signal:\n\n```ts\nimport { $, Mut } from "fia";\nimport { svg, rect } from "fia/svg";\n\nconst value = $(Mut(40));\n\nsvg({ width: 200, height: 20, viewBox: "0 0 200 20" }, () => {\n  rect({ x: 0, y: 0, width: 200, height: 20, fill: "#eee" });\n  rect({ x: 0, y: 0, width: $(() => value.value * 2), height: 20, fill: "teal" });\n});\n```\n\n## Names\n\nAttributes accept both their SVG spelling and camel case: `stroke-width` and `strokeWidth` are the same prop. Text-bearing elements (`text`, `tspan`, `textPath`, `svgTitle`) take their text as an argument. Unlike HTML text elements, props come **first** when you pass both: `text({ x: 10, y: 20 }, "Label")`.\n\nThe [API reference](../../../../docs/api.md#svg-elements) lists every SVG element.\n';var sa=`# Best practices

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

## Accessibility

- Use the element for the job: \`button\` for actions, \`a\` for navigation, \`label\` around or for every input, headings in order.
- Give icon-only buttons an \`ariaLabel\`.
- Fia's ARIA types reject roles without required names (\`listbox\`, \`dialog\`, …) and invalid \`aria-*\` values. Fix the markup rather than casting.
- Prefer native \`dialog\`, \`details\` and form validation to hand-built versions.
- Never put \`onclick\` on a \`div\` or \`span\`: use \`button\` or \`a\`, which work from the keyboard.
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
| \`const { name } = store\` | \`name\` is frozen at its first value | Read \`store.name\` in the binding |
| \`button("Save", props, () => { span("…") })\` | The callback is the click handler, so nothing renders | \`button({ ...props, textContent: "Save" }, () => …)\` |
| Writing a read-only signal or key | Compile error; throws at runtime | \`Mut(...)\` or list the key in \`$(obj, "key")\` |
| An effect writes what it reads | It re-runs itself | Derive with \`$(() => …)\` |
| Using \`Each\`'s \`index\` as identity | The wrong item changes after a reorder | Use the item or its id |
| A timer without \`onCleanup\` | It keeps running after the component is gone | \`onCleanup(() => clearInterval(id))\` |
| \`Show\` for a condition that never changes | Needless bookkeeping | Plain \`if\` |

In development, [\`enableDiagnostics()\`](errors.md#dev-diagnostics) from \`fia/dev\` warns about the first row, effects that write what they read, \`Show\` over a condition that never changes, and other mistakes the types can't catch: effects nobody disposes, writes inside computeds, elements with no parent.

## For coding agents

[Coding agents](agents.md) has a block of these rules to paste into your repository's \`AGENTS.md\`, along with where agents find the docs, how they should check their work, and what to look for when reviewing their code.
`;var ia=`# Coding agents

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
- Accessible by default (WCAG 2.2 AA): \`button\` for actions and \`a\` for
  navigation (never \`onclick\` on a \`div\`), a \`label\` for every input,
  \`ariaLabel\` on icon-only buttons, real \`alt\` text on every \`img\` (\`""\` only
  if decorative), headings in order, \`role: "status"\` for live updates.

### Testing
- Test components with \`@fia/core/testing\`: \`render(() => App())\`, \`fire.click(view.get("button"))\`, assert on \`view.text()\`, call \`expectAccessible(view)\` after each state change, then \`view.dispose()\`. Wrap stateful tests in \`expectNoLeaks\`.
- In development, call \`enableDiagnostics()\` from \`@fia/core/dev\` and fix every \`[Fia W…]\` warning, including the accessibility ones (W2xx). To see why something re-ran or leaked in a running page, use \`startInspector({ global: "__fia" })\` from \`@fia/core/devtools\` and read \`__fia.snapshot()\`.

### Before finishing
- \`npx tsc --noEmit\` passes in strict mode. Fix errors at their cause.
- Fia's check passes, if the project has one (apps from \`bun create fia\` run
  \`scripts/fia-check.ts\` in \`bun run check\`). It reports, as \`W1xx\` errors, the
  mistakes that type-check but misbehave, like \`p(count.value)\`, and as \`P3xx\`
  errors code that works but is slow, like a signal read inside a \`.map()\`
  callback in a computed: read it once before the loop.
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
`;var la=`# Errors and warnings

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
| [E005](#e005) | Run time | Which provider encloses a component is decided by the tree as it renders. |
| [E101](#e101) | Run time | Whether a selector matches depends on the page. Pass an element and the types reject a lookup that may be null. |
| [E102](#e102) | Compiler | For an element target. An element found by a selector is checked at run time. |
| [E103](#e103) | Run time | Whether a selector matches depends on the page. Pass an element and the types reject a lookup that may be null. |
| [E104](#e104) | Run time | Whether a DOM exists depends on where the code runs. |
| [E105](#e105) | Run time | Whether the entry file exists depends on the project's files. |
| [E106](#e106) | Run time | What the entry does outside the browser shows only when it runs. |
| [W001](#w001) | Run time | Keys come from the list's data. |
| [W002](#w002) | Run time | Whether the system has a file watcher left shows only when the dev server starts. |
| [W101](#w101) | \`fia/check\` | At the top level of a module. An effect created outside an owner some other way is reported by fia/dev. |
| [W102](#w102) | \`fia/check\` | In the computed's own body. A write in a function it calls is reported by fia/dev. |
| [W103](#w103) | \`fia/check\` | At the top level of a module, except \`html()\`, \`head()\` and \`body()\`, which belong there. An element created outside a parent some other way is reported by fia/dev. |
| [W104](#w104) | \`fia/check\` | In the arguments of an element or control-flow call. A value read earlier and passed in is reported by fia/dev. |
| [W105](#w105) | Compiler | Code that bypasses the types still gets the old behaviour, with this warning. |
| [W106](#w106) | \`fia/check\` | In the effect's own body. A read or write in a function it calls is reported by fia/dev. |
| [W107](#w107) | Run time | Whether a function reads signals shows only when it runs. |
| [W108](#w108) | Run time | The server's HTML and the client's state meet only in the browser. |
| [P301](#p301) | \`fia/check\` | Anywhere in your code. A key deleted through a variable, or covered only by an index signature, isn't reported: those objects are dictionaries already. |
| [P302](#p302) | \`fia/check\` | In an effect's or computed's own body, for reads that run on every iteration. A read in a branch, or in a function the loop calls, isn't reported. |

**Compiler** means \`tsc\` rejects the code. **\`fia/check\`** means it type-checks, but [Fia's check](guide/type-safety.md#fia-check) fails the build on it: apps made with \`bun create fia\` run it in \`bun run check\`, and the [Fia extension for VS Code](guide/type-safety.md#fia-check-editor) underlines it as you type. **Run time** means only the running app can see it; \`enableDiagnostics()\` from \`fia/dev\` warns about it while you develop (see [Dev diagnostics](#dev-diagnostics)).

Fia's tests hold this table to the truth: each Compiler row has a test whose failing line the type checker must reject and the runtime must reject with the same code, and each \`fia/check\` row has a test that runs the TypeScript compiler on code with that mistake.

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

### E104

**\`renderToString()\` has no DOM to build elements in.** Fia creates real DOM nodes, and server runtimes (Bun, Node, Deno) have no \`document\`. Pass a window from a DOM implementation, created once when the server starts:

\`\`\`ts
import { Window } from "happy-dom";
import { p } from "fia";
import { renderToString } from "fia/server";

const window = new Window();
const html = renderToString(() => p("Hello"), { window });
\`\`\`

### E105

**\`fia dev\` or \`fia build\` found no entry.** Without a name, they look for \`src/main.ts\`, then \`main.ts\`, in the folder they run in. Create one of them, or name the entry:

\`\`\`bash
bun scripts/fia.ts dev app/page.ts
\`\`\`

### E106

**\`main.ts\` threw while \`fia build\` prerendered it.** The build runs \`main.ts\` once outside the browser, in happy-dom, to put the page's HTML in \`index.html\` before any script loads. Code that needs a real browser fails there: layout (\`offsetHeight\`, \`getBoundingClientRect\`), or a browser API happy-dom lacks. Move it into \`onMount\`, which the prerender doesn't run:

\`\`\`ts
div((el, onMount) => {
  onMount(() => {
    console.log(el.getBoundingClientRect().width); // ✅ runs in the browser only
  });
});
\`\`\`

Or build without prerendering: \`bun run build --no-prerender\`. The page then starts empty and fills in when the script runs.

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

Some mistakes type-check and throw nothing, but misbehave: a binding that never updates, an effect that is never disposed. [\`fia/check\`](guide/type-safety.md#fia-check) fails the build on most of them (the table [above](#caught-by) says which), and \`enableDiagnostics()\` from \`fia/dev\` warns about all of them while you develop. Load it only in development builds, so production bundles leave it out:

\`\`\`ts
import { mount, div } from "fia";
import { enableDiagnostics } from "fia/dev";

const isDev = location.hostname === "localhost"; // or your bundler's dev flag
if (isDev) enableDiagnostics();

mount(() => div("App"), "#app");
\`\`\`

Each code is reported once per call site, with the stack where it happened. Pass \`onWarning\` to collect the \`Diagnostic\` objects yourself (for example, to fail a test on any warning), and \`untrackedReads: false\` in the \`DiagnosticsOptions\` to turn W104 off. W106 and W107 catch two mistakes a linter would otherwise look for: an effect that writes what it reads, and control flow over static values. The function returns one that turns diagnostics off again. Without \`fia/dev\`, the library holds one unset hook and none of the warning text.

\`\`\`ts
import { enableDiagnostics, type Diagnostic } from "fia/dev";

const warnings: Diagnostic[] = [];
const stop = enableDiagnostics({ onWarning: (d) => warnings.push(d) });
// ... render and exercise the app ...
stop();
if (warnings.length > 0) throw new Error(warnings.map((d) => d.message).join("\\n"));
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

The first stack frame may be inside Fia, when the effect belongs to a binding (an element created outside a component). Look further down for your code.

### W102

**A signal or store was written while a computed ran.** Computeds should be pure: a write from one makes the result depend on when the computed happens to be read. Derive the value instead, or write it from an effect or an event handler:

\`\`\`ts
const todos = $({ list: [] as string[] }, "list");

// ❌ $(() => { total.value = todos.list.length; return todos.list; })
const total = $(() => todos.list.length); // ✅ derive it
\`\`\`

### W103

**An element was created with no parent context**, so Fia appended it to \`document.body\`. Create elements inside a parent element's children callback: at the top level of \`main.ts\`, that's [\`body()\`](guide/elements.md#the-page-html-head-and-body), which renders into the page's own \`<body>\`:

\`\`\`ts
body(() => {
  p("inside the page"); // ✅ appended to <body>
});
\`\`\`

Or inside the component you pass to \`mount()\`, which uses the mount target as the parent:

\`\`\`ts
mount(() => div(() => {
  p("inside the app"); // ✅ appended to the div
}), "#app");
\`\`\`

### W104

**A writable signal was read once while rendering**, so the DOM shows its first value and never updates. Pass the signal itself, read it in a function Fia re-runs, or wrap a deliberate one-time read in \`untrack()\`:

\`\`\`ts
const count = $(Mut(0));

// ❌ p(\`Count: \${count.value}\`): the text never changes
p(count); // ✅ bound to the signal
p($(() => \`Count: \${count.value}\`)); // ✅ a computed re-runs
Show(() => count.value > 0, () => p("positive")); // ✅ read inside a function
const initial = untrack(() => count.value); // ✅ a one-time read on purpose
\`\`\`

Read-only signals (\`$(value)\` without \`Mut\`) never change, so reading them while rendering is fine and isn't reported. Neither are the signals \`Show\` and \`Match\` pass to their branches.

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

If the effect really must update what it reads (a counter of its own runs, say), read it with \`peek()\` or \`untrack()\` so it isn't a dependency.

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

## Performance

The \`P3xx\` codes mark code that works but is provably slow. Only [\`fia/check\`](guide/type-safety.md#fia-check-performance) reports them, at compile time, so they fail \`bun run check\` in apps made with \`bun create fia\`. A rule is here only when a real engine measurably slows down and the source alone proves the code triggers it. The numbers below are from Node 22 (V8, as in Chrome and Edge) and Bun (JavaScriptCore, as in Safari).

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

Loops are \`for\`, \`for…of\`, \`for…in\`, \`while\` and \`do\`, plus the callbacks of an array's, \`Set\`'s or \`Map\`'s \`forEach\`, \`map\`, \`filter\`, \`reduce\`, \`some\`, \`every\`, \`find\` and the like. Only reads that run on every iteration are reported: not those in an \`if\` branch, after a \`continue\`, \`break\` or \`return\`, on the right of \`&&\`, \`||\` or \`??\`, or in a function the loop creates. Async effects, and loops that write the value, are skipped.

When each row of a rendered list asks "am I selected?", [\`selector()\`](guide/reactivity.md#selection-one-value-many-keys) goes further: each row depends on its own key, so a selection change updates two rows instead of re-checking all of them.

## Accessibility

The \`W2xx\` warnings come from Fia's accessibility audit, which checks the rendered page against WCAG 2.2 AA. You see them in three places: live in the console while you develop (\`enableDiagnostics()\` runs the audit after every DOM change), as test failures from \`expectAccessible()\`, and from \`audit()\` in \`fia/a11y\` if you call it yourself. Each message names the element, what is wrong, how to fix it and the WCAG success criterion. [Accessibility](guide/accessibility.md) explains how the audit works and what it can't check.

\`\`\`text
[Fia W203] <button class="icon"> has no accessible name, so screen readers announce only "button". Give it text (button("Save", onSave)), or an aria-label for an icon-only button: button({ "aria-label": "Close" }, () => icon()). (WCAG 4.1.2) See https://o-sofos.github.io/fia/#/errors#w203
\`\`\`

### W201

**An image has no text alternative** (WCAG 1.1.1). Screen readers read out the file name, or nothing. Say what the image shows or does; if it is purely decorative, give it an empty \`alt\` so screen readers skip it. \`img\` requires \`alt\` at the type level, so you see this warning for images built by hand, cast, or given \`role="img"\` with no name.

\`\`\`ts
img({ src: "/team.jpg", alt: "The team at the 2025 offsite" });
img({ src: "/divider.svg", alt: "" }); // decorative
span({ role: "img", ariaLabel: "4 out of 5 stars" }, () => span("★★★★☆"));
\`\`\`

### W202

**Alt text is a file name or a placeholder** (\`"IMG_2041.jpg"\`, \`"image"\`, \`"photo"\`), not a description (WCAG 1.1.1). Screen readers already announce it as an image; the alt text should say what it shows or what it does.

\`\`\`ts
img({ src: "/q3.png", alt: "Revenue doubled from Q2 to Q3" });
\`\`\`

### W203

**A button has no accessible name** (WCAG 4.1.2), so screen readers announce only "button". Give it text, or an \`ariaLabel\` if it shows only an icon:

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
  body(() => h1("Hello"));
});
\`\`\`

or in \`index.html\`, if the app has one: \`<html lang="en">\`.

### W208

**An element's \`lang\` isn't a valid language tag** (WCAG 3.1.2). Use a BCP 47 tag such as \`en\`, \`en-GB\`, \`fr\` or \`pt-BR\`, with a hyphen, not an underscore:

\`\`\`ts
p("Bonjour tout le monde", { lang: "fr" });
\`\`\`

### W209

**The page has no \`<title>\`** (WCAG 2.4.2). The title is the first thing a screen reader says and what tabs and history show. Add one with \`head(() => title("My app"))\` in \`main.ts\`, or in \`index.html\`. In a single-page app, keep it current as the view changes: \`title()\` takes a signal.

### W210

**A heading skips a level**, such as an \`h4\` right after an \`h2\` (best practice, WCAG 1.3.1). Screen-reader users move around a page by its headings, and a skipped level suggests missing content. Go down one level at a time and change how a heading looks with CSS, not by picking a different level. Turn best-practice rules off with \`bestPractices: false\`.

### W211

**A heading has no text** (WCAG 2.4.6). Give it text, or use a plain element if it isn't a heading.

### W212

**A list is malformed** (WCAG 1.3.1): something other than \`li\` directly inside \`ul\` or \`ol\`, something other than \`dt\`, \`dd\` or \`div\` inside \`dl\`, or an \`li\` outside a list. Screen readers announce "list, 3 items" from this structure.

\`\`\`ts
ul(() => {
  li("First");
  li("Second");
});
\`\`\`

### W213

**A data table has no header cells** (WCAG 1.3.1), so screen readers can't say which column a cell is in. Use \`th\`, with \`scope\` where it helps. A table used only for layout should have \`role: "presentation"\`. Also reported for a \`scope\` other than \`col\`, \`row\`, \`colgroup\` or \`rowgroup\`.

\`\`\`ts
table(() => {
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

### W215

**A role or ARIA attribute doesn't exist, or has a value it doesn't accept** (WCAG 4.1.2): \`role="buton"\`, \`aria-labeledby\` (the attribute is \`aria-labelledby\`), \`aria-pressed="yes"\`. Fia's ARIA types reject these at compile time; the warning catches markup that crossed the type checker. Prefer the native element to an ARIA role wherever one exists.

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

**An ARIA reference or \`label for\` points at an id that doesn't exist** (WCAG 1.3.1): \`aria-labelledby\`, \`aria-describedby\`, \`aria-controls\` and the rest. Point it at an element on the page, or render the target before the element that refers to it.

### W218

**Something focusable is inside \`aria-hidden="true"\`** (WCAG 4.1.2). Keyboard users tab onto it, but screen readers announce nothing. Remove \`aria-hidden\`, take the element out of the tab order (\`tabIndex: -1\`, \`disabled\`), or make the whole hidden region \`inert\`, which does both.

### W219

**Something has a click handler but can't be used from the keyboard** (WCAG 2.1.1). A \`div\` or \`span\` with \`onclick\` can't take focus, and Enter and Space do nothing on it. Use \`button\` for actions and \`a\` for navigation; they do both for free. Fia sees handlers registered through its props, so this check covers every \`onclick\` in your components.

\`\`\`ts
// ❌ div({ class: "card", onclick: open }, …)
button({ class: "card", onclick: () => {} }, () => {
  h3("Project Apollo");
  p("Updated today");
});
\`\`\`

If it really must stay a \`div\`, it needs a widget \`role\`, \`tabIndex: 0\` and an \`onkeydown\` that handles Enter and Space; the message says which of these is missing.

### W220

**An element has a positive \`tabindex\`** (WCAG 2.4.3). It jumps ahead of everything else in the tab order, which is rarely what a keyboard user expects. Use \`tabIndex: 0\` to make something focusable in reading order, and reorder the DOM if the order is wrong.

### W221

**An element has a widget role (\`button\`, \`link\`, \`checkbox\`, \`tab\`, …) but can't take focus** (WCAG 2.1.1). Add \`tabIndex: 0\`, or \`-1\` for the inactive items of a widget that moves focus with a roving tabindex. Items of a composite that uses \`aria-activedescendant\` aren't reported.

### W222

**The focus outline is removed with no replacement** (WCAG 2.4.7), by an inline \`outline: none\` or a stylesheet rule like \`button:focus { outline: none }\`. Keyboard users then can't see where they are. Keep the outline, or style a clear indicator for \`:focus-visible\`:

\`\`\`css
button:focus-visible {
  outline: 3px solid #1a73e8;
  outline-offset: 2px;
}
\`\`\`

### W223

**A button or link contains another interactive element** (WCAG 4.1.2): a link inside a button, a button inside a link. Keyboards and screen readers can't reach the inner control reliably. Put the controls next to each other instead.

### W224

**Text doesn't contrast enough with its background** (WCAG 1.4.3). AA needs 4.5:1 for normal text and 3:1 for large text (24px, or 18.66px bold); with \`level: "AAA"\` the audit holds you to 7:1 and 4.5:1 (WCAG 1.4.6). The message gives the measured ratio and both colours. Check a pair with \`contrastRatio()\` from \`fia/a11y\`:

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

### W227

**The viewport blocks zoom** with \`user-scalable=no\` or a \`maximum-scale\` below 2 (WCAG 1.4.4). People with low vision zoom to read. Use:

\`\`\`html
<meta name="viewport" content="width=device-width, initial-scale=1">
\`\`\`

### W228

**The page refreshes or redirects on a timer** with \`<meta http-equiv="refresh">\` (WCAG 2.2.1), which may not leave people time to finish reading. Redirect on the server, or let people choose when to move on.

### W229

**A \`marquee\` or \`blink\` element** moves with no way to stop it (WCAG 2.2.2). Remove it. If motion matters, animate with CSS, give people a pause control, and respect \`prefers-reduced-motion\`.

### W230

**An \`autocomplete\` value isn't an autofill token** (WCAG 1.3.5), so browsers can't fill the field and assistive tech can't tell what it asks for. Use the standard tokens: \`name\`, \`email\`, \`tel\`, \`street-address\`, \`postal-code\`, \`cc-number\`, \`one-time-code\`, \`new-password\` and the rest, optionally after \`shipping\`/\`billing\` or \`section-*\`.

### W231

**The page has no \`main\` landmark** (best practice, WCAG 2.4.1), so keyboard and screen-reader users can't jump past the navigation to the content. Render \`main()\` around the app (\`body(() => main(App))\`), or mount it into \`<main id="app"></main>\` in \`index.html\`.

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

Case and punctuation don't matter, and symbols such as \`×\` or \`›\` aren't text labels, so an icon button may still say \`ariaLabel: "Close dialog"\`. A \`kbd\` shortcut hint inside the control isn't part of its label.
`;var ca=`# Testing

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
`;var da="# Debugging\n\nTwo development-only entry points help you see what the reactive runtime is doing. Neither is in the main `fia` import, so production bundles leave them out.\n\n| Import | What it does |\n|---|---|\n| `fia/dev` | `enableDiagnostics()`: warnings for mistakes that type-check but misbehave, and a live accessibility audit |\n| `fia/devtools` | `startInspector()`: the reactive graph and owner tree as JSON |\n\n## Diagnostics\n\n`enableDiagnostics()` warns, once per call site and with a stack, when an effect has no owner (W101), a computed writes state (W102), an element has no parent (W103), a writable signal is read once while rendering (W104), a deprecated call shape is used (W105), an effect writes a signal it read (W106), or `Show`/`Each`/`Match` is given something that never changes (W107). The [errors page](../errors.md#dev-diagnostics) explains each warning and its fix.\n\nIt also audits the page for accessibility after every DOM change and warns about each problem once per element (W201–W233), against WCAG 2.2 AA. Pass `a11y: false` to turn that off, or audit options such as `{ a11y: { level: \"AAA\" } }`. See [Accessibility](accessibility.md#while-you-develop).\n\n```ts\nimport { enableDiagnostics } from \"fia/dev\";\n\nenableDiagnostics();\n```\n\n## Inspecting the graph\n\n`startInspector()` records every effect and computed created after it starts. `snapshot()` returns plain data you can log, diff or send to an agent:\n\n- `nodes`: each effect and computed, with its owner, the ids of what it read (`deps`), how many times it ran (`runs`), which dependencies had changed when it last re-ran (`cause`), whether it still listens to anything (`subscribed`), and where it was created (`stack`).\n- `sources`: each signal or store key those nodes read, with its version and subscriber count.\n- `owners`: the owner tree: `root`/`mount` scopes, control-flow branches and list items, and effects, each with its children and the nodes created directly under it.\n- `runtime`: the scheduler state; between operations every count is 0.\n\nStart it before mounting, so it sees the whole app:\n\n```ts\nimport { mount, div } from \"fia\";\nimport { startInspector } from \"fia/devtools\";\n\nconst inspector = startInspector({ global: \"__fia\" });\nmount(() => div(\"App\"), \"#app\");\n\nconst snap = inspector.snapshot();\n// Why did this effect run? The ids in `cause` point into `nodes` or `sources`.\nconst reruns = snap.nodes.filter((n) => n.runs > 1).map((n) => ({ id: n.id, cause: n.cause, at: n.stack }));\n// What will never be disposed? Effects still subscribed with no owner.\nconst leaks = snap.nodes.filter((n) => n.kind === \"effect\" && n.subscribed && n.owner === null);\nconsole.log(JSON.stringify({ reruns, leaks }, null, 2));\n```\n\nWith `global`, the inspector is also on `globalThis`, so the browser console or a coding agent driving the page (for example through `page.evaluate`) can read it: `JSON.stringify(__fia.snapshot())`. The inspector holds every node it saw until `inspector.stop()`, so keep it to development. Pass `stacks: false` to skip stack capture on large apps.\n\nEach snapshot is an `InspectorSnapshot` of `InspectedNode`, `InspectedSource` and `InspectedOwner` records; `InspectorOptions` and `Inspector` type the options and the returned object.\n\n## Leaks in tests\n\nIn tests, [`expectNoLeaks`](testing.md#leaks) from `fia/testing` checks that everything a component created is disposed when it unmounts, and reports where each leaked node was created.\n";var ua=`# Server rendering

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

Elements are created through the global \`document\` while a render runs, so create one \`window\` when the server starts and pass it to every render. Where a global \`document\` already exists (a browser, or tests with a DOM), leave \`window\` out of the \`RenderToStringOptions\`.

## Async data

A \`resource\` still loading renders its loading state. \`renderToStringAsync\` waits until every resource request started during the render has settled, including requests that start as earlier data arrives, so the HTML has the data:

\`\`\`ts
import { Window } from "happy-dom";
import { $, Match, div, h1, p, resource } from "fia";
import { renderToStringAsync } from "fia/server";

const window = new Window();
type User = { name: string };

function Profile() {
  const user = resource(() => fetch("https://example.com/api/me").then((r) => r.json() as Promise<User>));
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
hydrate(() => div({ class: "app" }, () => h1("Hello from the server")), "#app");
\`\`\`

Attributes the server rendered and the client doesn't set are removed, so the page ends up as a client render would leave it. The client must render what the server did. Where it renders something else (another tag, different text, the other branch of a \`Show\`), the rest of that element or block is rendered fresh, and [\`fia/dev\`](../errors.md#w108) warns W108 with the node where they part. Values only the browser has, like \`localStorage\` or the window size, belong in \`onMount\`, which runs after hydration.

Text typed into a field before the script loaded is kept: the field keeps the user's value instead of the one the component passes, and \`hydrate\` fires an \`input\` event on it (\`change\` for a checkbox) so the handlers see it. To show the value before the script loads, the server writes an input's \`value\` and \`checked\` into the HTML.

> [!NOTE]
> A \`resource\` fetches its data again in the browser, so a block that rendered the data on the server starts in its loading state, with a W108 warning.
`;var ha='# Dev server and build\n\nA Fia app needs no HTML file. `html()`, `head()` and `body()` at the top level of `main.ts` say what goes in the page (see [Elements](elements.md#the-page-html-head-and-body)), and `fia/build` generates the rest: it serves the app while you work and builds it for production. Import CSS from `main.ts` (`import "./style.css"`) and the bundler adds it to the page.\n\n```ts title="src/main.ts"\nimport { body, h1, head, html, title } from "fia";\n\nhtml({ lang: "en" }, () => {\n  head(() => title("My app"));\n  body(() => h1("Hello, Fia!"));\n});\n```\n\nIn an app made with `bun create fia`, `bun run dev` serves it and `bun run build` builds it. Both run `scripts/fia.ts`, which hands `Bun` and happy-dom to `run`:\n\n```ts title="scripts/fia.ts"\nimport type { BuildRuntime } from "fia/build"; // @hide\ndeclare const Bun: BuildRuntime; // @hide\ndeclare const process: { argv: string[]; cwd(): string; exitCode?: number }; // @hide\nimport { GlobalRegistrator } from "@happy-dom/global-registrator";\nimport { run } from "fia/build";\n\nprocess.exitCode = await run({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd(), argv: process.argv.slice(2) });\n```\n\nTo add the same to an existing Bun project, copy that file, install `@happy-dom/global-registrator` as a dev dependency, and add the scripts:\n\n```json title="package.json"\n{\n  "scripts": {\n    "dev": "bun scripts/fia.ts dev",\n    "build": "bun scripts/fia.ts build"\n  }\n}\n```\n\nFia itself stays dependency-free: it takes `Bun` and the DOM as arguments, typed structurally (`BuildRuntime`, `PrerenderDom`), so nothing in the library depends on Bun\'s types or on happy-dom.\n\n## `fia dev`\n\n```bash\nbun run dev                  # src/main.ts, else main.ts\nbun run dev app/page.ts      # another entry\nbun run dev --port 8080      # default 3000\nbun run dev --no-hmr         # reload by hand; watches no files\n```\n\nIt writes the page for the entry to `.fia/index.html` (add `.fia` to `.gitignore`) and serves it with Bun\'s bundler, which follows `main.ts`\'s imports: TypeScript, CSS and assets. Every path serves the app, so a client-side router can take over. With hot reload on, `import.meta.hot` is defined, which is how the template loads [`fia/dev`](debugging.md) only while developing:\n\n```ts\ndeclare global { interface ImportMeta { readonly hot?: object } } // @hide\nexport {}; // @hide\nif (import.meta.hot) {\n  void import("fia/dev").then(({ enableDiagnostics }) => enableDiagnostics());\n}\n```\n\nA production build has no `import.meta.hot`, so Bun leaves that code, and the diagnostics chunk, out of `dist/`.\n\nHot reload needs a file watcher from the system. When none is left (Bun reports `EMFILE` or `ENOSPC`, common on Linux with an editor and other dev servers open), `fia dev` serves the app without hot reload, prints [W002](../errors.md#w002) with the limit to raise, and says `(hot reload off)` after the URL.\n\n## `fia build`\n\n```bash\nbun run build                  # into dist/\nbun run build --outdir public\nbun run build --no-prerender\n```\n\nThe build runs `main.ts` once in happy-dom, as [server rendering](server-rendering.md) does, and writes what `html()`, `head()` and `body()` rendered into `dist/index.html`: the language, the title and metadata that search engines and link previews read, and the content, there before any script loads. Then Bun bundles and minifies the script, CSS and assets next to it.\n\nWhile it prerenders, event handlers aren\'t registered and `onMount` callbacks don\'t run, and `resource` data is awaited (up to `timeout`, 10 seconds by default). Code that needs a real browser, like layout reads, belongs in `onMount`; if `main.ts` throws while prerendering, the build stops with [E106](../errors.md#e106).\n\nIn the browser, `main.ts` runs again and takes over: `head()` replaces the tags the build wrote (it marks them `data-fia-head`), and `body()` [hydrates](server-rendering.md#on-the-client) the prerendered content (the build marks the body `data-fia-hydrate`). It keeps the page\'s nodes and attaches handlers and bindings to them, and text typed into a field before the script loaded stays. Where `main.ts` renders something else in the browser, the rest of that element is rendered fresh, with a [W108](../errors.md#w108) warning. With `--no-prerender` the page starts empty, and `body()` renders it.\n\n## From code\n\n`run` is the command line. `dev` and `build` do the same from code:\n\n```ts\nimport type { BuildRuntime } from "fia/build"; // @hide\ndeclare const Bun: BuildRuntime; // @hide\nimport { GlobalRegistrator } from "@happy-dom/global-registrator";\nimport { build, dev } from "fia/build";\n\nconst server = await dev({ bun: Bun, cwd: "/path/to/app", port: 8080 });\nconsole.log(`Serving at ${server.url}`);\nserver.stop();\n\nconst result = await build({ bun: Bun, dom: GlobalRegistrator, cwd: "/path/to/app", outdir: "public" });\nfor (const file of result.files) console.log(file.path, file.size);\n```\n\n- `DevOptions`: `bun`, `cwd`, and optionally `entry`, `port`, `hmr`, and `warn` to print [W002](../errors.md#w002) somewhere other than `console.warn`. `dev` returns a `DevServer` with its `url`, `hmr` (whether hot reload is on) and `stop()`.\n- `BuildOptions`: `bun`, `cwd`, `dom`, and optionally `entry`, `outdir`, `prerender`, `url` (what `location` says while prerendering) and `timeout`. `build` returns a `BuildResult`: `success`, the `files` written, and the bundler\'s `logs`. A failed bundle doesn\'t throw; check `success`.\n- `RunOptions`: those of `build`, plus `argv`, and `log` and `error` to print somewhere other than the console.\n\nWith no entry file, all three stop with [E105](../errors.md#e105).\n';var pa=`# Examples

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
`;var ma=`# Contributing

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
- **Every public export is documented.** Functions and other values need JSDoc with an \`@example\` and a mention in a guide; types need JSDoc. Element factories need a one-line description; the Elements and SVG guides cover how to use them. Exports tagged \`@internal\` are left out of the reference but still need a description before the tag, because JSR counts them.
- **Every entry point starts with an \`@module\` doc**, and every type declared in an entry file has JSDoc. Together these keep the package's [JSR score](https://jsr.io/@fia/core/score) at 100%.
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

## Measuring the docs with agents

The repository's \`evals/\` suite gives coding agents app tasks (a todo list, a validated form, an async search) with only these docs to go on, and scores the result against hidden tests written with \`fia/testing\`. A task agents keep failing points at a page or an API to improve. \`bun run eval --agent '<command>'\` runs it; \`evals/README.md\` explains the tasks and the scoring.
`;var Ze=[{title:"Getting started",pages:[{slug:"introduction",source:Hn},{slug:"installation",source:Bn}]},{title:"Tutorial",pages:[{slug:"tutorial/1-first-app",source:Un},{slug:"tutorial/2-signals",source:_n},{slug:"tutorial/3-stores",source:qn},{slug:"tutorial/4-lists-and-conditions",source:zn},{slug:"tutorial/5-components",source:Jn},{slug:"tutorial/6-effects",source:Yn}]},{title:"Guides",pages:[{slug:"guide/elements",source:Zn},{slug:"guide/reactivity",source:Xn},{slug:"guide/stores",source:Qn},{slug:"guide/control-flow",source:ea},{slug:"guide/components",source:ta},{slug:"guide/accessibility",source:na},{slug:"guide/performance",source:aa},{slug:"guide/type-safety",source:oa},{slug:"guide/dev-and-build",source:ha},{slug:"guide/server-rendering",source:ua},{slug:"guide/testing",source:ca},{slug:"guide/debugging",source:da},{slug:"guide/svg",source:ra}]},{title:"Best practices",pages:[{slug:"best-practices",source:sa},{slug:"agents",source:ia},{slug:"examples",source:pa}]},{title:"Reference",pages:[{slug:"api",source:null},{slug:"errors",source:la},{slug:"contributing",source:ma}]}];var Gt=(e,t="")=>`#/${e}${t?`#${t}`:""}`;function fa(e,t){if(/^[a-z][a-z0-9+.-]*:/i.test(e))return{kind:"external",href:e};if(e.startsWith("#/")){let[s="",i=""]=e.slice(2).split("#");return{kind:"internal",slug:s.replace(/\/$/,""),anchor:i,route:e}}if(e.startsWith("#")){let s=e.slice(1);return{kind:"internal",slug:t,anchor:s,route:Gt(t,s)}}let[n="",a=""]=e.split("#");if(/(^|\/)docs\/api\.md$/.test(n))return{kind:"internal",slug:"api",anchor:a,route:Gt("api",a)};let o=t.split("/").slice(0,-1);for(let s of n.replace(/\.md$/,"").split("/"))if(s==="..")o.pop();else if(s&&s!==".")o.push(s);let r=o.join("/");return{kind:"internal",slug:r,anchor:a,route:Gt(r,a)}}function Pt(){return m({class:"tasks"},()=>{G("My tasks"),w("Nothing is reactive yet: these are plain elements."),D(()=>{for(let e of["Read the tutorial","Build something small"])W(e)})})}function Ft(){let e=d(S("")),t=d(()=>e.value.trim().length);return m({class:"tasks"},()=>{G("My tasks"),F({type:"text",ariaLabel:"New task",placeholder:"What needs doing?",maxLength:80,value:e,oninput:(n)=>e.value=n.currentTarget.value}),w(d(()=>t.value===0?"Type a task above.":`Next up: ${e.value.trim()}`)),w({class:"hint",textContent:d(()=>`${t.value} / 80 characters`)})})}function $t(){let e=d({draft:"",nextId:1,tasks:[]},"draft","nextId","tasks"),t=()=>{let n=e.draft.trim();if(!n)return;Y(()=>{e.tasks=[...e.tasks,{id:e.nextId,title:n,done:!1}],e.nextId++,e.draft=""})};return m({class:"tasks"},()=>{G("My tasks"),oe({onsubmit:(n)=>{n.preventDefault(),t()}},()=>{F({type:"text",ariaLabel:"New task",placeholder:"What needs doing?",value:d(()=>e.draft),oninput:(n)=>e.draft=n.currentTarget.value}),x({type:"submit",textContent:"Add",disabled:d(()=>!e.draft.trim())})}),w(d(()=>`${e.tasks.length} ${e.tasks.length===1?"task":"tasks"}`))})}function It(){let e=d({draft:"",nextId:3,tasks:[{id:1,title:"Read the tutorial",done:!0},{id:2,title:"Build something small",done:!1}]},"draft","nextId","tasks"),t=d(S("all")),n=d(()=>{let s=t.value;return e.tasks.filter((i)=>s==="all"||i.done===(s==="done"))}),a=()=>{let s=e.draft.trim();if(!s)return;Y(()=>{e.tasks=[...e.tasks,{id:e.nextId,title:s,done:!1}],e.nextId++,e.draft=""})},o=(s)=>{e.tasks=e.tasks.map((i)=>i.id===s?{...i,done:!i.done}:i)},r=(s)=>{e.tasks=e.tasks.filter((i)=>i.id!==s)};return m({class:"tasks"},()=>{G("My tasks"),oe({onsubmit:(s)=>(s.preventDefault(),a())},()=>{F({type:"text",ariaLabel:"New task",placeholder:"What needs doing?",value:d(()=>e.draft),oninput:(s)=>e.draft=s.currentTarget.value}),x({type:"submit",textContent:"Add"})}),m({class:"filters"},()=>{for(let s of["all","active","done"])x({textContent:s,class:d(()=>t.value===s?"active":""),onclick:()=>t.value=s})}),D(()=>{U(n,(s)=>{W({class:s.done?"done":""},()=>{F({type:"checkbox",ariaLabel:`Done: ${s.title}`,checked:s.done,onchange:()=>o(s.id)}),v(s.title),x({textContent:"×",ariaLabel:`Delete ${s.title}`,onclick:()=>r(s.id)})})})}),j(()=>n.value.length===0,()=>{w(de(t,{all:()=>"No tasks yet.",active:()=>"Nothing left to do.",done:()=>"Nothing finished yet."}))})})}function rr(e,t){return te({class:"card"},()=>{G(e),t()})}function sr(e){let t=d(S(""));return oe({onsubmit:(n)=>{n.preventDefault();let a=t.value.trim();if(a)e.onAdd(a);t.value=""}},()=>{F({type:"text",ariaLabel:"New task",placeholder:"What needs doing?",value:t,oninput:(n)=>t.value=n.currentTarget.value}),x({type:"submit",textContent:"Add"})})}function ir(e){return m({class:"filters"},()=>{for(let t of["all","active","done"])x({textContent:t,class:d(()=>e.filter.value===t?"active":""),onclick:()=>e.filter.value=t})})}function lr(e){let{task:t}=e;return W({class:t.done?"done":""},()=>{F({type:"checkbox",ariaLabel:`Done: ${t.title}`,checked:t.done,onchange:e.onToggle}),v(t.title),x({textContent:"×",ariaLabel:`Delete ${t.title}`,onclick:e.onRemove})})}function cr(e){return w(de(e.filter,{all:()=>"No tasks yet.",active:()=>"Nothing left to do.",done:()=>"Nothing finished yet."}))}function Lt(){let e=d({nextId:1,tasks:[]},"nextId","tasks"),t=d(S("all")),n=d(()=>{let s=t.value;return e.tasks.filter((i)=>s==="all"||i.done===(s==="done"))}),a=(s)=>Y(()=>{e.tasks=[...e.tasks,{id:e.nextId,title:s,done:!1}],e.nextId++}),o=(s)=>e.tasks=e.tasks.map((i)=>i.id===s?{...i,done:!i.done}:i),r=(s)=>e.tasks=e.tasks.filter((i)=>i.id!==s);return rr("My tasks",()=>{sr({onAdd:a}),ir({filter:t}),D(()=>{U(n,(s)=>{lr({task:s,onToggle:()=>o(s.id),onRemove:()=>r(s.id)})})}),j(()=>n.value.length===0,()=>{cr({filter:t})})})}var ga="fia-tutorial-tasks";function dr(){try{let e=JSON.parse(localStorage.getItem(ga)??"[]");return Array.isArray(e)?e:[]}catch{return[]}}function ur(e,t){return te({class:"card"},()=>{G(e),t()})}function hr(e){let t=d(S(""));return oe({onsubmit:(n)=>{n.preventDefault();let a=t.value.trim();if(a)e.onAdd(a);t.value=""}},()=>{F({type:"text",ariaLabel:"New task",placeholder:"What needs doing?",value:t,oninput:(n)=>t.value=n.currentTarget.value}),x({type:"submit",textContent:"Add"})})}function pr(e){return m({class:"filters"},()=>{for(let t of["all","active","done"])x({textContent:t,class:d(()=>e.filter.value===t?"active":""),onclick:()=>e.filter.value=t})})}function mr(e){let{task:t}=e;return W({class:t.done?"done":""},()=>{F({type:"checkbox",ariaLabel:`Done: ${t.title}`,checked:t.done,onchange:e.onToggle}),v(t.title),x({textContent:"×",ariaLabel:`Delete ${t.title}`,onclick:e.onRemove})})}function fr(e){return w(de(e.filter,{all:()=>"No tasks yet.",active:()=>"Nothing left to do.",done:()=>"Nothing finished yet."}))}function Rt(){let e=dr(),t=d({nextId:Math.max(0,...e.map((h)=>h.id))+1,tasks:e},"nextId","tasks"),n=d(S("all")),a=d(S(!1)),o=d(()=>{let h=n.value;return t.tasks.filter((b)=>h==="all"||b.done===(h==="done"))}),r=d(()=>t.tasks.filter((h)=>!h.done).length);Z(()=>{localStorage.setItem(ga,JSON.stringify(t.tasks)),a.value=!0;let h=setTimeout(()=>a.value=!1,1200);N(()=>clearTimeout(h))});let s=(h)=>Y(()=>{t.tasks=[...t.tasks,{id:t.nextId,title:h,done:!1}],t.nextId++}),i=(h)=>t.tasks=t.tasks.map((b)=>b.id===h?{...b,done:!b.done}:b),c=(h)=>t.tasks=t.tasks.filter((b)=>b.id!==h),l=()=>t.tasks=t.tasks.filter((h)=>!h.done);return ur("My tasks",()=>{hr({onAdd:s}),pr({filter:n}),D(()=>{U(o,(h)=>{mr({task:h,onToggle:()=>i(h.id),onRemove:()=>c(h.id)})})}),j(()=>o.value.length===0,()=>{fr({filter:n})}),m({class:"row hint"},()=>{v(d(()=>`${r.value} left`)),v({textContent:"Saved",style:{visibility:d(()=>a.value?"visible":"hidden")}}),x({textContent:"Clear done",onclick:l})})})}var ba={counter:Ce,"tutorial-1":Pt,"tutorial-2":Ft,"tutorial-3":$t,"tutorial-4":It,"tutorial-5":Lt,"tutorial-6":Rt};var ya=["Mounting","Dev server and build","Reactivity","Control flow","Execution context","Element utilities","Testing","Diagnostics","Types","HTML elements","SVG elements"];var va=(e,t="nocheck")=>{let n=e.includes("```")?"````":"```";return`${n}ts ${t}
${e}
${n}`};function wa(e,t){let n=[`### \`${e.name}\` {#${e.name}}`,""];if(e.deprecated)n.push(`> [!WARNING]
> **Deprecated.** ${e.deprecated}`,"");if(n.push(va(e.signature),""),e.doc)n.push(e.doc,"");if(e.params.length)n.push("**Parameters**","",...e.params.map((r)=>`- \`${r.name}\`${r.doc?`: ${r.doc.replace(/\n+/g," ")}`:""}`),"");if(e.returns)n.push(`**Returns** ${e.returns.replace(/\n+/g," ")}`,"");for(let r of e.examples)n.push(va(r),"");let[a,o]=e.source.split("#");return n.push(`Exported from ${e.from.map((r)=>`\`${r}\``).join(", ")} · [Source](${t}/blob/main/${a}#${o})`,""),n.join(`
`)}function Sa(e,t){let n=new Map;for(let o of e){let r=n.get(o.category)??[];r.push(o),n.set(o.category,r)}let a=["# API reference\n\nEverything the public entry points export, generated from the JSDoc in `src/core` on every docs build. To change an entry, edit the comment on its declaration.\n\n| Entry point | Contents |\n|---|---|\n| `fia` | Everything below |\n| `fia/signals` | Reactivity only, no DOM |\n| `fia/elements` | Reactivity, HTML elements and `mount` |\n| `fia/control` | Reactivity and `Show`, `Each`, `Match` |\n| `fia/svg` | SVG elements and their types |\n\nAll entry points tree-shake the same way, so pick the one that reads best. See [Installation](installation.md#entry-points)."];for(let o of[...ya,...[...n.keys()].filter((r)=>!ya.includes(r))]){let r=n.get(o);if(!r?.length)continue;let s=o.toLowerCase().replace(/\s+/g,"-");if(a.push(`## ${o} {#${s}}`),o==="HTML elements")a.push("One factory per HTML tag, all with the call shapes described in [Elements](guide/elements.md). Exported from `fia` and `fia/elements`.",r.map((i)=>`\`${i.name}\``).join(" "));else if(o==="SVG elements"){let i=r.filter((l)=>l.from.includes("fia/svg")),c=r.filter((l)=>!l.from.includes("fia/svg"));a.push("Exported from `fia/svg` under their tag names. See [SVG](guide/svg.md).",i.map((l)=>`\`${l.name}\``).join(" "),"The main `fia` entry re-exports common ones with an `svg` prefix, so they don't clash with HTML names:",c.map((l)=>`\`${l.name}\``).join(" "))}else if(o==="Types"){let i=r.filter((l)=>/^SVG\w+Attributes$/.test(l.name)),c=r.filter((l)=>!i.includes(l));if(a.push(...c.map((l)=>wa(l,t))),i.length)a.push("### SVG attribute types {#svg-attribute-types}","Props accepted by each SVG element factory, exported from `fia/svg`:",i.map((l)=>`\`${l.name}\``).join(" "))}else a.push(...r.map((i)=>wa(i,t)))}return a.join(`

`)+`
`}function Wt(e){let t=[];for(let n of e)if(n.type==="paragraph")t.push(re(n.text));else if(n.type==="code")t.push(n.code);else if(n.type==="list")t.push(...n.items.map(Wt));else if(n.type==="quote")t.push(Wt(n.blocks));else if(n.type==="table")t.push([n.head,...n.rows].map((a)=>a.map(re).join(" ")).join(" "));return t.join(" ").replace(/\s+/g," ").trim()}function xa(e,t,n){let a=[],o={href:`#/${e}`,pageTitle:t,heading:t,text:"",kind:"page"},r=[],s=()=>{o.text=Wt(r),a.push(o)};for(let i of n)if(i.type==="heading"&&(i.level===2||i.level===3))s(),o={href:`#/${e}#${i.id}`,pageTitle:t,heading:re(i.text),text:"",kind:"section"},r=[];else if(i.type!=="heading"||i.level>3)r.push(i);return s(),a}var gr=(e)=>e.toLowerCase().split(/[\s,;:()"'`]+/).filter(Boolean);function ka(e,t,n=12){let a=gr(t);if(!a.length)return[];let o=[];for(let r of e){let s=r.heading.toLowerCase(),i=s.split(/[^\w$]+/),c=r.pageTitle.toLowerCase(),l=r.text.toLowerCase(),h=0,b=!0;for(let f of a){let y=0;if(i.includes(f))y+=16;else if(i.some((g)=>g.startsWith(f)))y+=10;else if(s.includes(f))y+=6;if(c.includes(f))y+=3;let u=l.indexOf(f);if(u>=0){let g=0;for(let k=u;k>=0&&g<5;k=l.indexOf(f,k+f.length))g++;y+=1+g*.4}if(y===0){b=!1;break}h+=y}if(!b)continue;if(r.kind==="api"&&s===a.join(" "))h+=40;if(r.kind==="page")h+=2;o.push({doc:r,score:h,snippet:br(r.text,a)})}return o.sort((r,s)=>s.score-r.score).slice(0,n)}function br(e,t){let n=e.toLowerCase();for(let a of t){let o=n.indexOf(a);if(o<0)continue;let r=Math.max(0,o-50),s=Math.min(e.length,o+a.length+70);return[(r>0?"…":"")+e.slice(r,o),e.slice(o,o+a.length),e.slice(o+a.length,s)+(s<e.length?"…":"")]}return e?["","",e.slice(0,120)+(e.length>120?"…":"")]:null}function Ta(e,t){let n=[];for(let a of e)for(let o of a.pages){let r=o.source??t[o.slug];if(r===void 0)throw Error(`[docs] no source for page "${o.slug}"`);let s=Kn(r),i=s.find((l)=>l.type==="heading"&&l.level===1),c=[];for(let l of s)if(l.type==="heading"&&l.level>1)c.push({level:l.level,text:re(l.text),id:l.id});n.push({slug:o.slug,title:i&&i.type==="heading"?re(i.text):o.slug,section:a.title,file:o.source===null?null:`src/docs/content/${o.slug}.md`,source:r,blocks:s,headings:c,prev:null,next:null})}return n.forEach((a,o)=>{a.prev=n[o-1]??null,a.next=n[o+1]??null}),n}var se={version:"0.9.0",repo:"https://github.com/o-sofos/fia",sizes:[{name:"full",gzip:14701},{name:"signals-only",gzip:3066},{name:"elements-only",gzip:6391},{name:"hello-world",gzip:6370}],api:[{name:"$",kind:"function",signature:`function $<T>(compute: () => T): Signal<T>;
function $<const T extends string | number | boolean | null | undefined>(initial: Mutable<T>): WritableSignal<Widen<T>>;
function $<const T extends readonly unknown[]>(initial: Mutable<T>): ReactiveStore<T extends readonly (infer U)[] ? U[] : T, AllKeys<T extends readonly (infer U)[] ? U[] : T>>;
function $<const T extends Record<string, unknown>>(initial: Mutable<T>): ReactiveStore<T, AllKeys<T>>;
function $<const T extends object>(initial: T): ReactiveStore<T>;
function $<const T extends object, M extends AllKeys<T>>(initial: T, ...mutable: M[]): ReactiveStore<T, M>;
function $<const T extends string | number | boolean | null | undefined>(initial: T): Signal<Widen<T>>;
function $<const T extends readonly unknown[]>(initial: T): ReactiveStore<Readonly<T extends readonly (infer U)[] ? U[] : T>>;`,doc:'Create a signal, a computed value, or a reactive store. Everything is\nread-only unless you opt in.\n\n- `$(primitive)` → a read-only `Signal<T>`\n- `$(Mut(primitive))` → a `WritableSignal<T>`\n- `$(() => expr)` → a computed `Signal<T>`, cached and recomputed lazily\n- `$(object)` → a frozen `ReactiveStore`; each property is reactive\n- `$(object, "key", …)` → a store whose listed keys are writable\n- `$(Mut(object))` → a store whose top-level keys are all writable',params:[{name:"initial",doc:"The initial value, object, or computation function"}],returns:"A signal for primitives and functions, a store for objects",examples:[`const count = $(Mut(0));
count.value++;

const double = $(() => count.value * 2);

const state = $({ name: "Ada", age: 36 }, "age");
state.age++;         // ✅ listed as writable
state.name = "Grace"; // ❌ compile error; throws at runtime`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1708",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"$e",kind:"function",signature:"function $e(fn: EffectFn): () => void;",doc:`Create a reactive effect: runs \`fn\` now, and again (synchronously)
whenever a signal it read changes.

Effects created inside another effect (or inside a Show/Each/Match branch)
are owned by it and disposed automatically when it re-runs or is disposed.`,params:[{name:"fn",doc:"The effect function to run"}],returns:"A dispose function to stop the effect",examples:["const stop = $e(() => {\n  document.title = `Count: ${count.value}`;\n});\nstop(); // never runs again"],deprecated:null,source:"src/core/reactivity/reactivity.ts#L663",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"a",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"a",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"A11Y_RULES",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/a11y"],category:"HTML elements"},{name:"A11yRule",kind:"interface",signature:`interface A11yRule {
  /** The warning code, e.g. \`"W201"\`; see the errors page. */
  readonly code: string;
  /** A short stable id, e.g. \`"img-alt"\`. */
  readonly id: string;
  /** The WCAG 2.2 success criterion it checks, e.g. \`"1.1.1"\`. */
  readonly wcag: string;
  /** The criterion's level, or \`"best-practice"\` for checks beyond WCAG. */
  readonly level: WcagLevel | "best-practice";
  /** One line on what the rule requires. */
  readonly title: string;
}`,doc:"What an audit rule checks.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/a11y/audit.ts#L23",from:["fia/a11y"],category:"Types"},{name:"A11yViolation",kind:"interface",signature:`interface A11yViolation {
  /** The warning code, e.g. \`"W201"\`. */
  readonly code: string;
  /** The rule id, e.g. \`"img-alt"\`. */
  readonly rule: string;
  /** The WCAG success criterion, e.g. \`"1.1.1"\`. */
  readonly wcag: string;
  /** The criterion's level, or \`"best-practice"\`. */
  readonly level: WcagLevel | "best-practice";
  /** The element at fault. */
  readonly element: Element;
  /** The full message: code, element, what is wrong, how to fix it, and a docs link. */
  readonly message: string;
}`,doc:"One accessibility problem found by {@link audit}.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/a11y/audit.ts#L37",from:["fia/a11y"],category:"Types"},{name:"abbr",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"accessibleName",kind:"function",signature:"function accessibleName(el: Element): string;",doc:"The accessible name a screen reader announces for `el`: from\n`aria-labelledby`, `aria-label`, `alt`, an associated `<label>`, its text\ncontent (for buttons, links, headings and the like), `title`, or, for\ninputs, the placeholder as a last resort.",params:[{name:"el",doc:"The element to name"}],returns:'The name, with whitespace collapsed; `""` if it has none',examples:[`const close = button({ "aria-label": "Close dialog" }, () => span("×"));
accessibleName(close); // "Close dialog"`],deprecated:null,source:"src/core/a11y/audit.ts#L476",from:["fia/a11y"],category:"Element utilities"},{name:"address",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"AnchorElementFactory",kind:"interface",signature:`interface AnchorElementFactory {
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
Overloads: a(), a(href), a(href, text), a(href, text, props), plus existing patterns`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/AnchorElementFactory.ts#L21",from:["fia","fia/elements"],category:"Types"},{name:"animate",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"animateMotion",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"animateTransform",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"area",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"article",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"aside",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"assertRuntimeIdle",kind:"function",signature:"function assertRuntimeIdle(): void;",doc:`Throw if the runtime isn't idle: an unbalanced push/pop of the execution
context, an unclosed batch, queued effects, or a leaked tracking/owner
scope. Always leaves the context stack drained so one failure doesn't
cascade into the following tests.`,params:[],returns:"",examples:[`afterEach(() => {
  assertRuntimeIdle(); // fails the test that left a batch open or an effect queued
});`],deprecated:null,source:"src/testing/runtime.ts#L45",from:["fia/testing"],category:"Testing"},{name:"AssignableString",kind:"type",signature:`type AssignableString = string & {
  readonly __assignable?: unique symbol;
};`,doc:'Branded string type that prevents union simplification.\nThis allows `"1rem" | AssignableString` to remain as-is instead of\nbeing simplified to just `string` or `CSSLength`.',params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L198",from:["fia","fia/elements"],category:"Types"},{name:"audio",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"audit",kind:"function",signature:"function audit(root: Element | Document = document, options: AuditOptions = {}): A11yViolation[];",doc:"Check rendered DOM for accessibility problems against WCAG 2.2 (level AA\nby default) and return each one as a violation with a `[Fia W2xx]`\nmessage saying what is wrong and how to fix it.\n\nAudit `document` to include the page-level rules (`<html lang>`, `<title>`,\nzoom, a main landmark, focus styles in stylesheets); audit an element to\ncheck only that subtree. Hidden content (`hidden`, `display: none`,\n`aria-hidden`) is skipped where the rule allows.\n\nAutomated checks find a large share of real problems, but not all of them:\nwhether alt text is *accurate*, focus order is *logical* or an error\nmessage is *helpful* still needs a person. See the accessibility guide.",params:[{name:"root",doc:"The document or element to check. Default: `document`."},{name:"options",doc:"Level, best-practice rules, and rules to skip"}],returns:"The violations, in rule order then document order",examples:[`const problems = audit(document.body);
for (const v of problems) console.warn(v.message, v.element);`],deprecated:null,source:"src/core/a11y/audit.ts#L1206",from:["fia/a11y"],category:"Element utilities"},{name:"AuditOptions",kind:"interface",signature:'interface AuditOptions {\n  /**\n   * The WCAG level to hold the UI to. `"AA"` (the default) is the level laws\n   * and procurement rules ask for; `"AAA"` also raises the contrast minimum\n   * to 7:1; `"A"` skips the AA rules.\n   */\n  level?: WcagLevel;\n  /** Include best-practice rules (heading order, a main landmark). Default `true`. */\n  bestPractices?: boolean;\n  /** Rule ids or codes to skip, e.g. `["color-contrast"]` or `["W224"]`. */\n  disable?: readonly string[];\n}',doc:"Options for {@link audit}.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/a11y/audit.ts#L53",from:["fia/a11y"],category:"Types"},{name:"b",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"base",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"batch",kind:"function",signature:"function batch(fn: () => void): void;",doc:"Batch multiple signal updates into a single effect run: effects that\ndepend on the written signals run once, after `fn` returns.",params:[{name:"fn",doc:"The function containing state updates to batch"}],returns:"",examples:[`batch(() => {
  count.value = 1;
  name.value = "John";
});
// Effects run only once here`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L636",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"bdi",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"bdo",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"Bindable",kind:"type",signature:"type Bindable<T> = T | Signal<T | null | undefined>;",doc:"An attribute/property value: a static value, or a signal that may also be\n`null`/`undefined` — which removes the attribute (or resets the property).",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1763",from:["fia","fia/elements"],category:"Types"},{name:"blockquote",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"body",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"br",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"build",kind:"function",signature:"async function build(options: BuildOptions): Promise<BuildResult>;",doc:"Build the app for production into `dist/`: prerender the page by running\nthe entry once in `dom` (so the HTML has its title, metadata and content\nbefore any script runs), then bundle and minify it with Bun.",params:[{name:"options",doc:"`Bun`, the project folder, the DOM to prerender in, and optionally the entry and output folder"}],returns:"Whether it succeeded, and the files written",examples:[`import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { build } from "@fia/core/build";

const result = await build({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd() });
if (!result.success) process.exit(1);`],deprecated:null,source:"src/core/build/build.ts#L331",from:["fia/build"],category:"Dev server and build"},{name:"BuildOptions",kind:"interface",signature:"interface BuildOptions {\n  /** The `Bun` global. */\n  readonly bun: BuildRuntime;\n  /** The project folder (`process.cwd()`); the entry, `.fia/` and `dist/` are in it. */\n  readonly cwd: string;\n  /** The DOM to prerender in: `GlobalRegistrator` from `@happy-dom/global-registrator`. Omit it, or set `prerender: false`, to build without prerendering. */\n  readonly dom?: PrerenderDom;\n  /** The app's entry, relative to `cwd`. Default: `src/main.ts` if it exists, else `main.ts`. */\n  readonly entry?: string;\n  /** Output folder, relative to `cwd`. Default `dist`. */\n  readonly outdir?: string;\n  /** Run `main.ts` once at build time and put its head and body in the HTML. Default true when `dom` is given. */\n  readonly prerender?: boolean;\n  /** The page's URL while prerendering (what `location` says). Default `http://localhost/`. */\n  readonly url?: string;\n  /** Give up waiting for `resource` data while prerendering after this many milliseconds. Default 10000. */\n  readonly timeout?: number;\n}",doc:"Options for {@link build}.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/build/build.ts#L82",from:["fia/build"],category:"Types"},{name:"BuildResult",kind:"interface",signature:`interface BuildResult {
  /** Whether bundling succeeded. When it didn't, \`logs\` says why. */
  readonly success: boolean;
  /** The files written, with their sizes in bytes. */
  readonly files: readonly { readonly path: string; readonly size: number }[];
  /** The bundler's messages. */
  readonly logs: readonly unknown[];
}`,doc:"What {@link build} produced.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/build/build.ts#L102",from:["fia/build"],category:"Types"},{name:"BuildRuntime",kind:"interface",signature:`interface BuildRuntime {
  /** \`Bun.serve\`: serves the generated page (an HTML import) with hot reload. */
  serve(options: {
    port?: number;
    routes: Record<string, HtmlBundle>;
    development: boolean | { hmr: boolean; console: boolean };
  }): { readonly url: URL; stop(): unknown };
  /** \`Bun.build\`: bundles the generated page, its script, CSS and assets. */
  build(options: { entrypoints: string[]; outdir: string; minify: boolean; throw: boolean }): Promise<{
    readonly success: boolean;
    readonly logs: readonly unknown[];
    readonly outputs: readonly { readonly path: string; readonly size: number }[];
  }>;
  /** \`Bun.write\`: writes the generated page (creating its folder). */
  write(path: string, data: string): Promise<number>;
  /** \`Bun.file\`: finds the entry. */
  file(path: string): { exists(): Promise<boolean> };
}`,doc:"The part of the `Bun` global the dev server and build use. Typed\nstructurally so Fia needs no Bun types: pass `Bun` itself.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/build/build.ts#L26",from:["fia/build"],category:"Types"},{name:"button",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"canvas",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"caption",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"Catch",kind:"function",signature:"function Catch(render: () => void, fallback: (error: unknown, reset: () => void) => void): void;",doc:"Error boundary: renders `render`, and if it throws, or an effect, binding\nor control-flow block inside it throws later, replaces it with\n`fallback(error, reset)`. `reset()` renders the content again.\n\nErrors in event handlers, timers and promises happen outside the render\ntree and aren't caught (handle them where they occur; `resource` turns\nrequest failures into its `error` state). An error in the fallback goes to\nthe next `Catch` up; with none, it's thrown as usual.",params:[],returns:"",examples:[`Catch(
  () => Chart(data),
  (error, reset) => div(() => {
    p(\`The chart failed: \${String(error)}\`);
    button("Try again", reset);
  }),
);`],deprecated:null,source:"src/core/control/control.ts#L264",from:["fia","fia/control"],category:"Control flow"},{name:"check",kind:"function",signature:"async function check(options: CheckOptions): Promise<CheckProblem[]>;",doc:"Check a TypeScript project for the Fia mistakes that type-check but\nmisbehave at run time, and return each one with its code, place and fix.\n\nReported (each is also a `fia/dev` runtime warning; see the errors page):\n\n- **W101**: `$e()` at the top level of a module, outside any owner.\n- **W102**: a computed `$(() => ...)` that writes a signal.\n- **W103**: an element or `Show`/`Each`/`Match`/`Portal` at the top level of a module, with no parent\n  (`head()` and `body()` are meant for the top level, so they aren't reported).\n- **W104**: a writable signal read in the arguments of an element or\n  control-flow call (`p(count.value)`), which shows its first value forever.\n- **W106**: an effect that writes a signal it also reads.\n\nAnd the performance mistakes, which only this check reports:\n\n- **P301**: `delete` of a property the object's type declares, which makes\n  V8 store the object as a slow dictionary.\n- **P302**: a signal or store property read on every iteration of a loop\n  (or array callback) in an effect or computed, though nothing in the loop\n  writes it: read it once before the loop.\n\nIt reports only what it can prove from the source, so it never flags\ncorrect code; `enableDiagnostics()` in `fia/dev` still catches the cases\nthat only show at run time.",params:[{name:"options",doc:"The TypeScript API, its `SyntaxKind` enum, and the tsconfig to check"}],returns:"The problems found, in file and position order",examples:[`\`\`\`ts nocheck
import { API } from "typescript/unstable/async";
import { SyntaxKind } from "typescript/unstable/ast";
import { check, formatProblem } from "@fia/core/check";

const api = new API({ cwd: process.cwd() });
const problems = await check({ api, SyntaxKind, project: "tsconfig.json" });
await api.close();
for (const problem of problems) console.error(formatProblem(problem));
\`\`\``],deprecated:null,source:"src/core/check/check.ts#L263",from:["fia/check"],category:"Element utilities"},{name:"checkFile",kind:"function",signature:"async function checkFile(options: CheckFileOptions): Promise<CheckProblem[]>;",doc:`Check one file of a project that is already open, for the same mistakes as
{@link check}. This is what an editor runs as you type: it reads the
snapshot you pass, so it sees unsaved changes when that snapshot is the
language server's, and opens nothing itself.

Declaration files, files under \`node_modules\` and Fia's own modules give no
problems, as in {@link check}.`,params:[{name:"options",doc:"The project, its `SyntaxKind` enum, and the file to check"}],returns:"The file's problems, in position order",examples:[`\`\`\`ts nocheck
import { API } from "typescript/async";
import { SyntaxKind } from "typescript/ast";
import { checkFile } from "@fia/core/check";

const api = await API.fromLSPConnection({ pipe }); // the editor's language server
const snapshot = await api.getCurrentLanguageServerSnapshot();
const project = await snapshot.getDefaultProjectForFile(fileName);
if (project) for (const problem of await checkFile({ project, SyntaxKind, file: fileName })) show(problem);
await snapshot.dispose();
\`\`\``],deprecated:null,source:"src/core/check/check.ts#L329",from:["fia/check"],category:"Element utilities"},{name:"CheckFileOptions",kind:"interface",signature:`interface CheckFileOptions {
  /**
   * The project the file belongs to, from a snapshot you hold: in an editor,
   * \`snapshot.getDefaultProjectForFile(file)\` on the language server's
   * current snapshot, which includes unsaved changes.
   */
  readonly project: TsProject;
  /** \`SyntaxKind\` from \`typescript/unstable/ast\` (7.0) or \`typescript/ast\` (7.1). */
  readonly SyntaxKind: TsSyntaxKind;
  /** The file's absolute path. */
  readonly file: string;
}`,doc:"What {@link checkFile} needs: a project that is already open, its `SyntaxKind` enum, and the file to check.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L291",from:["fia/check"],category:"Types"},{name:"CheckOptions",kind:"interface",signature:"interface CheckOptions {\n  /** `new API({ cwd })` from `typescript/unstable/async` (7.0) or `typescript/async` (7.1). check() doesn't close it. */\n  readonly api: TsApi;\n  /** `SyntaxKind` from `typescript/unstable/ast` (7.0) or `typescript/ast` (7.1). */\n  readonly SyntaxKind: TsSyntaxKind;\n  /** The tsconfig to check, relative to the API's `cwd`. */\n  readonly project: string;\n  /**\n   * Which of the project's files to check. Default: every file but\n   * declaration files, `node_modules` and Fia's own source.\n   */\n  readonly include?: (fileName: string) => boolean;\n}",doc:"What {@link check} needs: the TypeScript API, its `SyntaxKind` enum, and the project to read.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L149",from:["fia/check"],category:"Types"},{name:"CheckProblem",kind:"interface",signature:`interface CheckProblem {
  /**
   * The mistake's code; see the errors page. A \`W1xx\` code is also what
   * \`fia/dev\` warns with at run time; a \`P3xx\` code is a performance mistake,
   * reported only here.
   */
  readonly code: "W101" | "W102" | "W103" | "W104" | "W106" | "P301" | "P302";
  /** The file's absolute path. */
  readonly file: string;
  /** 1-based line. */
  readonly line: number;
  /** 1-based column. */
  readonly column: number;
  /** 1-based line where the code the problem is about ends. */
  readonly endLine: number;
  /** 1-based column just past the end of the code the problem is about, so an editor can underline it. */
  readonly endColumn: number;
  /** What is wrong and how to fix it, starting with \`[Fia W1xx]\` and ending with a link to the errors page. */
  readonly message: string;
}`,doc:"One mistake found by {@link check}.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L164",from:["fia/check"],category:"Types"},{name:"checkProperty",kind:"function",signature:"function checkProperty<C>(name: string, spec: PropertySpec<C>): void;",doc:`Check a property over many generated cases. On failure the case is shrunk
and an error is thrown carrying the replay seed and the minimal case.`,params:[],returns:"",examples:[`checkProperty("property: sum is order-independent", {
  generate: (r) => Array.from({ length: r.int(20) }, () => r.int(19) - 9),
  check: (xs) => {
    const total = xs.reduce((a, b) => a + b, 0);
    expect([...xs].reverse().reduce((a, b) => a + b, 0)).toBe(total);
  },
  shrink: shrinkArray,
});`],deprecated:null,source:"src/testing/fuzz.ts#L217",from:["fia/testing"],category:"Testing"},{name:"Child",kind:"type",signature:`type Child =
  | string
  | number
  | boolean
  | Signal<Renderable>
  | (() => void)
  | HTMLElement
  | Child[]
  | null
  | undefined;`,doc:`Valid child types for element content.
Can be text, numbers, booleans, reactive signals, elements, or render callbacks.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L178",from:["fia","fia/elements"],category:"Types"},{name:"ChildrenCallback",kind:"type",signature:"type ChildrenCallback<E> = (el: E, onMount: OnMountCallback) => void;",doc:`Callback for creating child elements within a parent.
Receives the parent element reference and an onMount helper.`,params:[],returns:"",examples:[`div((el, onMount) => {
  p({ textContent: "Child element" });
  onMount(() => console.log("Mounted!"));
});`],deprecated:null,source:"src/core/elements/elements.ts#L172",from:["fia","fia/elements"],category:"Types"},{name:"circle",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"cite",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"clipPath",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"code",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"col",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"colgroup",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"Context",kind:"interface",signature:`// exported as Context
interface ExecutionContext {
  appendChild(node: Node): Node;
}`,doc:`Interface for any object that can act as a parent context.
Usually an HTMLElement, but can be a proxy for reactive blocks.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/context/context.ts#L16",from:["fia","fia/elements","fia/control"],category:"Types"},{name:"ContextKey",kind:"interface",signature:`interface ContextKey<T> {
  readonly id: symbol;
  /** Shown in errors */
  readonly name: string;
  /** Whether \`useContext\` falls back to \`defaultValue\` when nothing provides the context */
  readonly hasDefault: boolean;
  readonly defaultValue: T | undefined;
}`,doc:"A value passed down the component tree without threading it through every\ncall: `provide` it around a subtree, read it anywhere inside with\n`useContext`. Create one with `createContext`.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L294",from:["fia","fia/signals"],category:"Types"},{name:"ContextualValidateProps",kind:"type",signature:`type ContextualValidateProps<P, Target, K = never> = {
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
misspelled CSS properties (\`colr\`, \`widht\`) would slip through silently.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L80",from:["fia","fia/elements"],category:"Types"},{name:"contrastRatio",kind:"function",signature:"function contrastRatio(foreground: string, background: string): number | undefined;",doc:`The WCAG contrast ratio between two CSS colours, from 1 (none) to 21
(black on white). WCAG AA asks for 4.5 for body text and 3 for large text
(24px, or 18.66px bold); AAA asks for 7 and 4.5. A translucent
foreground is blended over the background first.`,params:[{name:"foreground",doc:"Text colour: hex, rgb(), hsl() or a common named colour"},{name:"background",doc:"Background colour, in the same forms"}],returns:"The ratio, or `undefined` if either colour can't be parsed",examples:[`contrastRatio("#767676", "#ffffff"); // 4.54: passes AA
contrastRatio("#999", "white");      // 2.85: fails`],deprecated:null,source:"src/core/a11y/audit.ts#L568",from:["fia/a11y"],category:"Element utilities"},{name:"createContext",kind:"function",signature:`function createContext<T>(name: string): ContextKey<T>;
function createContext<T>(name: string, defaultValue: T): ContextKey<T>;`,doc:"Create a context: a typed value that components read with `useContext`\nfrom whatever `provide` call encloses them.\n\nWithout a default, reading a context nothing provides throws (E005), so a\nmissing provider is never a silent `undefined`. With a default, that value\nis returned instead.",params:[],returns:"",examples:[`type Theme = "light" | "dark";
const ThemeContext = createContext<Theme>("Theme", "light");
const UserContext = createContext<User>("User"); // must be provided

provide(UserContext, currentUser, () => {
  const user = useContext(UserContext);   // User
  const theme = useContext(ThemeContext); // "light": the default
});`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L323",from:["fia","fia/signals"],category:"Reactivity"},{name:"data",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"datalist",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"dd",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"debugContext",kind:"function",signature:"function debugContext(): void;",doc:`Debug the current execution context stack
Logs the current stack state to the console`,params:[],returns:"",examples:[`div(() => {
  debugContext(); // logs the stack: the div, then whatever encloses it
});`],deprecated:null,source:"src/core/context/context.ts#L151",from:["fia","fia/elements","fia/control"],category:"Execution context"},{name:"defs",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"del",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"desc",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"details",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"dev",kind:"function",signature:"async function dev(options: DevOptions): Promise<DevServer>;",doc:"Serve the app with hot reload: generates the page for the entry in\n`.fia/index.html` and serves it with Bun's bundler, which follows the\nentry's imports (TypeScript, CSS, assets).",params:[{name:"options",doc:"`Bun`, the project folder, and optionally the entry, port and hot reload"}],returns:"The running server, and whether hot reload is on",examples:['import { dev } from "@fia/core/build";\n\nconst server = await dev({ bun: Bun, cwd: process.cwd() });\nconsole.log(`Serving at ${server.url}`);'],deprecated:null,source:"src/core/build/build.ts#L272",from:["fia/build"],category:"Dev server and build"},{name:"DevOptions",kind:"interface",signature:"interface DevOptions {\n  /** The `Bun` global. */\n  readonly bun: BuildRuntime;\n  /** The project folder (`process.cwd()`); the entry and `.fia/` are in it. */\n  readonly cwd: string;\n  /** The app's entry, relative to `cwd`. Default: `src/main.ts` if it exists, else `main.ts`. */\n  readonly entry?: string;\n  /** Port to listen on. Default 3000. */\n  readonly port?: number;\n  /**\n   * Hot reload. Default true. When the system has no file watcher left to\n   * give it, `dev` serves without it and warns with W002.\n   */\n  readonly hmr?: boolean;\n  /** Where to print warnings. Default `console.warn`. */\n  readonly warn?: (message: string) => void;\n}",doc:"Options for {@link dev}.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/build/build.ts#L63",from:["fia/build"],category:"Types"},{name:"DevServer",kind:"interface",signature:`interface DevServer {
  /** Where it serves the app. */
  readonly url: URL;
  /** Whether hot reload is on: false when turned off, or when the system had no file watcher for it (W002). */
  readonly hmr: boolean;
  /** Stop serving. */
  stop(): void;
}`,doc:"A running dev server.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/build/build.ts#L112",from:["fia/build"],category:"Types"},{name:"dfn",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"Diagnostic",kind:"interface",signature:`interface Diagnostic {
  /** The warning code, e.g. \`"W101"\`; see the errors page. */
  code: string;
  /** The full message: code, what went wrong, how to fix it, and a docs link. */
  message: string;
  /**
   * The value the warning is about: the signal read or written, the effect
   * function, the element at fault (accessibility warnings, W2xx), or \`undefined\`.
   */
  subject: unknown;
  /** Where it happened, captured when the warning fired. */
  stack: string;
}`,doc:"A diagnostic Fia reported.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/dev/dev.ts#L13",from:["fia/dev"],category:"Diagnostics"},{name:"DiagnosticsOptions",kind:"interface",signature:`interface DiagnosticsOptions {
  /**
   * Warn when a writable signal is read once inside a render scope where a binding was
   * probably meant (W104). Default \`true\`.
   */
  untrackedReads?: boolean;
  /**
   * Audit the page for accessibility problems (W201–W233) after each render
   * and DOM change, against WCAG 2.2 AA. Default \`true\`. Pass audit options
   * to change the level or skip rules: \`{ a11y: { level: "AAA" } }\`, or
   * \`false\` to turn it off.
   */
  a11y?: boolean | AuditOptions;
  /**
   * Receives each diagnostic instead of the default \`console.warn\`. A given
   * code at a given call site is reported once.
   */
  onWarning?: (diagnostic: Diagnostic) => void;
}`,doc:"Options for {@link enableDiagnostics}.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/dev/dev.ts#L28",from:["fia/dev"],category:"Diagnostics"},{name:"dialog",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"DistributiveOmit",kind:"type",signature:`type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;`,doc:`Helper to make Omit distributive over unions.
This ensures that keys unique to specific union members (like 'capture' on file input)
are preserved, and discriminated unions stay discriminated.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L49",from:["fia","fia/elements"],category:"Types"},{name:"div",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"dl",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"DocumentElementFactory",kind:"interface",signature:"interface DocumentElementFactory<K extends DocumentTag> extends ElementFactory<K> {}",doc:"The type of `html`, `head` and `body`. Called at the top level of a\nprogram (no parent, or `head`/`body` inside a top-level `html()`), they\nrender into `document.documentElement` / `document.head` /\n`document.body` instead of creating a new element, and return it. Inside\nany other parent they create a new element like any other element\nfunction (a whole document in a server render, for example).\n\nIts own name lets `fia/check` tell them apart from other element\nfunctions: they're meant to be called at the top level, so W103 doesn't\napply to them.",params:[],returns:"",examples:[`html({ lang: "en" }, () => {
  head(() => title("My app"));
  body(() => h1("Hello"));
});`],deprecated:null,source:"src/core/elements/DocumentElementFactory.ts#L37",from:["fia","fia/elements"],category:"Types"},{name:"DOMPropertyKey",kind:"type",signature:`type DOMPropertyKey =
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
These properties have special behavior and must be set directly on the element.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L283",from:["fia","fia/elements"],category:"Types"},{name:"dt",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"Each",kind:"function",signature:"function Each<T>(items: readonly T[] | (() => readonly T[]), render: (item: T, index: number) => void, keyFn?: (item: T, index: number) => string | number): void;",doc:`High-performance keyed list rendering with efficient reconciliation.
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

The key function isn't tracked: the list re-renders when the array
changes, not when a field the key reads changes, so key by something stable.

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
}, (todo) => todo.id);`],deprecated:null,source:"src/core/control/control.ts#L456",from:["fia","fia/control"],category:"Control flow"},{name:"ElementFactory",kind:"interface",signature:`interface ElementFactory<K extends keyof HTMLElementTagNameMap> {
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
});`],deprecated:null,source:"src/core/elements/ElementFactory.ts#L74",from:["fia","fia/elements"],category:"Types"},{name:"ElementProps",kind:"type",signature:`type ElementProps<K extends keyof HTMLElementTagNameMap> =
    & (K extends keyof ElementPropsMap ? ElementPropsMap[K] : GlobalAttributes)
    & EventHandlers<HTMLElementTagNameMap[K]>
    & DataAttributes
    & AriaAttributes;`,doc:"Union of all attributes and event handlers for a given element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/attributes/html-attributes.ts#L530",from:["fia","fia/elements"],category:"Types"},{name:"ellipse",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"em",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"embed",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"enableDiagnostics",kind:"function",signature:"function enableDiagnostics(options: DiagnosticsOptions = {}): () => void;",doc:"Turn on dev-mode warnings (`[Fia W1xx]`) for common mistakes:\n\n- **W101**: an effect created outside any owner, which leaks.\n- **W102**: a write inside a computed.\n- **W103**: an element created with no parent context (it lands in `document.body`).\n- **W104**: a writable signal read once while rendering where a reactive binding was meant.\n- **W105**: a deprecated call shape (children after text on `button` and the other interactive elements).\n- **W106**: an effect that writes a signal it read in the same run (it re-runs itself).\n- **W107**: `Show`, `Each` or `Match` over something that reads no signals (static structure).\n- **W108**: `hydrate` (or a prerendered `body()`) found server HTML the client renders differently;\n  the diagnostic's `subject` is the node where they part.\n- **W201–W233**: accessibility problems in the rendered page, checked against\n  WCAG 2.2 AA after every DOM change (see `audit` in `fia/a11y`). Each is\n  reported once per element, with the element as the diagnostic's `subject`.\n\nEach code is reported once per call site. Returns a function that turns\nthe warnings off again.\n\nLoad it only in development, so production bundles leave it out:",params:[{name:"options",doc:"Which checks to run and where warnings go"}],returns:"A function that disables diagnostics",examples:[`if (import.meta.env?.DEV) {
  const { enableDiagnostics } = await import("@fia/core/dev");
  enableDiagnostics();
}`],deprecated:null,source:"src/core/dev/dev.ts#L99",from:["fia/dev"],category:"Diagnostics"},{name:"expectAccessible",kind:"function",signature:"function expectAccessible(target: { readonly container: Element } | Element | Document, options?: AuditOptions): void;",doc:"Fail the test if the rendered UI has any accessibility problem that\n`audit` from `@fia/core/a11y` can find (WCAG 2.2 AA by default). The error\nlists every violation: its code, the element, what is wrong and how to fix it.\n\nPass a `render()` result, an element, or `document` (which adds the\npage-level rules: `<html lang>`, `<title>`, zoom, a main landmark).",params:[{name:"target",doc:"What to check: a `render()` result, an element or a document"},{name:"options",doc:"Level, best-practice rules, and rules to skip"}],returns:"",examples:[`const view = render(() => App());
expectAccessible(view);                       // WCAG 2.2 AA
expectAccessible(view, { level: "AAA" });     // stricter contrast
view.dispose();`],deprecated:null,source:"src/testing/a11y.ts#L27",from:["fia/testing"],category:"Testing"},{name:"expectNoLeaks",kind:"function",signature:`function expectNoLeaks(fn: () => Promise<void>): Promise<void>;
function expectNoLeaks(fn: () => void): void;`,doc:"Run `fn` with leak tracking, then assert nothing leaked. `fn` must tear\ndown what it created (e.g. call `view.dispose()`). An async `fn` is\nawaited before the check: `await expectNoLeaks(async () => { ... })`.",params:[],returns:"",examples:[`expectNoLeaks(() => {
  const view = render(() => Counter());
  fire.click(view.get("button"));
  view.dispose();
});`],deprecated:null,source:"src/testing/leaks.ts#L126",from:["fia/testing"],category:"Testing"},{name:"feBlend",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feColorMatrix",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feComponentTransfer",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feComposite",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feConvolveMatrix",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feDiffuseLighting",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feDisplacementMap",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feDistantLight",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feDropShadow",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feFlood",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feFuncA",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feFuncB",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feFuncG",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feFuncR",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feGaussianBlur",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feImage",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feMerge",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feMergeNode",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feMorphology",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feOffset",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"fePointLight",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feSpecularLighting",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feSpotLight",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feTile",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"feTurbulence",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"fieldset",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"figcaption",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"figure",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"fire",kind:"function",signature:"function fire(target: Target, type: string, init: EventInit = {}): Event;",doc:"Dispatch an arbitrary bubbling event.",params:[],returns:"",examples:[`fire(view.get("dialog"), "close");  // any event type
fire.click(view.get("button"));      // or a typed helper`],deprecated:null,source:"src/testing/fire.ts#L28",from:["fia/testing"],category:"Testing"},{name:"footer",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"foreignObject",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"form",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"formatProblem",kind:"function",signature:"function formatProblem(problem: CheckProblem, cwd?: string): string;",doc:"Format a problem the way compilers do, `file:line:column - error W104: message`,\nso editors and terminals link to the place.",params:[{name:"problem",doc:"A problem from {@link check}"},{name:"cwd",doc:"Print the path relative to this directory (default: absolute)"}],returns:"One line of text",examples:["```ts nocheck\nfor (const problem of await check(options)) console.error(formatProblem(problem, process.cwd()));\n```"],deprecated:null,source:"src/core/check/check.ts#L353",from:["fia/check"],category:"Element utilities"},{name:"fragment",kind:"function",signature:"function fragment(children: () => void): DocumentFragment;",doc:`Execute a callback with a DocumentFragment as the context.
All elements created inside the callback are batched into the fragment,
then appended to the current parent context in a single DOM operation.

This avoids layout thrashing when creating many sibling elements.`,params:[],returns:"",examples:[`ul(() => {
  fragment(() => {
    // These 100 items are batched into one DOM insertion
    items.forEach(item => li(item.name));
  });
});`],deprecated:null,source:"src/core/context/context.ts#L181",from:["fia","fia/elements","fia/control"],category:"Execution context"},{name:"g",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"h1",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"h2",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"h3",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"h4",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"h5",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"h6",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"head",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"header",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"hgroup",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"hr",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"html",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"HtmlBundle",kind:"interface",signature:`interface HtmlBundle {
  /** The HTML file's path. */
  readonly index: string;
}`,doc:"What importing an HTML file gives in Bun (`HTMLBundle`): a page `serve` can route to.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/build/build.ts#L46",from:["fia/build"],category:"Types"},{name:"hydrate",kind:"function",signature:"function hydrate(component: () => HTMLElement, target: HTMLElement | string = document.body): () => void;",doc:`Mount a Fia application over the HTML the server rendered for it
(\`renderToString\`), keeping the server's nodes: each element adopts the
node already in the page, gets its event handlers and bindings, and text
that's already right isn't written again. Text the user typed into a
field before the script ran is kept, and reported with an \`input\` event
(\`change\` for a checkbox), so handlers see it.

Render the same component with the same data as the server. Where the
client renders something else (a different tag, text or branch), the rest
of that element or block is rendered fresh, and \`fia/dev\` warns W108.
Returns a function that unmounts, as {@link mount} does.`,params:[{name:"component",doc:"The component the server rendered"},{name:"target",doc:"CSS selector string or HTMLElement holding the server's HTML"}],returns:"A function that unmounts the app",examples:[`import { hydrate, div, h1, button, $, Mut } from "@fia/core";

// The server sent renderToString(App) inside <main id="app">
const App = () => div(() => {
  const count = $(Mut(0));
  h1("Hello, Fia!");
  button($(() => \`Clicked \${count.value} times\`), () => count.value++);
});

hydrate(App, "#app");`],deprecated:null,source:"src/core/mount.ts#L111",from:["fia","fia/elements"],category:"Mounting"},{name:"i",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"iframe",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"image",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"img",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"ImgElementFactory",kind:"interface",signature:`interface ImgElementFactory {
  /** Create img with src and alt shorthand */
  (src: string, alt: string): HTMLImageElement;

  /** Create img with props only; \`alt\` is required (generic, for SmartElement inference) */
  <const P extends ImgProps>(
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
}`,doc:'Factory for img elements with src/alt shorthand. Every form requires `alt`\n(WCAG 1.1.1): describe what the image shows or does, or pass `alt: ""` for\na purely decorative image so screen readers skip it.\nOverloads: img(src, alt), img(src, alt, props), img(props with alt)',params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/ImgElementFactory.ts#L17",from:["fia","fia/elements"],category:"Types"},{name:"input",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"ins",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"InspectedNode",kind:"interface",signature:`interface InspectedNode {
  /** Id within this inspector, the same in every snapshot. Sources and owners share the id space; an effect's owner entry has its node's id. */
  id: number;
  kind: "effect" | "computed";
  /** Id of the owner it was created under (see \`owners\`), or \`null\` if none: an effect with no owner is never disposed. */
  owner: number | null;
  /** \`false\` once it no longer listens to anything: disposed, or a computed nobody reads. */
  subscribed: boolean;
  /** Ids of what it read on its last run: sources and computeds. */
  deps: number[];
  /** How many times it has run, the first run included. */
  runs: number;
  /** Ids of the dependencies that had changed when it last re-ran: why it ran. Empty for the first run. */
  cause: number[];
  /** Where it was created (empty with \`stacks: false\`). */
  stack: string;
}`,doc:"An effect or computed the inspector saw created.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/devtools/devtools.ts#L20",from:["fia/devtools"],category:"Diagnostics"},{name:"InspectedOwner",kind:"interface",signature:`interface InspectedOwner {
  id: number;
  /** \`"effect"\` when the owner is an effect; \`"scope"\` for every other owner. */
  kind: "effect" | "scope";
  /** Owners created under this one. */
  children: InspectedOwner[];
  /** Ids of the effects and computeds created directly under it. */
  nodes: number[];
}`,doc:"A scope in the owner tree: a `root`/`mount`/`render`, a control-flow branch or list item, or an effect.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/devtools/devtools.ts#L49",from:["fia/devtools"],category:"Diagnostics"},{name:"InspectedSource",kind:"interface",signature:`interface InspectedSource {
  id: number;
  kind: "source";
  /** Bumped on every write. */
  version: number;
  /** How many effects and computeds currently depend on it. */
  subscribers: number;
}`,doc:"Something effects and computeds read: a signal or a store key. Computeds appear in `nodes` instead.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/devtools/devtools.ts#L39",from:["fia/devtools"],category:"Diagnostics"},{name:"Inspector",kind:"interface",signature:`interface Inspector {
  /** The graph and owner tree right now, as plain JSON-safe data. */
  snapshot(): InspectorSnapshot;
  /** Stop recording and release every node it held. Idempotent. */
  stop(): void;
}`,doc:"A running inspector; see {@link startInspector}.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/devtools/devtools.ts#L72",from:["fia/devtools"],category:"Diagnostics"},{name:"InspectorOptions",kind:"interface",signature:`interface InspectorOptions {
  /** Capture a creation stack for each node. Default \`true\`. */
  stacks?: boolean;
  /**
   * Also expose the inspector as \`globalThis[global]\`, so a browser console
   * or an agent driving the page can call \`snapshot()\` on it.
   */
  global?: string;
}`,doc:"Options for {@link startInspector}.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/devtools/devtools.ts#L80",from:["fia/devtools"],category:"Diagnostics"},{name:"InspectorSnapshot",kind:"interface",signature:`interface InspectorSnapshot {
  /** The scheduler's global state; between operations every count is 0 and every flag false. */
  runtime: ReturnType<typeof inspectRuntime>;
  /** Every effect and computed created since the inspector started, in creation order. */
  nodes: InspectedNode[];
  /** Every source those nodes currently read. */
  sources: InspectedSource[];
  /** The owner tree: the outermost owners of the nodes, each with its subtree. */
  owners: InspectedOwner[];
}`,doc:"One JSON-serializable picture of the reactive runtime.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/devtools/devtools.ts#L60",from:["fia/devtools"],category:"Diagnostics"},{name:"InteractiveElementFactory",kind:"interface",signature:`interface InteractiveElementFactory<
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
  <const P extends LooseElementProps<K>>(
    text: TextContent,
    props: P & ContextualValidateProps<P, LooseElementProps<K>, K>,
    onclick: (e: TypedEvent<E<K>, PointerEvent>) => void,
  ): SmartElement<K, P>;
}`,doc:`Factory for interactive elements with text + handler shorthand.
Adds: el(text), el(text, onclick), el(text, props), el(text, props, onclick)

After text, a function is the click handler. To give the element children
as well, use the props form: \`button({ class: "icon" }, () => { … })\`.

Elements: button, summary, option, optgroup`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/InteractiveElementFactory.ts#L31",from:["fia","fia/elements"],category:"Types"},{name:"isSignal",kind:"function",signature:"function isSignal(value: unknown): value is Signal<unknown>;",doc:"Checks if a value is a Signal.",params:[{name:"value",doc:"The value to check"}],returns:"True if the value is a Signal",examples:[`isSignal($(Mut(0))); // true
isSignal(() => 0);    // false: a plain function`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1784",from:["fia","fia/elements"],category:"Reactivity"},{name:"kbd",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"label",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"LeakedNode",kind:"interface",signature:`interface LeakedNode {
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
});`],deprecated:null,source:"src/core/control/control.ts#L819",from:["fia","fia/control"],category:"Control flow"},{name:"MaybeSignal",kind:"type",signature:"type MaybeSignal<T> = T | Signal<T>;",doc:"A value that can be either a static value `T` or a `Signal<T>`.\nUsed for reactive properties and content.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1757",from:["fia","fia/elements"],category:"Types"},{name:"menu",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"meta",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"metadata",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"meter",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"mount",kind:"function",signature:"function mount(component: () => HTMLElement, target: HTMLElement | string = document.body): () => void;",doc:`Mount a Fia application to a DOM element.

Clears the target element's contents, renders the component inside its own
root scope and appends it. Returns a function that unmounts: it disposes
every effect, computed, control-flow block and cleanup the app created,
and removes the app's element. To take over HTML the server rendered
without building it again, use {@link hydrate}.`,params:[{name:"component",doc:"A function that returns the root element"},{name:"target",doc:"CSS selector string or HTMLElement to mount into"}],returns:"A function that unmounts the app",examples:[`import { mount, div, h1 } from "@fia/core";

const App = () => div(() => {
  h1("Hello, Fia!");
});

const unmount = mount(App, "#app");
// later
unmount();`],deprecated:null,source:"src/core/mount.ts#L69",from:["fia","fia/elements"],category:"Mounting"},{name:"mpath",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"Mut",kind:"function",signature:"function Mut<T>(value: T): Mutable<T>;",doc:"Opt in to mutability: `$(Mut(primitive))` creates a writable signal, and\n`$(Mut(object))` a store whose top-level keys are writable.",params:[],returns:"",examples:[`const count = $(Mut(0));
count.value++; // ✅

const fixed = $(0);
fixed.value++; // ❌ compile error; throws at runtime`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1185",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"Mutable",kind:"type",signature:"type Mutable<T> = { value: T;[MUTABLE]: true };",doc:"Wrapper for mutable primitive values",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1170",from:["fia","fia/signals","fia/elements","fia/control"],category:"Types"},{name:"nav",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"nextFrame",kind:"function",signature:"function nextFrame(): Promise<void>;",doc:"Resolve after the next animation frame (for `onMount` callbacks).",params:[],returns:"",examples:[`const view = render(() => div((el, onMount) => onMount(() => el.focus())));
await nextFrame(); // onMount callbacks have run`],deprecated:null,source:"src/testing/render.ts#L84",from:["fia/testing"],category:"Testing"},{name:"noscript",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"object",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"ol",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"onCleanup",kind:"function",signature:"function onCleanup(fn: () => void): void;",doc:"Run `fn` when the current scope is torn down: before an effect re-runs or\nwhen it's disposed, when a Show/Match branch is swapped out, when an Each\nitem leaves the list, or when a `root`/`mount` is disposed. Use it to\nrelease timers, subscriptions and listeners a component set up.\n\nOutside any scope there is nothing to attach to and `fn` never runs.",params:[],returns:"",examples:[`$e(() => {
  const id = setInterval(tick, delay.value);
  onCleanup(() => clearInterval(id));
});`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L223",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"OnMountCallback",kind:"type",signature:"type OnMountCallback = (cb: () => void | (() => void)) => void;",doc:"Callback that executes after an element is mounted to the DOM.\nUse this to access layout properties like `offsetHeight`.",params:[],returns:"",examples:[`div((el, onMount) => {
  onMount(() => console.log(el.offsetHeight));
});`],deprecated:null,source:"src/core/elements/elements.ts#L158",from:["fia","fia/elements"],category:"Types"},{name:"optgroup",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"option",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"output",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"p",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"path",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"pattern",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"picture",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"polygon",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"polyline",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"Portal",kind:"function",signature:"function Portal(target: Element | string, render: () => void): void;",doc:"Render `render`'s content into another element, such as `document.body`\nfor a modal or a toast, while it stays part of the component that called\n`Portal`: it sees that component's context, and it's removed when that\ncomponent is (a Show branch swapped out, a list item removed, the app\nunmounted).",params:[],returns:"",examples:[`Show(() => state.open, () => {
  Portal(document.body, () => div({ class: "modal" }, () => p("Hello")));
});`],deprecated:null,source:"src/core/control/control.ts#L338",from:["fia","fia/control"],category:"Control flow"},{name:"pre",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"PrerenderDom",kind:"interface",signature:`interface PrerenderDom {
  /** Install \`window\`, \`document\` and the other DOM globals. */
  register(options?: { url?: string }): void;
  /** Remove them again. */
  unregister(): Promise<unknown>;
}`,doc:"A DOM to prerender in, installed as globals while `main.ts` runs once:\n`GlobalRegistrator` from `@happy-dom/global-registrator`.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/build/build.ts#L55",from:["fia/build"],category:"Types"},{name:"progress",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"PropertySpec",kind:"interface",signature:`interface PropertySpec<C> {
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
}`,doc:"How `checkProperty` builds, checks, shrinks and prints cases of type `C`.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/fuzz.ts#L155",from:["fia/testing"],category:"Testing"},{name:"provide",kind:"function",signature:"function provide<T, R>(context: ContextKey<T>, value: NoInfer<T>, fn: () => R): R;",doc:"Run `fn` with `context` set to `value` for everything created inside it,\nhowever deeply nested (components, control-flow branches, list items,\neffects). Returns what `fn` returns. An inner `provide` of the same\ncontext overrides it for its own subtree.\n\nTo change the value over time, provide a signal or a store and read it\ninside bindings.",params:[],returns:"",examples:[`const ThemeContext = createContext<"light" | "dark">("Theme", "light");

provide(ThemeContext, "dark", () => {
  Toolbar(); // useContext(ThemeContext) is "dark" in here
});`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L347",from:["fia","fia/signals"],category:"Reactivity"},{name:"q",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"radialGradient",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"rect",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"render",kind:"function",signature:"function render(ui: () => unknown, options: { container?: HTMLElement } = {}): RenderResult;",doc:"Render `ui` into a fresh container attached to `document.body`, under its\nown scope. `dispose()` tears down every effect, binding and control-flow\nblock the UI created, and removes the container.",params:[],returns:"",examples:[`const view = render(() => Counter());
fire.click(view.get("button"));
expect(view.text()).toContain("1");
view.dispose();`],deprecated:null,source:"src/testing/render.ts#L41",from:["fia/testing"],category:"Testing"},{name:"Renderable",kind:"type",signature:"type Renderable = string | number | boolean | null | undefined;",doc:`Types that can be rendered as text content in an element.
Includes primitives that will be converted to strings.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L114",from:["fia","fia/elements"],category:"Types"},{name:"RenderResult",kind:"interface",signature:`interface RenderResult {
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
}`,doc:"What `render` returns: the container, queries over it, and `dispose()`.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/render.ts#L11",from:["fia/testing"],category:"Testing"},{name:"renderToString",kind:"function",signature:"function renderToString(component: () => unknown, options: RenderToStringOptions = {}): string;",doc:"Render a component to HTML. Everything runs once, synchronously: effects\nand bindings produce their current values, then the whole tree is\ndisposed. No event handlers are registered and `onMount` callbacks don't\nrun. A `resource` still loading renders its loading state; use\n{@link renderToStringAsync} to wait for data.\n\nControl-flow blocks leave comment markers (`<!--Show-->`) in the output.\nElements are created through the global `document` while it runs, so\ncreate one `window` at startup and use it for every render.",params:[{name:"component",doc:"Renders the UI, as you'd pass it to `mount`"},{name:"options",doc:"The DOM window to render with, if there's no global `document`"}],returns:"The rendered HTML",examples:[`import { Window } from "happy-dom";
import { renderToString } from "@fia/core/server";

const html = renderToString(() => App(), { window: new Window() });
return new Response(\`<!doctype html><main id="app">\${html}</main>\`, {
  headers: { "content-type": "text/html" },
});`],deprecated:null,source:"src/core/server/server.ts#L112",from:["fia/server"],category:"Mounting"},{name:"renderToStringAsync",kind:"function",signature:"async function renderToStringAsync(component: () => unknown, options: RenderToStringAsyncOptions = {}): Promise<string>;",doc:"Render a component to HTML once its data has loaded: like\n{@link renderToString}, but waits until every `resource` request started\nwhile rendering (including ones started as the data arrives) has settled,\nso async data renders in its `ready` or `error` state.",params:[{name:"component",doc:"Renders the UI, as you'd pass it to `mount`"},{name:"options",doc:"The DOM window, and how long to wait for data"}],returns:"The rendered HTML",examples:[`import { Window } from "happy-dom";
import { renderToStringAsync } from "@fia/core/server";

const html = await renderToStringAsync(() => UserPage(), { window: new Window(), timeout: 5000 });`],deprecated:null,source:"src/core/server/server.ts#L142",from:["fia/server"],category:"Mounting"},{name:"RenderToStringAsyncOptions",kind:"interface",signature:`interface RenderToStringAsyncOptions extends RenderToStringOptions {
  /** Give up waiting for resources after this many milliseconds and render what's there. Default 10000. */
  timeout?: number;
}`,doc:"Options for {@link renderToStringAsync}.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/server/server.ts#L34",from:["fia/server"],category:"Types"},{name:"RenderToStringOptions",kind:"interface",signature:`interface RenderToStringOptions {
  /**
   * A DOM window to build the elements in, e.g. \`new Window()\` from
   * happy-dom or \`parseHTML("")\` from linkedom. Omit it where a global
   * \`document\` already exists (a browser, or tests with a DOM).
   */
  window?: ServerWindow;
}`,doc:"Options for {@link renderToString} and {@link renderToStringAsync}.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/server/server.ts#L24",from:["fia/server"],category:"Types"},{name:"resetDom",kind:"function",signature:"function resetDom(): void;",doc:"Drain the execution-context stack, dispose what a top-level `html()`,\n`head()` or `body()` rendered, and empty the document (attributes on\n`<html>` included).",params:[],returns:"",examples:["afterEach(() => resetDom()); // when your runner has no Fia preload"],deprecated:null,source:"src/testing/runtime.ts#L23",from:["fia/testing"],category:"Testing"},{name:"resource",kind:"function",signature:`function resource<T>(fetcher: (signal: AbortSignal) => Promise<T> | T): Resource<T>;
function resource<S, T>(source: Signal<S> | (() => S), fetcher: (source: S, signal: AbortSignal) => Promise<T> | T): Resource<T>;`,doc:`Load async data into a signal of \`loading | ready | error\`.

- With a source, the fetcher runs again whenever the source changes. Only
  the latest request counts: the previous one is aborted through the
  \`AbortSignal\` passed to the fetcher, and its result is ignored if it
  still arrives.
- When the enclosing scope is disposed (a component removed, a root
  disposed), the request in flight is aborted and its result ignored.
- While a new request loads, \`previous\` holds the last data, for showing
  stale content during a refresh.

The fetcher's own reads aren't tracked: only the source is.`,params:[],returns:"",examples:[`const userId = $(Mut(1));
const user = resource(userId, (id, signal) =>
  fetch(\`/api/users/\${id}\`, { signal }).then((r) => r.json() as Promise<User>),
);

Match(user, "status", {
  loading: () => p("Loading…"),
  ready: (u) => p($(() => u.value.data.name)),
  error: (u) => p($(() => \`Failed: \${String(u.value.error)}\`)),
});

userId.value = 2; // aborts request 1, loads user 2`],deprecated:null,source:"src/core/reactivity/resource.ts#L66",from:["fia","fia/signals"],category:"Reactivity"},{name:"Resource",kind:"interface",signature:`interface Resource<T> extends Signal<ResourceState<T>> {
  /** Run the fetcher again with the current source; the request in flight is aborted. */
  refetch(): void;
}`,doc:'A signal of a request\'s state, plus `refetch()` to run the fetcher again.\nRead it like any signal; `Match(users, "status", { ... })` renders each state.',params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/resource.ts#L20",from:["fia","fia/signals"],category:"Types"},{name:"ResourceState",kind:"type",signature:`type ResourceState<T> =
  | { readonly status: "loading"; readonly previous: T | undefined }
  | { readonly status: "ready"; readonly data: T }
  | { readonly status: "error"; readonly error: unknown };`,doc:"The state of a `resource`: loading (with the last data, if any), ready\nwith its data, or failed with the error. Match it by `status`.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/reactivity/resource.ts#L11",from:["fia","fia/signals"],category:"Types"},{name:"rng",kind:"function",signature:"function rng(seed: number): Rng;",doc:"mulberry32 — fast, decent distribution, 32-bit state.",params:[],returns:"",examples:[`const r = rng(42);
const size = r.int(10);
const order = r.shuffle([1, 2, 3]);`],deprecated:null,source:"src/testing/fuzz.ts#L49",from:["fia/testing"],category:"Testing"},{name:"Rng",kind:"interface",signature:`interface Rng {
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
}`,doc:"A seeded random generator, so a failing case can be replayed from its seed.",params:[],returns:"",examples:[],deprecated:null,source:"src/testing/fuzz.ts#L21",from:["fia/testing"],category:"Testing"},{name:"root",kind:"function",signature:"function root<T>(fn: (dispose: () => void) => T): T;",doc:"Create an independent scope. Everything created inside `fn` (effects,\ncomputeds, control flow, cleanups) is disposed by the `dispose` function\npassed to `fn`, and not by any enclosing scope. Reads inside `fn` are not\ntracked.",params:[],returns:"",examples:[`const stop = root((dispose) => {
  $e(() => console.log(count.value));
  return dispose;
});
stop(); // the effect stops`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L250",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"rp",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"rt",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"ruby",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"run",kind:"function",signature:"async function run(options: RunOptions): Promise<number>;",doc:"The `fia` command line: `dev` serves the app, `build` builds it. Prints\nwhat it did and returns the exit code (the dev server keeps running).",params:[{name:"options",doc:"Those of {@link build}, plus the arguments"}],returns:"0 on success, 1 on failure",examples:['// scripts/fia.ts — `bun scripts/fia.ts dev`, `bun scripts/fia.ts build`\nimport { GlobalRegistrator } from "@happy-dom/global-registrator";\nimport { run } from "@fia/core/build";\n\nprocess.exitCode = await run({ bun: Bun, dom: GlobalRegistrator, cwd: process.cwd(), argv: process.argv.slice(2) });'],deprecated:null,source:"src/core/build/build.ts#L366",from:["fia/build"],category:"Dev server and build"},{name:"RunOptions",kind:"interface",signature:'interface RunOptions extends BuildOptions {\n  /** The arguments after the script: `["dev"]`, `["build", "src/main.ts", "--outdir", "out"]`. */\n  readonly argv: readonly string[];\n  /** Where to print. Default `console.log` / `console.error`. */\n  readonly log?: (line: string) => void;\n  /** Where to print errors. Default `console.error`. */\n  readonly error?: (line: string) => void;\n}',doc:"Options for {@link run}: those of {@link build} plus the command line.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/build/build.ts#L122",from:["fia/build"],category:"Types"},{name:"s",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"samp",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"script",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"search",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"section",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"select",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"selector",kind:"function",signature:"function selector<T>(source: () => T): (key: T) => boolean;",doc:'Ask "is this key the current value?" for many keys, at O(1) per change.\n\nReturns a function `is(key)`: true when `key` equals what `source` returns\n(`Object.is`). A binding or computed that calls `is(key)` depends on that\nkey only, so when the value moves from `a` to `b` exactly the readers of `a`\nand `b` update, not every reader. Use it for a selected row, an active tab,\nor a hovered item in a long list, where `$(() => selected.value === id)` in\nevery row would re-check all rows on each change.\n\nThe selector belongs to the scope it\'s created in and stops with it.',params:[{name:"source",doc:"The current value: a signal, or a function that reads signals"}],returns:"`is(key)`, which tracks `key` alone",examples:[`const selected = $(Mut(0));
const isSelected = selector(selected);

Each(() => rows, (row) => {
  tr({ class: $(() => (isSelected(row.id) ? "danger" : "")) }, () => {
    td(row.label);
  });
});
selected.value = 7; // updates the row that was selected and row 7, no others`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1113",from:["fia","fia/signals","fia/control"],category:"Reactivity"},{name:"ServerWindow",kind:"interface",signature:`interface ServerWindow {
  readonly document: object;
}`,doc:"The part of a DOM `window` server rendering uses: its `document`, which\nbecomes the global `document` while rendering. Typed loosely so windows\nfrom happy-dom, linkedom or jsdom fit without casts.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/server/server.ts#L19",from:["fia/server"],category:"Types"},{name:"Show",kind:"function",signature:`function Show<T, U extends T>(when: Signal<T> | (() => T), is: (value: T) => value is U, branches: ShowBranches<U>): void;
function Show<T>(when: Signal<T> | (() => T), branches: ShowBranches<Truthy<T>>): void;`,doc:'Reactive conditional rendering.\nSwaps branches only when the condition flips between shown and hidden;\nreads inside a branch update through their own bindings, not a re-render.\n\nThe `then` branch receives a signal of the value, narrowed: without its\nfalsy members (`null`, `undefined`, `false`, `0`, `""`), or to the type a\npredicate guards. Read it inside a binding to follow changes while the\nbranch stays shown. After the branch is removed it keeps its last value.',params:[],returns:"",examples:["// A nullable value: `u` is a Signal<User>, never null\nShow(() => state.user, (u) => p($(() => `Hello, ${u.value.name}`)));",`// A type predicate narrows to what it guards
const isAdmin = (u: User | null): u is Admin => u?.role === "admin";
Show(() => state.user, isAdmin, (admin) => p(admin.value.permissions.join(", ")));`,`Show(() => data.loading, {
  then: () => p("Loading..."),
  else: () => ul(() => items.forEach((i) => li(i))),
});`],deprecated:null,source:"src/core/control/control.ts#L186",from:["fia","fia/control"],category:"Control flow"},{name:"shrinkArray",kind:"function",signature:"function* shrinkArray<T>(items: readonly T[], shrinkItem?: (item: T) => Iterable<T>): Generator<T[]>;",doc:`Smaller variants of an array: big chunks removed first (so a 200-op case
collapses fast), then single elements, then per-element shrinks.`,params:[],returns:"",examples:[`checkProperty("property: a list renders every item", {
  generate: (r) => Array.from({ length: r.int(30) }, (_, i) => i),
  check: (items) => expect(items.length).toBeLessThan(31),
  shrink: shrinkArray, // tries shorter lists first
});`],deprecated:null,source:"src/testing/fuzz.ts#L113",from:["fia/testing"],category:"Testing"},{name:"shrinkInt",kind:"function",signature:"function* shrinkInt(n: number, toward = 0): Generator<number>;",doc:"Candidate smaller integers, closest-to-zero first.",params:[],returns:"",examples:["[...shrinkInt(40)]; // smaller candidates, e.g. 0, 20, 30, 39"],deprecated:null,source:"src/testing/fuzz.ts#L140",from:["fia/testing"],category:"Testing"},{name:"signal",kind:"function",signature:`// exported as signal
function $<T>(compute: () => T): Signal<T>;
function $<const T extends string | number | boolean | null | undefined>(initial: Mutable<T>): WritableSignal<Widen<T>>;
function $<const T extends readonly unknown[]>(initial: Mutable<T>): ReactiveStore<T extends readonly (infer U)[] ? U[] : T, AllKeys<T extends readonly (infer U)[] ? U[] : T>>;
function $<const T extends Record<string, unknown>>(initial: Mutable<T>): ReactiveStore<T, AllKeys<T>>;
function $<const T extends object>(initial: T): ReactiveStore<T>;
function $<const T extends object, M extends AllKeys<T>>(initial: T, ...mutable: M[]): ReactiveStore<T, M>;
function $<const T extends string | number | boolean | null | undefined>(initial: T): Signal<Widen<T>>;
function $<const T extends readonly unknown[]>(initial: T): ReactiveStore<Readonly<T extends readonly (infer U)[] ? U[] : T>>;`,doc:'Create a signal, a computed value, or a reactive store. Everything is\nread-only unless you opt in.\n\n- `$(primitive)` → a read-only `Signal<T>`\n- `$(Mut(primitive))` → a `WritableSignal<T>`\n- `$(() => expr)` → a computed `Signal<T>`, cached and recomputed lazily\n- `$(object)` → a frozen `ReactiveStore`; each property is reactive\n- `$(object, "key", …)` → a store whose listed keys are writable\n- `$(Mut(object))` → a store whose top-level keys are all writable',params:[{name:"initial",doc:"The initial value, object, or computation function"}],returns:"A signal for primitives and functions, a store for objects",examples:[`const count = $(Mut(0));
count.value++;

const double = $(() => count.value * 2);

const state = $({ name: "Ada", age: 36 }, "age");
state.age++;         // ✅ listed as writable
state.name = "Grace"; // ❌ compile error; throws at runtime`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L1708",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"Signal",kind:"interface",signature:`interface Signal<T> {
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
double.value; // 10`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L853",from:["fia","fia/signals","fia/elements","fia/control"],category:"Types"},{name:"slot",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"small",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"source",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"span",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"startInspector",kind:"function",signature:"function startInspector(options: InspectorOptions = {}): Inspector;",doc:`Start recording effects and computeds as they're created and run. Call it
before mounting the app; \`snapshot()\` then returns the reactive graph and
owner tree as JSON: who reads what, who owns whom, how often each node
ran, and which dependency change caused its last run.

It holds every node it saw until \`stop()\`, so use it in development only.`,params:[{name:"options",doc:"Stack capture, and a global name to expose it under"}],returns:"The inspector: `snapshot()` and `stop()`",examples:[`import { startInspector } from "@fia/core/devtools";

const inspector = startInspector({ global: "__fia" });
mount(App, "#app");

// later, e.g. from the browser console or an agent's page.evaluate():
const { nodes, owners } = inspector.snapshot();
const unowned = nodes.filter((n) => n.subscribed && n.owner === null);
console.log(JSON.stringify(owners, null, 2));`],deprecated:null,source:"src/core/devtools/devtools.ts#L136",from:["fia/devtools"],category:"Diagnostics"},{name:"stop",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"strong",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"style",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"sub",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"summary",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"sup",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"svg",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/svg"],category:"SVG elements"},{name:"SVGAAttributes",kind:"interface",signature:`interface SVGAAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    target?: MaybeSignal<"_self" | "_parent" | "_top" | "_blank" | string>;
    download?: MaybeSignal<string>;
    rel?: MaybeSignal<string>;
    hreflang?: MaybeSignal<string>;
    type?: MaybeSignal<string>;
    ping?: MaybeSignal<string>;
    referrerpolicy?: MaybeSignal<"no-referrer" | "no-referrer-when-downgrade" | "same-origin" | "origin" | "strict-origin" | "origin-when-cross-origin" | "strict-origin-when-cross-origin" | "unsafe-url">;
}`,doc:"Attributes of the SVG `<a>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L300",from:["fia/svg"],category:"Types"},{name:"svgAnimate",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGAnimateAttributes",kind:"interface",signature:`interface SVGAnimateAttributes extends SVGCoreAttributes, SVGAnimationTimingAttributes, SVGAnimationValueAttributes, SVGAnimationAdditionAttributes, SVGAnimationTargetAttributes, SVGAnimationTarget {
    attributeName?: MaybeSignal<string>;
    attributeType?: MaybeSignal<"CSS" | "XML" | "auto">;
}`,doc:"Attributes of the SVG `<animate>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L796",from:["fia/svg"],category:"Types"},{name:"svgAnimateMotion",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGAnimateMotionAttributes",kind:"interface",signature:`interface SVGAnimateMotionAttributes extends SVGCoreAttributes, SVGAnimationTimingAttributes, SVGAnimationValueAttributes, SVGAnimationAdditionAttributes, SVGAnimationTargetAttributes, SVGAnimationTarget {
    path?: MaybeSignal<string>;
    keyPoints?: MaybeSignal<string>;
    rotate?: MaybeSignal<"auto" | "auto-reverse" | number | string>;
    origin?: MaybeSignal<string>;
}`,doc:"Attributes of the SVG `<animateMotion>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L802",from:["fia/svg"],category:"Types"},{name:"svgAnimateTransform",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGAnimateTransformAttributes",kind:"interface",signature:`interface SVGAnimateTransformAttributes extends SVGCoreAttributes, SVGAnimationTimingAttributes, SVGAnimationValueAttributes, SVGAnimationAdditionAttributes, SVGAnimationTargetAttributes, SVGAnimationTarget {
    attributeName?: MaybeSignal<string>;
    type?: MaybeSignal<"translate" | "scale" | "rotate" | "skewX" | "skewY">;
}`,doc:"Attributes of the SVG `<animateTransform>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L810",from:["fia/svg"],category:"Types"},{name:"SVGAnimationEventHandlers",kind:"interface",signature:`interface SVGAnimationEventHandlers<E extends Element = SVGElement> {
    onbegin?: (event: TypedEvent<E, Event>) => void;
    onend?: (event: TypedEvent<E, Event>) => void;
    onrepeat?: (event: TypedEvent<E, Event>) => void;
}`,doc:"SMIL timing events on animate/animateMotion/animateTransform/set",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L240",from:["fia/svg"],category:"Types"},{name:"svgCircle",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGCircleAttributes",kind:"interface",signature:`interface SVGCircleAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    cx?: MaybeSignal<number | string>;
    cy?: MaybeSignal<number | string>;
    r?: MaybeSignal<number | string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"Attributes of the SVG `<circle>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L333",from:["fia/svg"],category:"Types"},{name:"svgClipPath",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGClipPathAttributes",kind:"interface",signature:`interface SVGClipPathAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes {
    clipPathUnits?: MaybeSignal<Units>;
}`,doc:"Attributes of the SVG `<clipPath>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L521",from:["fia/svg"],category:"Types"},{name:"SVGConditionalProcessingAttributes",kind:"interface",signature:`interface SVGConditionalProcessingAttributes {
    requiredFeatures?: MaybeSignal<string>;
    requiredExtensions?: MaybeSignal<string>;
    systemLanguage?: MaybeSignal<string>;
}`,doc:"Attributes that render an element only when the user agent meets a condition.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L204",from:["fia/svg"],category:"Types"},{name:"SVGCoreAttributes",kind:"interface",signature:`interface SVGCoreAttributes {
    id?: MaybeSignal<string>;
    class?: MaybeSignal<string>;
    style?: MaybeSignal<string>;
    tabindex?: MaybeSignal<number>;
    lang?: MaybeSignal<string>;
    "xml:lang"?: MaybeSignal<string>;
    "xml:space"?: MaybeSignal<"default" | "preserve">;
}`,doc:"Attributes every SVG element accepts: `id`, `class`, `style`, `tabindex` and language.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L189",from:["fia/svg"],category:"Types"},{name:"svgDefs",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGDefsAttributes",kind:"interface",signature:"interface SVGDefsAttributes extends SVGCoreAttributes, SVGPresentationAttributes { }",doc:"Attributes of the SVG `<defs>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L417",from:["fia/svg"],category:"Types"},{name:"svgDesc",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGElementFactory",kind:"interface",signature:`interface SVGElementFactory<K extends keyof SVGElementPropsMap> {
    (props: SVGProps<K>, children: () => void): SVGElementOf<K>;
    (children: () => void): SVGElementOf<K>;
    (props: SVGProps<K>): SVGElementOf<K>;
    (): SVGElementOf<K>;
}`,doc:"An SVG container element factory (`svg`, `g`, `defs`, …): call it with\nprops, a children callback, both, or nothing. Creates the element in the\nSVG namespace and appends it to the current parent.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L943",from:["fia/svg"],category:"Types"},{name:"SVGElementOf",kind:"type",signature:`type SVGElementOf<K extends keyof SVGElementPropsMap> = K extends keyof SVGElementTagNameMap
    ? SVGElementTagNameMap[K]
    : SVGElement;`,doc:'The DOM element type for an SVG tag (SVGCircleElement for "circle", ...)',params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L929",from:["fia/svg"],category:"Types"},{name:"svgEllipse",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGEllipseAttributes",kind:"interface",signature:`interface SVGEllipseAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    cx?: MaybeSignal<number | string>;
    cy?: MaybeSignal<number | string>;
    rx?: MaybeSignal<number | string>;
    ry?: MaybeSignal<number | string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"Attributes of the SVG `<ellipse>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L341",from:["fia/svg"],category:"Types"},{name:"SVGEventHandlers",kind:"type",signature:"type SVGEventHandlers<E extends Element = SVGElement> = PreciseEventHandlers<E>;",doc:`UI event handlers for an SVG element: the same map as HTML elements
(SVGElementEventMap = element + global event maps), element-typed.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L237",from:["fia/svg"],category:"Types"},{name:"svgFeBlend",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGFeBlendAttributes",kind:"interface",signature:`interface SVGFeBlendAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    in2?: MaybeSignal<FilterIn>;
    mode?: MaybeSignal<"normal" | "multiply" | "screen" | "overlay" | "darken" | "lighten" | "color-dodge" | "color-burn" | "hard-light" | "soft-light" | "difference" | "exclusion" | "hue" | "saturation" | "color" | "luminosity">;
}`,doc:"Attributes of the SVG `<feBlend>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L577",from:["fia/svg"],category:"Types"},{name:"svgFeColorMatrix",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGFeColorMatrixAttributes",kind:"interface",signature:`interface SVGFeColorMatrixAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    type?: MaybeSignal<"matrix" | "saturate" | "hueRotate" | "luminanceToAlpha">;
    values?: MaybeSignal<string>;
}`,doc:"Attributes of the SVG `<feColorMatrix>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L584",from:["fia/svg"],category:"Types"},{name:"SVGFeCompositeAttributes",kind:"interface",signature:`interface SVGFeCompositeAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    in2?: MaybeSignal<FilterIn>;
    operator?: MaybeSignal<"over" | "in" | "out" | "atop" | "xor" | "lighter" | "arithmetic">;
    k1?: MaybeSignal<number | string>;
    k2?: MaybeSignal<number | string>;
    k3?: MaybeSignal<number | string>;
    k4?: MaybeSignal<number | string>;
}`,doc:"Attributes of the SVG `<feComposite>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L607",from:["fia/svg"],category:"Types"},{name:"svgFeDropShadow",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGFeDropShadowAttributes",kind:"interface",signature:`interface SVGFeDropShadowAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    dx?: MaybeSignal<number | string>;
    dy?: MaybeSignal<number | string>;
    stdDeviation?: MaybeSignal<number | string>;
    "flood-color"?: MaybeSignal<SVGColor>;
    floodColor?: MaybeSignal<SVGColor>;
    "flood-opacity"?: MaybeSignal<number | string>;
    floodOpacity?: MaybeSignal<number | string>;
}`,doc:"Attributes of the SVG `<feDropShadow>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L649",from:["fia/svg"],category:"Types"},{name:"svgFeGaussianBlur",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGFeGaussianBlurAttributes",kind:"interface",signature:`interface SVGFeGaussianBlurAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    stdDeviation?: MaybeSignal<number | string>;
    edgeMode?: MaybeSignal<"duplicate" | "wrap" | "none">;
}`,doc:"Attributes of the SVG `<feGaussianBlur>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L669",from:["fia/svg"],category:"Types"},{name:"svgFeMerge",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"svgFeMergeNode",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"svgFeOffset",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGFeOffsetAttributes",kind:"interface",signature:`interface SVGFeOffsetAttributes extends SVGFilterPrimitiveAttributes, SVGPresentationAttributes {
    in?: MaybeSignal<FilterIn>;
    dx?: MaybeSignal<number | string>;
    dy?: MaybeSignal<number | string>;
}`,doc:"Attributes of the SVG `<feOffset>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L699",from:["fia/svg"],category:"Types"},{name:"svgFilter",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/svg"],category:"SVG elements"},{name:"SVGFilterAttributes",kind:"interface",signature:`interface SVGFilterAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    filterUnits?: MaybeSignal<Units>;
    primitiveUnits?: MaybeSignal<Units>;
}`,doc:"Attributes of the SVG `<filter>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L567",from:["fia/svg"],category:"Types"},{name:"SVGFilterPrimitiveAttributes",kind:"interface",signature:`interface SVGFilterPrimitiveAttributes extends SVGCoreAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    result?: MaybeSignal<string>;
}`,doc:"Common filter primitive attributes",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L558",from:["fia/svg"],category:"Types"},{name:"svgForeignObject",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGForeignObjectAttributes",kind:"interface",signature:`interface SVGForeignObjectAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
}`,doc:"Attributes of the SVG `<foreignObject>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L458",from:["fia/svg"],category:"Types"},{name:"svgG",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGGAttributes",kind:"interface",signature:"interface SVGGAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget { }",doc:"Attributes of the SVG `<g>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L414",from:["fia/svg"],category:"Types"},{name:"svgImage",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGImageAttributes",kind:"interface",signature:`interface SVGImageAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    crossorigin?: MaybeSignal<CrossOrigin>;
    decoding?: MaybeSignal<Decoding>;
}`,doc:"Attributes of the SVG `<image>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L442",from:["fia/svg"],category:"Types"},{name:"svgLine",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"svgLinearGradient",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGLinearGradientAttributes",kind:"interface",signature:`interface SVGLinearGradientAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    x1?: MaybeSignal<number | string>;
    y1?: MaybeSignal<number | string>;
    x2?: MaybeSignal<number | string>;
    y2?: MaybeSignal<number | string>;
    gradientUnits?: MaybeSignal<Units>;
    gradientTransform?: MaybeSignal<string>;
    spreadMethod?: MaybeSignal<SpreadMethod>;
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
}`,doc:"Attributes of the SVG `<linearGradient>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L467",from:["fia/svg"],category:"Types"},{name:"SVGLineAttributes",kind:"interface",signature:`interface SVGLineAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x1?: MaybeSignal<number | string>;
    y1?: MaybeSignal<number | string>;
    x2?: MaybeSignal<number | string>;
    y2?: MaybeSignal<number | string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"Attributes of the SVG `<line>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L350",from:["fia/svg"],category:"Types"},{name:"svgMarker",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGMarkerAttributes",kind:"interface",signature:`interface SVGMarkerAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    refX?: MaybeSignal<number | string>;
    refY?: MaybeSignal<number | string>;
    markerUnits?: MaybeSignal<"strokeWidth" | "userSpaceOnUse">;
    markerWidth?: MaybeSignal<number | string>;
    markerHeight?: MaybeSignal<number | string>;
    orient?: MaybeSignal<"auto" | "auto-start-reverse" | number | string>;
}`,doc:"Attributes of the SVG `<marker>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L537",from:["fia/svg"],category:"Types"},{name:"svgMask",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/svg"],category:"SVG elements"},{name:"SVGMaskAttributes",kind:"interface",signature:`interface SVGMaskAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    maskUnits?: MaybeSignal<Units>;
    maskContentUnits?: MaybeSignal<Units>;
}`,doc:"Attributes of the SVG `<mask>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L526",from:["fia/svg"],category:"Types"},{name:"svgMetadata",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"svgPath",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGPathAttributes",kind:"interface",signature:`interface SVGPathAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    d?: MaybeSignal<string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"Attributes of the SVG `<path>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L371",from:["fia/svg"],category:"Types"},{name:"svgPattern",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGPatternAttributes",kind:"interface",signature:`interface SVGPatternAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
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
}`,doc:"Attributes of the SVG `<pattern>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L505",from:["fia/svg"],category:"Types"},{name:"svgPolygon",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGPolygonAttributes",kind:"interface",signature:`interface SVGPolygonAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    points?: MaybeSignal<string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"Attributes of the SVG `<polygon>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L365",from:["fia/svg"],category:"Types"},{name:"svgPolyline",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGPolylineAttributes",kind:"interface",signature:`interface SVGPolylineAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    points?: MaybeSignal<string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"Attributes of the SVG `<polyline>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L359",from:["fia/svg"],category:"Types"},{name:"SVGPresentationAttributes",kind:"interface",signature:`interface SVGPresentationAttributes {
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
}`,doc:"Common presentation attributes for SVG elements",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L85",from:["fia/svg"],category:"Types"},{name:"SVGProps",kind:"type",signature:`type SVGProps<K extends keyof SVGElementPropsMap> = SVGElementPropsMap[K] &
    (SVGElementPropsMap[K] extends SVGEventTarget ? SVGEventHandlers<SVGElementOf<K>> : unknown) &
    (SVGElementPropsMap[K] extends SVGAnimationTarget ? SVGAnimationEventHandlers<SVGElementOf<K>> : unknown);`,doc:"Props for an SVG tag: its attributes plus element-typed event handlers",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L934",from:["fia/svg"],category:"Types"},{name:"svgRadialGradient",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGRadialGradientAttributes",kind:"interface",signature:`interface SVGRadialGradientAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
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
}`,doc:"Attributes of the SVG `<radialGradient>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L480",from:["fia/svg"],category:"Types"},{name:"svgRect",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGRectAttributes",kind:"interface",signature:`interface SVGRectAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    rx?: MaybeSignal<number | string>;
    ry?: MaybeSignal<number | string>;
    pathLength?: MaybeSignal<number>;
}`,doc:"Attributes of the SVG `<rect>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L322",from:["fia/svg"],category:"Types"},{name:"svgSet",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"SVGSetAttributes",kind:"interface",signature:`interface SVGSetAttributes extends SVGCoreAttributes, SVGAnimationTimingAttributes, SVGAnimationTargetAttributes, SVGAnimationTarget {
    attributeName?: MaybeSignal<string>;
    to?: MaybeSignal<string>;
}`,doc:"Attributes of the SVG `<set>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L822",from:["fia/svg"],category:"Types"},{name:"svgStop",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGStopAttributes",kind:"interface",signature:`interface SVGStopAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    offset?: MaybeSignal<number | string>;
    "stop-color"?: MaybeSignal<SVGColor>;
    stopColor?: MaybeSignal<SVGColor>;
    "stop-opacity"?: MaybeSignal<number | string>;
    stopOpacity?: MaybeSignal<number | string>;
}`,doc:"Attributes of the SVG `<stop>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L495",from:["fia/svg"],category:"Types"},{name:"SVGSvgAttributes",kind:"interface",signature:`interface SVGSvgAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGEventTarget {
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
}`,doc:"Attributes of the SVG `<svg>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L282",from:["fia/svg"],category:"Types"},{name:"svgSwitch",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"svgSymbol",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGSymbolAttributes",kind:"interface",signature:`interface SVGSymbolAttributes extends SVGCoreAttributes, SVGPresentationAttributes {
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
    refX?: MaybeSignal<number | string>;
    refY?: MaybeSignal<number | string>;
}`,doc:"Attributes of the SVG `<symbol>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L420",from:["fia/svg"],category:"Types"},{name:"svgText",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGTextAttributes",kind:"interface",signature:`interface SVGTextAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    dx?: MaybeSignal<number | string>;
    dy?: MaybeSignal<number | string>;
    rotate?: MaybeSignal<string>;
    lengthAdjust?: MaybeSignal<LengthAdjust>;
    textLength?: MaybeSignal<number | string>;
}`,doc:"Attributes of the SVG `<text>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L378",from:["fia/svg"],category:"Types"},{name:"SVGTextElementFactory",kind:"interface",signature:`interface SVGTextElementFactory<K extends keyof SVGElementPropsMap> {
    (props: SVGProps<K>, text: string | number | Signal<unknown>): SVGElementOf<K>;
    (props: SVGProps<K>, children: () => void): SVGElementOf<K>;
    (props: SVGProps<K>): SVGElementOf<K>;
    (text: string | number | Signal<unknown>): SVGElementOf<K>;
    (): SVGElementOf<K>;
}`,doc:"An SVG element factory for elements that hold text (`text`, `tspan`,\n`title`, …): pass the text (or a signal of it) with or without props.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L959",from:["fia/svg"],category:"Types"},{name:"svgTextPath",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGTextPathAttributes",kind:"interface",signature:`interface SVGTextPathAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    startOffset?: MaybeSignal<number | string>;
    method?: MaybeSignal<"align" | "stretch">;
    spacing?: MaybeSignal<"auto" | "exact">;
    side?: MaybeSignal<"left" | "right">;
    lengthAdjust?: MaybeSignal<LengthAdjust>;
    textLength?: MaybeSignal<number | string>;
    path?: MaybeSignal<string>;
}`,doc:"Attributes of the SVG `<textPath>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L400",from:["fia/svg"],category:"Types"},{name:"svgTitle",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/svg"],category:"SVG elements"},{name:"svgTspan",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGTspanAttributes",kind:"interface",signature:`interface SVGTspanAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    dx?: MaybeSignal<number | string>;
    dy?: MaybeSignal<number | string>;
    rotate?: MaybeSignal<string>;
    lengthAdjust?: MaybeSignal<LengthAdjust>;
    textLength?: MaybeSignal<number | string>;
}`,doc:"Attributes of the SVG `<tspan>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L389",from:["fia/svg"],category:"Types"},{name:"svgUse",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia"],category:"SVG elements"},{name:"SVGUseAttributes",kind:"interface",signature:`interface SVGUseAttributes extends SVGCoreAttributes, SVGPresentationAttributes, SVGConditionalProcessingAttributes, SVGEventTarget {
    href?: MaybeSignal<string>;
    "xlink:href"?: MaybeSignal<string>;
    x?: MaybeSignal<number | string>;
    y?: MaybeSignal<number | string>;
    width?: MaybeSignal<number | string>;
    height?: MaybeSignal<number | string>;
}`,doc:"Attributes of the SVG `<use>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L432",from:["fia/svg"],category:"Types"},{name:"SVGViewAttributes",kind:"interface",signature:`interface SVGViewAttributes extends SVGCoreAttributes {
    viewBox?: MaybeSignal<string>;
    preserveAspectRatio?: MaybeSignal<PreserveAspectRatio>;
    zoomAndPan?: MaybeSignal<"disable" | "magnify">;
}`,doc:"Attributes of the SVG `<view>` element.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L314",from:["fia/svg"],category:"Types"},{name:"SVGVoidElementFactory",kind:"interface",signature:`interface SVGVoidElementFactory<K extends keyof SVGElementPropsMap> {
    (props?: SVGProps<K>): SVGElementOf<K>;
}`,doc:"An SVG element factory that takes props only (`circle`, `rect`, `path`, …).",params:[],returns:"",examples:[],deprecated:null,source:"src/core/svg/svg.ts#L951",from:["fia/svg"],category:"Types"},{name:"symbol",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"table",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"tbody",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"td",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"template",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"text",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"textarea",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"TextContent",kind:"type",signature:"type TextContent = string | number | Signal<string | number>;",doc:`Text content that can be passed as a shorthand first argument.
Supports static strings, numbers, or reactive signals.`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/elements.ts#L120",from:["fia","fia/elements"],category:"Types"},{name:"TextElementFactory",kind:"interface",signature:`interface TextElementFactory<K extends keyof HTMLElementTagNameMap> {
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
          ins, sub, sup, li, td, th, output`,params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/TextElementFactory.ts#L27",from:["fia","fia/elements"],category:"Types"},{name:"textPath",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"tfoot",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"th",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"thead",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"time",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"title",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"tr",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"track",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"trackLeaks",kind:"function",signature:"function trackLeaks(options: { stacks?: boolean } = {}): LeakTracker;",doc:`Start recording reactive nodes. Trackers nest: an inner tracker forwards to
the outer one, so both see the nodes created while it's active.`,params:[],returns:"",examples:[`const tracker = trackLeaks();
const view = render(() => Counter());
view.dispose();
tracker.expectNone(); // throws, with creation stacks, if anything leaked`],deprecated:null,source:"src/testing/leaks.ts#L70",from:["fia/testing"],category:"Testing"},{name:"TsApi",kind:"type",signature:"type TsApi = TsApi70 | TsApi71;",doc:"An instance of `API` from TypeScript 7.0 (`typescript/unstable/async`) or 7.1 (`typescript/async`).",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L128",from:["fia/check"],category:"Types"},{name:"TsApi70",kind:"interface",signature:`interface TsApi70 {
  /** Open a project; check() opens the one you name. */
  updateSnapshot(params: { openProject: string }): Promise<TsSnapshot>;
}`,doc:"An instance of `API` from TypeScript 7.0's `typescript/unstable/async`.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L116",from:["fia/check"],category:"Types"},{name:"TsApi71",kind:"interface",signature:`interface TsApi71 {
  /** Open projects; check() opens the one you name. */
  createSnapshot(params: { openProjects: readonly string[] }): Promise<TsSnapshot>;
}`,doc:"An instance of `API` from TypeScript 7.1's `typescript/async`.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L122",from:["fia/check"],category:"Types"},{name:"TsChecker",kind:"interface",signature:`interface TsChecker {
  /** The types of the nodes. */
  getTypeAtLocation(nodes: readonly TsNode[]): Promise<readonly (TsType | undefined)[]>;
  /** The symbols the nodes refer to. */
  getSymbolAtLocation(nodes: readonly TsNode[]): Promise<readonly (TsSymbol | undefined)[]>;
}`,doc:"The type checker of a TypeScript project.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L87",from:["fia/check"],category:"Types"},{name:"TsNode",kind:"interface",signature:`interface TsNode {
  /** The node's \`SyntaxKind\`. */
  readonly kind: number;
  /** The enclosing node; undefined only on a source file. */
  readonly parent: TsNode | undefined;
  /** Visit each direct child; stops at the first visitor result that isn't undefined. */
  forEachChild<T>(visit: (node: TsNode) => T): T | undefined;
  /** Where the node's text starts, without leading trivia. */
  getStart(sourceFile?: TsSourceFile): number;
  /** Where the node's text ends. */
  readonly end: number;
  /** The node's source text. */
  getText(sourceFile?: TsSourceFile): string;
}`,doc:"A syntax node from the TypeScript compiler API.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L41",from:["fia/check"],category:"Types"},{name:"tspan",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"TsProject",kind:"interface",signature:`interface TsProject {
  /** The tsconfig's absolute path; undefined for a project with no tsconfig (TypeScript 7.1). */
  readonly configFileName?: string | undefined;
  /** The project's program: its source files. */
  readonly program: {
    getSourceFileNames(): Promise<readonly string[]>;
    getSourceFile(fileName: string): Promise<TsSourceFile | undefined>;
  };
  /** The project's type checker. */
  readonly checker: TsChecker;
}`,doc:"A TypeScript project opened from a tsconfig.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L95",from:["fia/check"],category:"Types"},{name:"TsSnapshot",kind:"interface",signature:`interface TsSnapshot {
  /** The projects in the snapshot. */
  getProjects(): readonly TsProject[];
  /** Release the snapshot; check() does once it has read it. */
  dispose(): Promise<void>;
}`,doc:"A snapshot of the projects a TypeScript API has open.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L108",from:["fia/check"],category:"Types"},{name:"TsSourceFile",kind:"interface",signature:`interface TsSourceFile extends TsNode {
  /** The file's absolute path. */
  readonly fileName: string;
  /** Whether it is a \`.d.ts\` file. */
  readonly isDeclarationFile: boolean;
  /** A 0-based line and column for a position in the file. */
  getLineAndCharacterOfPosition(position: number): { readonly line: number; readonly character: number };
}`,doc:"A parsed source file from the TypeScript compiler API.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L57",from:["fia/check"],category:"Types"},{name:"TsSymbol",kind:"interface",signature:`interface TsSymbol {
  /** The symbol's name. */
  readonly name: string;
  /** Where it is declared. */
  readonly declarations: readonly { readonly path: string }[];
  /** The symbol it is a member of, e.g. \`Array\` for \`map\`. */
  getParent(): Promise<TsSymbol | undefined>;
}`,doc:"A symbol from the TypeScript compiler API.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L67",from:["fia/check"],category:"Types"},{name:"TsSyntaxKind",kind:"type",signature:`type TsSyntaxKind = Readonly<
  Record<
    | "Identifier" | "PropertyAccessExpression" | "CallExpression" | "BinaryExpression"
    | "PrefixUnaryExpression" | "PostfixUnaryExpression" | "ArrowFunction" | "FunctionExpression"
    | "FunctionDeclaration" | "MethodDeclaration" | "Constructor" | "GetAccessor" | "SetAccessor"
    | "PropertyDeclaration" | "EqualsToken" | "FirstCompoundAssignment" | "LastCompoundAssignment"
    | "PlusPlusToken" | "MinusMinusToken" | "DeleteExpression" | "ElementAccessExpression" | "StringLiteral"
    | "ForStatement" | "ForInStatement" | "ForOfStatement" | "WhileStatement" | "DoStatement"
    | "VariableDeclaration" | "Parameter" | "BindingElement" | "Block" | "IfStatement"
    | "SwitchStatement" | "TryStatement" | "ConditionalExpression" | "BreakStatement"
    | "ContinueStatement" | "ReturnStatement" | "ThrowStatement" | "AmpersandAmpersandToken"
    | "BarBarToken" | "QuestionQuestionToken" | "AmpersandAmpersandEqualsToken" | "BarBarEqualsToken"
    | "QuestionQuestionEqualsToken",
    number
  >
>;`,doc:"The members of TypeScript's `SyntaxKind` enum that check() reads.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L131",from:["fia/check"],category:"Types"},{name:"TsType",kind:"interface",signature:`interface TsType {
  /** The type's id, unique within a snapshot. */
  readonly id: number;
  /** The symbol of the class, interface or alias the type comes from. */
  getSymbol(): Promise<TsSymbol | undefined>;
  /** The symbol of the type alias the type was written with, e.g. \`ReactiveStore\`. */
  getAliasSymbol(): Promise<TsSymbol | undefined>;
}`,doc:"A type from the TypeScript compiler API.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/check/check.ts#L77",from:["fia/check"],category:"Types"},{name:"TypedEvent",kind:"type",signature:"type TypedEvent<E, Ev extends Event = Event> = Ev & {\n    readonly currentTarget: E;\n    /**\n     * On childless elements (input, textarea, img) `target` is the element\n     * itself — `e.target.value` is sound. Everywhere else the target may be\n     * any descendant, so it is `Element`; narrow with `instanceof`.\n     */\n    readonly target: E extends NarrowableTarget ? EventTarget & E : Element;\n};",doc:"The event an element's `on*` handler receives: the DOM event `Ev` with\n`currentTarget` typed as the element `E` itself, so handlers read\n`e.currentTarget.value` without a cast.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/attributes/html-attributes.ts#L345",from:["fia","fia/elements"],category:"Types"},{name:"u",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"ul",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"untrack",kind:"function",signature:"function untrack<T>(fn: () => T): T;",doc:"Run `fn` without tracking any reactive reads: inside an effect or computed,\nsignals read in `fn` don't become dependencies.",params:[],returns:"",examples:["$e(() => {\n  // Re-runs when `query` changes, not when `settings` does\n  search(query.value, untrack(() => settings.value));\n});"],deprecated:null,source:"src/core/reactivity/reactivity.ts#L416",from:["fia","fia/signals","fia/elements","fia/control"],category:"Reactivity"},{name:"use",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"useContext",kind:"function",signature:"function useContext<T>(context: ContextKey<T>): T;",doc:`Read the nearest value \`provide\`d for \`context\`, or its default. Throws
E005 when nothing provides it and it has no default.

Call it while rendering (in a component's body or a children callback),
not later in an event handler, timer or computed: those run outside the
component tree. Read it once and keep the value.`,params:[],returns:"",examples:[`function Avatar() {
  const user = useContext(UserContext); // User, never undefined
  return img({ src: user.avatarUrl, alt: user.name });
}`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L389",from:["fia","fia/signals"],category:"Reactivity"},{name:"var_",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"video",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"view",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia/svg"],category:"SVG elements"},{name:"VoidElementFactory",kind:"interface",signature:`interface VoidElementFactory<K extends keyof HTMLElementTagNameMap> {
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
}`,doc:'Factory function for void elements (no children).\n\nUses the same smart-props typing as `ElementFactory`: literal props are\ncaptured (`const P`), excess keys are rejected, event handlers are\ncontextually typed with the concrete element, and the returned element\nreflects the narrowed props.\n\nThe `P extends LooseElementProps<K>` constraint (unlike the rich factories)\nis what enforces discriminated-union checking for elements like `input` —\ne.g. `input({ type: "checkbox", checked: true })` narrows to the checkbox\nvariant, while `input({ type: "email", value: 123 })` is rejected.',params:[],returns:"",examples:[],deprecated:null,source:"src/core/elements/VoidElementFactory.ts#L24",from:["fia","fia/elements"],category:"Types"},{name:"wbr",kind:"element",signature:"",doc:"",params:[],returns:"",examples:[],deprecated:null,source:"",from:["fia","fia/elements"],category:"HTML elements"},{name:"WcagLevel",kind:"type",signature:'type WcagLevel = "A" | "AA" | "AAA";',doc:"A WCAG conformance level.",params:[],returns:"",examples:[],deprecated:null,source:"src/core/a11y/audit.ts#L20",from:["fia/a11y"],category:"Types"},{name:"WritableSignal",kind:"interface",signature:`interface WritableSignal<T> extends Signal<T> {
  /** Call with a value to update the signal. */
  (newValue: Widen<T>): void;
  /** Get: returns readable type (mutable arrays, literal primitives). Set: accepts widened type. */
  get value(): Readable<T>;
  set value(v: Widen<T>);
}`,doc:"A writable reactive signal for primitives.\n\nCreate with `$(Mut(initialValue))`, where the initial value is a primitive\n(string, number, boolean, null or undefined); `$(value)` alone is read-only.\nWrite by setting `.value` or by calling the signal with a new value.",params:[],returns:"",examples:[`const name = $(Mut("Ada"));
name.value = "Grace"; // update via .value
name("Hedy");         // or call with the new value
name.value;           // "Hedy"`],deprecated:null,source:"src/core/reactivity/reactivity.ts#L879",from:["fia","fia/signals","fia/elements","fia/control"],category:"Types"}],demos:{counter:`import { $, Mut, button, div, p } from "fia";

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
`}},{repo:ye,version:Ge}=se,Xe=Ta(Ze,{api:Sa(se.api,ye)}),Qe=new Map(Xe.map((e)=>[e.slug,e])),Ma=Xe.flatMap((e)=>{let t=xa(e.slug,e.title,e.blocks);return e.slug==="api"?t.map((n)=>n.kind==="section"?{...n,kind:"api"}:n):t});function Aa(e){if(!e||e==="docs")return"#/introduction";for(let n of Xe)if(n.headings.some((a)=>a.id===e))return`#/${n.slug}#${e}`;let t=e.replace(/^(control-flow|match)-/,"");for(let n of Xe)if(n.headings.some((a)=>a.id===t))return`#/${n.slug}#${t}`;return null}function Ea(e){let t=ba[e],n=se.demos[e];return m({class:"demo"},()=>{if(m({class:"demo-head"},()=>{v({class:"demo-dot"}),v("Live result")}),m({class:"demo-preview"},()=>{if(t)t();else w(`Unknown demo "${e}".`)}),n)be(n,"ts",`demos/${e}.ts`)})}var yr={note:"Note",tip:"Tip",important:"Important",warning:"Warning",caution:"Caution"};function Dt(e,t){return e.map((n)=>{switch(n.type){case"text":return document.createTextNode(n.text);case"code":{let a=document.createElement("code");return a.textContent=n.text,a}case"strong":case"em":{let a=document.createElement(n.type);return a.append(...Dt(n.children,t)),a}case"link":{let a=document.createElement("a"),o=fa(n.href,t);if(o.kind==="external")a.href=o.href,a.target="_blank",a.rel="noopener noreferrer",a.className="external";else a.href=o.route;return a.append(...Dt(n.children,t)),a}}})}function Pe(e,t,n){e.append(...Dt(Ve(t),n))}function vr(e,t,n,a){let o=(r)=>{if(Pe(r,t,a),e>1)C({class:"anchor",href:`#/${a}#${n}`,ariaLabel:"Link to this section",textContent:"#"})};if(e===1)G({id:n,class:"page-title"},o);else if(e===2)Ae({id:n},o);else if(e===3)Ee({id:n},o);else fn({id:n},o)}function ve(e,t,n=!1){for(let a of e)switch(a.type){case"heading":vr(a.level,a.text,a.id,t);break;case"paragraph":if(n)m({class:"tight"},(o)=>Pe(o,a.text,t));else w((o)=>Pe(o,a.text,t));break;case"code":be(a.code,a.lang,/title="([^"]+)"/.exec(a.meta)?.[1]);break;case"list":{let o=()=>{for(let r of a.items)W(()=>ve(r,t,r.length===1||r.every((s)=>s.type!=="paragraph"||s===r[0])))};if(a.ordered)Tn({start:a.start},o);else D(o);break}case"quote":if(a.callout){let o=a.callout;m({class:`callout callout-${o}`,role:"note"},()=>{w({class:"callout-title",textContent:yr[o]}),ve(a.blocks,t)})}else yn(()=>ve(a.blocks,t));break;case"table":m({class:"table-wrap"},()=>{Mn(()=>{En(()=>kt(()=>a.head.forEach((o,r)=>xn({style:{textAlign:a.align[r]||"left"}},(s)=>Pe(s,o,t))))),An(()=>{for(let o of a.rows)kt(()=>o.forEach((r,s)=>Sn({style:{textAlign:a.align[s]||"left"}},(i)=>Pe(i,r,t))))})})});break;case"hr":kn();break;case"demo":Ea(a.name);break}}var wr=()=>{try{return decodeURIComponent(location.hash)}catch{return location.hash}},Ca=()=>{let e=wr();if(!e.startsWith("#/"))return{slug:"",anchor:e.slice(1)};let[t="",n=""]=e.slice(2).split("#");return{slug:t.replace(/\/$/,""),anchor:n}},Nt=d(S(location.hash)),ie=d(()=>(Nt.value,Ca()));function Va(){let e=location.hash&&!location.hash.startsWith("#/")?Aa(location.hash.slice(1)):null;if(e)history.replaceState(null,"",e);Nt.value=location.hash,window.addEventListener("hashchange",()=>Nt.value=location.hash),document.addEventListener("click",(t)=>{let n=t.target instanceof Element?t.target.closest("a[href^='#']"):null;if(!n||n.getAttribute("href")!==location.hash)return;let{anchor:a}=Ca(),o=a?document.getElementById(a):null;if(o)o.scrollIntoView();else window.scrollTo(0,0)})}var he;function Ot(){if(!he||he.open)return;he.showModal(),he.querySelector("input")?.select()}function Ga(){document.addEventListener("keydown",(e)=>{let t=e.target instanceof HTMLElement&&e.target.closest("input, textarea, [contenteditable]");if(e.key==="k"&&(e.metaKey||e.ctrlKey)||e.key==="/"&&!t)e.preventDefault(),Ot()})}function Pa(){let e=d(S("")),t=d(S(0)),n=d(()=>ka(Ma,e.value)),a=(r)=>{he?.close(),location.hash=r},o=Cn({class:"search",ariaLabel:"Search the docs"},()=>{m({class:"search-box"},()=>{_("search"),F({type:"search",placeholder:"Search the docs",ariaLabel:"Search the docs",autocomplete:"off",spellcheck:!1,value:e,oninput:(r)=>{e.value=r.currentTarget.value,t.value=0},onkeydown:(r)=>{let s=n.value.length;if(r.key==="ArrowDown"&&s)r.preventDefault(),t.value=(t.value+1)%s;else if(r.key==="ArrowUp"&&s)r.preventDefault(),t.value=(t.value-1+s)%s;else if(r.key==="Enter"){let i=n.value[t.value];if(!i)return;r.preventDefault(),a(i.doc.href)}}}),ue("Esc")}),m({class:"search-results",role:"listbox",ariaLabel:"Search results"},()=>{U(n,(r,s)=>{m({role:"option",ariaSelected:d(()=>t.value===s?"true":"false")},()=>{C({href:r.doc.href,class:d(()=>t.value===s?"hit active":"hit"),onclick:()=>he?.close(),onmouseenter:()=>t.value=s},()=>{if(v({class:"hit-page",textContent:r.doc.kind==="api"?"API":r.doc.pageTitle}),v({class:"hit-title",textContent:r.doc.heading}),r.snippet){let[i,c,l]=r.snippet;v({class:"hit-snippet"},(h)=>{let b=document.createElement("mark");b.textContent=c,h.append(i,b,l)})}})})})}),j(()=>e.value.trim()!==""&&n.value.length===0,()=>{w({class:"search-empty",textContent:d(()=>`No results for “${e.value.trim()}”.`)})}),j(()=>e.value.trim()==="",()=>{w({class:"search-empty",textContent:"Search guides, the tutorial and the API reference."})}),m({class:"search-foot"},()=>{v(()=>{ue("↑"),ue("↓"),v(" to move")}),v(()=>{ue("↵"),v(" to open")})})});return o.addEventListener("click",(r)=>{if(r.target===o)o.close()}),he=o,o}var Fa="fia-theme",Sr=()=>{try{return localStorage.getItem(Fa)}catch{return null}},xr=()=>{let e=Sr();if(e==="light"||e==="dark")return e;return matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"},pe=d(S(xr()));function $a(){Z(()=>{document.documentElement.dataset.theme=pe.value})}function Ia(){pe.value=pe.value==="dark"?"light":"dark";try{localStorage.setItem(Fa,pe.value)}catch{}}var we=d(S(!1));function La(){return bn({class:"topbar"},()=>{m({class:"topbar-inner"},()=>{x({class:"icon-btn menu-btn",ariaLabel:"Toggle navigation",ariaExpanded:d(()=>we.value?"true":"false"),onclick:()=>we.value=!we.value},()=>{_("menu")}),C({class:"brand",href:"#/"},()=>{mn({src:"assets/logo.svg",alt:"",width:26,height:26}),v({class:"brand-name",textContent:"fia"}),v({class:"version",textContent:`v${Ge}`})}),ze({class:"topnav",ariaLabel:"Main"},()=>{let e=(t,n,a)=>C({href:n,textContent:t,class:d(()=>a(ie.value.slug)?"active":"")});e("Docs","#/introduction",(t)=>t!==""&&!t.startsWith("tutorial")&&t!=="api"),e("Tutorial","#/tutorial/1-first-app",(t)=>t.startsWith("tutorial")),e("API","#/api",(t)=>t==="api")}),m({class:"topbar-actions"},()=>{x({class:"search-trigger",ariaLabel:"Search the docs",onclick:Ot},()=>{_("search",16),v({class:"search-trigger-label",textContent:"Search"}),ue({class:"search-trigger-kbd",textContent:navigator.platform.startsWith("Mac")?"⌘K":"Ctrl K"})}),C({class:"icon-btn",href:ye,target:"_blank",rel:"noopener noreferrer",ariaLabel:"Fia on GitHub"},()=>{_("github")}),x({class:"icon-btn",ariaLabel:d(()=>pe.value==="dark"?"Switch to light theme":"Switch to dark theme"),onclick:Ia},(e)=>{Z(()=>{e.replaceChildren(_(pe.value==="dark"?"sun":"moon"))})})})})})}function kr(){return ze({class:"sidebar",ariaLabel:"Documentation"},()=>{for(let e of Ze)m({class:"sidebar-section"},()=>{w({class:"sidebar-title",textContent:e.title}),D(()=>{for(let t of e.pages){let n=Qe.get(t.slug);if(!n)continue;W(()=>{C({href:`#/${n.slug}`,textContent:n.title.replace(/^\d+\.\s*/,""),class:d(()=>ie.value.slug===n.slug?"active":""),ariaCurrent:d(()=>ie.value.slug===n.slug?"page":void 0),onclick:()=>{we.value=!1}})})}})})})}function Tr(e){let t=e.headings.filter((r)=>r.level<=3),n=t[0];if(!n||t.length<2)return;let a=d(S(n.id));gn({class:"outline",ariaLabel:"On this page"},()=>{w({class:"outline-title",textContent:"On this page"}),D(()=>{for(let r of t)W({class:r.level===3?"sub":""},()=>{C({href:`#/${e.slug}#${r.id}`,textContent:r.text,class:d(()=>a.value===r.id?"active":"")})})})});let o=()=>{let r=n.id;for(let s of t){let i=document.getElementById(s.id);if(i&&i.getBoundingClientRect().top<window.innerHeight*.25)r=s.id}a.value=r};window.addEventListener("scroll",o,{passive:!0}),N(()=>window.removeEventListener("scroll",o))}function Mr(e){if(!e.prev&&!e.next)return;ze({class:"pager",ariaLabel:"Previous and next page"},()=>{if(e.prev){let t=e.prev;C({class:"pager-link prev",href:`#/${t.slug}`},()=>{v({class:"pager-label",textContent:"Previous"}),v({class:"pager-title",textContent:t.title})})}else v();if(e.next){let t=e.next;C({class:"pager-link next",href:`#/${t.slug}`},()=>{v({class:"pager-label",textContent:"Next"}),v({class:"pager-title",textContent:t.title})})}})}function Ar(e){let t=Qe.get(e);qe({class:"docs-main"},()=>{if(!t){St({class:"prose"},()=>{w({class:"eyebrow",textContent:"404"}),ve([{type:"heading",level:1,text:"Page not found",id:"not-found"},{type:"paragraph",text:"That page doesn't exist (any more). Try [the introduction](#/introduction) or search with Ctrl K."}],"")});return}St({class:"prose"},()=>{w({class:"eyebrow",textContent:t.section}),ve(t.blocks,t.slug),Mr(t),xt({class:"page-meta"},()=>{let n=t.file?`${ye}/edit/main/${t.file}`:`${ye}/tree/main/src/core`;C({href:n,target:"_blank",rel:"noopener noreferrer"},()=>{_("edit",14),v(t.file?"Edit this page on GitHub":"Generated from the JSDoc in src/core")})})}),Tr(t)})}function Ra(){return m({class:"docs"},()=>{m({class:"scrim",onclick:()=>{we.value=!1}}),kr(),U(()=>[ie.value.slug],(e)=>Ar(e))})}function et(){return xt({class:"site-footer"},()=>{m({class:"site-footer-inner"},()=>{v(`Fia v${Ge} · MIT licensed · This site is built with Fia.`),m({class:"site-footer-links"},()=>{C({href:ye,target:"_blank",rel:"noopener noreferrer",textContent:"GitHub"}),C({href:"https://jsr.io/@fia/core",target:"_blank",rel:"noopener noreferrer",textContent:"JSR"}),C({href:"llms.txt",textContent:"llms.txt"})})})})}function Wa(e=we){Z(()=>{let{slug:t,anchor:n}=ie.value;e.value=!1;let a=Qe.get(t);document.title=t===""?"Fia · Reactive UI in plain TypeScript":`${a?.title??"Not found"} · Fia`,requestAnimationFrame(()=>{let o=n?document.getElementById(n):null;if(o)o.scrollIntoView();else window.scrollTo(0,0)})}),Z(()=>{document.body.classList.toggle("nav-open",e.value)})}var Da=(e)=>{let t=se.sizes.find((n)=>n.name===e);return t?`${(t.gzip/1024).toFixed(1)} KB`:""},Na=[{label:"Deno",command:"deno add jsr:@fia/core"},{label:"Bun",command:"bunx jsr add @fia/core"},{label:"npm",command:"npx jsr add @fia/core"},{label:"pnpm",command:"pnpm dlx jsr add @fia/core"}];function Er(){let e=d(S(Na[0].command));return m({class:"install"},()=>{m({class:"install-tabs",role:"tablist",ariaLabel:"Package manager"},()=>{Na.forEach((t)=>{x({type:"button",role:"tab",textContent:t.label,ariaSelected:d(()=>e.value===t.command?"true":"false"),class:d(()=>e.value===t.command?"active":""),onclick:()=>{e.value=t.command}})})}),m({class:"install-line"},()=>{v({class:"prompt",textContent:"$"}),wn(e),Vt(()=>e.value)})})}var Cr=[{title:"Fine-grained signals",body:"`$()` creates signals, computed values and stores. When state changes, only the text node or attribute that reads it updates."},{title:"Immutable by default",body:"State is read-only until you opt in with `Mut` or by naming mutable keys. Enforced by the types and at runtime."},{title:"A typed DOM",body:"Elements, attributes, ARIA, CSS values and events are all typed. In a handler, `e.currentTarget` is the element you're on."},{title:"Exhaustive matching",body:"`Match` renders by union member, string, number or range. Forgetting a case is a compile error."},{title:"Small and dependency-free",body:`About ${Da("full")} gzipped for everything, ${Da("signals-only")} for signals alone. Size budgets are checked in CI.`},{title:"Just functions",body:"No JSX, no virtual DOM, no compiler. Components are functions, conditions are `if`, lists are `for` until they need to react."}],Vr=[{title:"Tutorial",body:"Build a small task app in six steps.",href:"#/tutorial/1-first-app"},{title:"Guides",body:"Elements, reactivity, stores, control flow and components.",href:"#/guide/elements"},{title:"Best practices",body:"Conventions that keep Fia apps fast, typed and leak-free.",href:"#/best-practices"},{title:"API reference",body:"Every export, generated from the source.",href:"#/api"}];function Gr(e,t){e.split(/(`[^`]+`)/).forEach((n)=>{if(n.startsWith("`")){let a=document.createElement("code");a.textContent=n.slice(1,-1),t.append(a)}else t.append(n)})}function Oa(){return qe({class:"home"},()=>{te({class:"hero"},()=>{C({class:"pill",href:"#/introduction"},()=>{v({class:"pill-tag",textContent:`v${Ge}`}),v("Under active development: APIs may change")}),G("Reactive UI in plain TypeScript"),w({class:"lead",textContent:"Fia is a small library of fine-grained signals and typed element functions. No JSX, no virtual DOM, no compiler and no dependencies."}),m({class:"hero-actions"},()=>{C({class:"btn primary",href:"#/tutorial/1-first-app"},()=>{v("Start the tutorial"),_("arrowRight",16)}),C({class:"btn",href:"#/introduction",textContent:"Read the docs"})}),Er()}),te({class:"showcase"},()=>{m({class:"showcase-code"},()=>{be(se.demos.counter??"","ts","counter.ts")}),m({class:"showcase-result"},()=>{w({class:"showcase-label",textContent:"Result"}),m({class:"demo-preview"},()=>{Ce()}),w({class:"showcase-note",textContent:"Each click updates one text node. Nothing else re-runs: there is no component render."})})}),te({class:"features"},()=>{Ae({class:"section-title",textContent:"Why Fia"}),m({class:"feature-grid"},()=>{for(let e of Cr)m({class:"feature"},()=>{Ee(e.title),w((t)=>Gr(e.body,t))})})}),te({class:"learn"},()=>{Ae({class:"section-title",textContent:"Start learning"}),m({class:"learn-grid"},()=>{for(let e of Vr)C({class:"learn-card",href:e.href},()=>{Ee(()=>{v(e.title),_("arrowRight",16)}),w(e.body)})})}),et()})}$a();Va();var Pr=()=>m({class:"app"},()=>{La(),j(()=>ie.value.slug==="",{then:()=>Oa(),else:()=>{Ra(),et()}}),Pa()});Vn(Pr,"#app");Wa();Ga();
