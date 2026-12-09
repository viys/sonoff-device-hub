// node_modules/@lit/reactive-element/css-tag.js
var e = globalThis, t = e.ShadowRoot && (e.ShadyCSS === void 0 || e.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, n = Symbol(), r = /* @__PURE__ */ new WeakMap(), i = class {
	constructor(e, t, r) {
		if (this._$cssResult$ = !0, r !== n) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, n = this.t;
		if (t && e === void 0) {
			let t = n !== void 0 && n.length === 1;
			t && (e = r.get(n)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), t && r.set(n, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, a = (e) => new i(typeof e == "string" ? e : e + "", void 0, n), o = (e, ...t) => new i(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, n), s = (n, r) => {
	if (t) n.adoptedStyleSheets = r.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let t of r) {
		let r = document.createElement("style"), i = e.litNonce;
		i !== void 0 && r.setAttribute("nonce", i), r.textContent = t.cssText, n.appendChild(r);
	}
}, c = t ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return a(t);
})(e) : e, { is: l, defineProperty: u, getOwnPropertyDescriptor: d, getOwnPropertyNames: ee, getOwnPropertySymbols: te, getPrototypeOf: ne } = Object, f = globalThis, p = f.trustedTypes, re = p ? p.emptyScript : "", ie = f.reactiveElementPolyfillSupport, m = (e, t) => e, h = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? re : null;
				break;
			case Object:
			case Array: e = e == null ? e : JSON.stringify(e);
		}
		return e;
	},
	fromAttribute(e, t) {
		let n = e;
		switch (t) {
			case Boolean:
				n = e !== null;
				break;
			case Number:
				n = e === null ? null : Number(e);
				break;
			case Object:
			case Array: try {
				n = JSON.parse(e);
			} catch {
				n = null;
			}
		}
		return n;
	}
}, g = (e, t) => !l(e, t), _ = {
	attribute: !0,
	type: String,
	converter: h,
	reflect: !1,
	useDefault: !1,
	hasChanged: g
};
Symbol.metadata ??= Symbol("metadata"), f.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var v = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = _) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && u(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = d(this.prototype, e) ?? {
			get() {
				return this[t];
			},
			set(e) {
				this[t] = e;
			}
		};
		return {
			get: r,
			set(t) {
				let a = r?.call(this);
				i?.call(this, t), this.requestUpdate(e, a, n);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(e) {
		return this.elementProperties.get(e) ?? _;
	}
	static _$Ei() {
		if (this.hasOwnProperty(m("elementProperties"))) return;
		let e = ne(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(m("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(m("properties"))) {
			let e = this.properties, t = [...ee(e), ...te(e)];
			for (let n of t) this.createProperty(n, e[n]);
		}
		let e = this[Symbol.metadata];
		if (e !== null) {
			let t = litPropertyMetadata.get(e);
			if (t !== void 0) for (let [e, n] of t) this.elementProperties.set(e, n);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (let [e, t] of this.elementProperties) {
			let n = this._$Eu(e, t);
			n !== void 0 && this._$Eh.set(n, e);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(e) {
		let t = [];
		if (Array.isArray(e)) {
			let n = new Set(e.flat(1 / 0).reverse());
			for (let e of n) t.unshift(c(e));
		} else e !== void 0 && t.push(c(e));
		return t;
	}
	static _$Eu(e, t) {
		let n = t.attribute;
		return !1 === n ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
	}
	constructor() {
		super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
	}
	_$Ev() {
		this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
	}
	addController(e) {
		(this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
	}
	removeController(e) {
		this._$EO?.delete(e);
	}
	_$E_() {
		let e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
		for (let n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
		e.size > 0 && (this._$Ep = e);
	}
	createRenderRoot() {
		let e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return s(e, this.constructor.elementStyles), e;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
	}
	enableUpdating(e) {}
	disconnectedCallback() {
		this._$EO?.forEach((e) => e.hostDisconnected?.());
	}
	attributeChangedCallback(e, t, n) {
		this._$AK(e, n);
	}
	_$ET(e, t) {
		let n = this.constructor.elementProperties.get(e), r = this.constructor._$Eu(e, n);
		if (r !== void 0 && !0 === n.reflect) {
			let i = (n.converter?.toAttribute === void 0 ? h : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? h : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? g)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
			this.C(e, t, n);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(e, t, { useDefault: n, reflect: r, wrapped: i }, a) {
		n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), !0 !== i || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || n || (t = void 0), this._$AL.set(e, t)), !0 === r && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (e) {
			Promise.reject(e);
		}
		let e = this.scheduleUpdate();
		return e != null && await e, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (let [e, t] of this._$Ep) this[e] = t;
				this._$Ep = void 0;
			}
			let e = this.constructor.elementProperties;
			if (e.size > 0) for (let [t, n] of e) {
				let { wrapped: e } = n, r = this[t];
				!0 !== e || this._$AL.has(t) || r === void 0 || this.C(t, void 0, n, r);
			}
		}
		let e = !1, t = this._$AL;
		try {
			e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((e) => e.hostUpdate?.()), this.update(t)) : this._$EM();
		} catch (t) {
			throw e = !1, this._$EM(), t;
		}
		e && this._$AE(t);
	}
	willUpdate(e) {}
	_$AE(e) {
		this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
	}
	_$EM() {
		this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
	}
	get updateComplete() {
		return this.getUpdateComplete();
	}
	getUpdateComplete() {
		return this._$ES;
	}
	shouldUpdate(e) {
		return !0;
	}
	update(e) {
		this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
	}
	updated(e) {}
	firstUpdated(e) {}
};
v.elementStyles = [], v.shadowRootOptions = { mode: "open" }, v[m("elementProperties")] = /* @__PURE__ */ new Map(), v[m("finalized")] = /* @__PURE__ */ new Map(), ie?.({ ReactiveElement: v }), (f.reactiveElementVersions ??= []).push("2.1.2");
// node_modules/lit-html/lit-html.js
var y = globalThis, ae = (e) => e, b = y.trustedTypes, oe = b ? b.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, x = "$lit$", S = `lit$${Math.random().toFixed(9).slice(2)}$`, C = "?" + S, se = `<${C}>`, w = document, T = () => w.createComment(""), E = (e) => e === null || typeof e != "object" && typeof e != "function", D = Array.isArray, ce = (e) => D(e) || typeof e?.[Symbol.iterator] == "function", O = "[ 	\n\f\r]", k = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, A = /-->/g, j = />/g, M = RegExp(`>|${O}(?:([^\\s"'>=/]+)(${O}*=${O}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), le = /'/g, ue = /"/g, N = /^(?:script|style|textarea|title)$/i, P = ((e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}))(1), F = Symbol.for("lit-noChange"), I = Symbol.for("lit-nothing"), L = /* @__PURE__ */ new WeakMap(), R = w.createTreeWalker(w, 129);
function z(e, t) {
	if (!D(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return oe === void 0 ? t : oe.createHTML(t);
}
var de = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = k;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === k ? c[1] === "!--" ? o = A : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = M) : (N.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = M) : o = j : o === M ? c[0] === ">" ? (o = i ?? k, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? M : c[3] === "\"" ? ue : le) : o === ue || o === le ? o = M : o === A || o === j ? o = k : (o = M, i = void 0);
		let d = o === M && e[t + 1].startsWith("/>") ? " " : "";
		a += o === k ? n + se : l >= 0 ? (r.push(s), n.slice(0, l) + x + n.slice(l) + S + d) : n + S + (l === -2 ? t : d);
	}
	return [z(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, B = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = de(t, n);
		if (this.el = e.createElement(l, r), R.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = R.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(x)) {
					let t = u[o++], n = i.getAttribute(e).split(S), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? pe : r[1] === "?" ? me : r[1] === "@" ? he : U
					}), i.removeAttribute(e);
				} else e.startsWith(S) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (N.test(i.tagName)) {
					let e = i.textContent.split(S), t = e.length - 1;
					if (t > 0) {
						i.textContent = b ? b.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], T()), R.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], T());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === C) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(S, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += S.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = w.createElement("template");
		return n.innerHTML = e, n;
	}
};
function V(e, t, n = e, r) {
	if (t === F) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = E(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = V(e, i._$AS(e, t.values), i, r)), t;
}
var fe = class {
	constructor(e, t) {
		this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
	}
	get parentNode() {
		return this._$AM.parentNode;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	u(e) {
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? w).importNode(t, !0);
		R.currentNode = r;
		let i = R.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new H(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new ge(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = R.nextNode(), a++);
		}
		return R.currentNode = w, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, H = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = I, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
	}
	get parentNode() {
		let e = this._$AA.parentNode, t = this._$AM;
		return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(e, t = this) {
		e = V(this, e, t), E(e) ? e === I || e == null || e === "" ? (this._$AH !== I && this._$AR(), this._$AH = I) : e !== this._$AH && e !== F && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? ce(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== I && E(this._$AH) ? this._$AA.nextSibling.data = e : this.T(w.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = B.createElement(z(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new fe(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = L.get(e.strings);
		return t === void 0 && L.set(e.strings, t = new B(e)), t;
	}
	k(t) {
		D(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(T()), this.O(T()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = ae(e).nextSibling;
			ae(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, U = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = I, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = I;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = V(this, e, t, 0), a = !E(e) || e !== this._$AH && e !== F, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = V(this, r[n + o], t, o), s === F && (s = this._$AH[o]), a ||= !E(s) || s !== this._$AH[o], s === I ? e = I : e !== I && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === I ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, pe = class extends U {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === I ? void 0 : e;
	}
}, me = class extends U {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== I);
	}
}, he = class extends U {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = V(this, e, t, 0) ?? I) === F) return;
		let n = this._$AH, r = e === I && n !== I || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== I && (n === I || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, ge = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		V(this, e);
	}
};
(0, y.litHtmlPolyfillSupport)?.(B, H), (y.litHtmlVersions ??= []).push("3.3.3");
var _e = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new H(t.insertBefore(T(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, W = globalThis, G = class extends v {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = _e(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return F;
	}
};
G._$litElement$ = !0, G.finalized = !0, W.litElementHydrateSupport?.({ LitElement: G }), (0, W.litElementPolyfillSupport)?.({ LitElement: G }), (W.litElementVersions ??= []).push("4.2.2");
// src/api.ts
function K(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function q(e) {
	return Array.isArray(e) && e.every((e) => typeof e == "string");
}
function ve(e) {
	return K(e) && (e.entity === null || typeof e.entity == "string" && /^climate\.[a-z0-9_]+$/.test(e.entity)) && Array.isArray(e.items) && e.items.every((e) => K(e) && [
		"id",
		"title",
		"element",
		"author",
		"repository"
	].every((t) => typeof e[t] == "string") && (e.source === "extensions" || e.source === "github_release") && [
		"available",
		"installed",
		"external",
		"yaml_pending",
		"conflict"
	].includes(String(e.state)) && ["candidate_tag", "installed_tag"].every((t) => e[t] === null || typeof e[t] == "string") && (e.candidate_digest === null || typeof e.candidate_digest == "string" && /^[a-f0-9]{64}$/.test(e.candidate_digest)) && (e.candidate_key === void 0 || e.candidate_key === null || typeof e.candidate_key == "string" && /^[a-f0-9]{64}$/.test(e.candidate_key)) && (e.installable === void 0 || typeof e.installable == "boolean") && ["resource_url", "previous_url"].every((t) => e[t] === null || typeof e[t] == "string" && e[t].startsWith("/sonoff_device_hub_cards/")) && typeof e.owned == "boolean" && typeof e.withdrawn == "boolean");
}
function ye(e) {
	return K(e) && e.api_version === 1 && e.readiness === "ready" && typeof e.app_version == "string" && q(e.capabilities) && [
		"status",
		"catalog",
		"discovery",
		"diagnostics"
	].every((t) => e.capabilities.includes(t));
}
function J(e) {
	if (!K(e)) return !1;
	let t = e.quirk, n = /^\d+\.\d+\.\d+$/;
	return t === null || K(t) && typeof t.extension_id == "string" && (t.available_version === null || typeof t.available_version == "string" && n.test(t.available_version)) && typeof t.legacy_installed == "boolean" && typeof t.update_available == "boolean" && typeof t.device_id == "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(t.device_id) && typeof t.device_model == "string" && t.device_model.length > 0 && (t.installed_version === null || typeof t.installed_version == "string" && n.test(t.installed_version)) && [
		"idle",
		"restart_required",
		"rollback_restart_required",
		"recovery_required",
		"busy"
	].includes(String(t.state)) && (t.operation_id === null || typeof t.operation_id == "string" && /^[a-f0-9]{32}$/.test(t.operation_id)) && (t.pending_action === null || [
		"install",
		"update",
		"remove"
	].includes(String(t.pending_action)));
}
function be(e) {
	return K(e) && typeof e.plan_id == "string" && /^[a-f0-9]{32}$/.test(e.plan_id) && [
		"install",
		"update",
		"remove"
	].includes(String(e.action)) && typeof e.version == "string" && /^\d+\.\d+\.\d+$/.test(e.version) && typeof e.sha256 == "string" && /^[a-f0-9]{64}$/.test(e.sha256) && e.restart_required === !0 && (e.backup === null || K(e.backup) && typeof e.backup.source == "string" && /^[^/\\\r\n]+\.py$/.test(e.backup.source) && typeof e.backup.destination == "string" && /^[^/\\\r\n]+\.back$/.test(e.backup.destination));
}
function Y(e) {
	return K(e) && (e.revision === null || Number.isSafeInteger(e.revision)) && (e.local_preview === void 0 || typeof e.local_preview == "boolean") && [
		"fresh",
		"stale",
		"missing"
	].includes(String(e.freshness)) && [
		"idle",
		"refreshing",
		"updated",
		"unchanged",
		"error",
		"rate_limited"
	].includes(String(e.outcome)) && (e.safe_error === null || typeof e.safe_error == "string") && [e.last_checked_at, e.generated_at].every((e) => e === null || typeof e == "string" && Number.isFinite(Date.parse(e)));
}
function xe(e) {
	return K(e) && typeof e.id == "string" && typeof e.name == "string" && (e.model === null || typeof e.model == "string") && (e.integration === "zha" || e.integration === "mqtt") && [
		"compatible",
		"incompatible",
		"unknown"
	].includes(String(e.state)) && q(e.reasons) && Number.isSafeInteger(e.compatible_count) && Number(e.compatible_count) >= 0 && (e.update_available === void 0 || typeof e.update_available == "boolean");
}
function Se(e) {
	return K(e) && typeof e.id == "string" && typeof e.manufacturer == "string" && typeof e.model == "string" && Array.isArray(e.integrations) && e.integrations.every((e) => e === "zha" || e === "mqtt") && [
		"blueprint_count",
		"quirk_count",
		"card_count",
		"extension_count",
		"matched_count"
	].every((t) => Number.isSafeInteger(e[t]) && Number(e[t]) >= 0) && q(e.matched_device_ids) && (e.update_available === void 0 || typeof e.update_available == "boolean");
}
function Ce(e) {
	return K(e) && typeof e.id == "string" && typeof e.manufacturer == "string" && typeof e.model == "string" && Array.isArray(e.integrations) && e.integrations.every((e) => e === "zha" || e === "mqtt") && Array.isArray(e.blueprints) && e.blueprints.every((e) => K(e) && typeof e.id == "string" && typeof e.name == "string" && typeof e.source_path == "string" && typeof e.test_only == "boolean") && Array.isArray(e.quirks) && e.quirks.every((e) => K(e) && typeof e.id == "string" && typeof e.quirk_path == "string") && Array.isArray(e.dashboard) && e.dashboard.every((e) => K(e) && typeof e.id == "string" && typeof e.title == "string" && Array.isArray(e.integrations) && e.integrations.every((e) => e === "zha" || e === "mqtt") && (e.source === "extensions" || e.source === "github_release"));
}
function we(e) {
	return K(e) && typeof e.id == "string" && typeof e.name == "string" && typeof e.publisher == "string" && (e.license === void 0 || e.license === null || typeof e.license == "string") && typeof e.repository == "string" && typeof e.test_only == "boolean" && q(e.models) && K(e.selection) && [
		"available",
		"unavailable",
		"unknown",
		"revoked"
	].includes(String(e.selection.state)) && (e.selection.version === null || typeof e.selection.version == "string");
}
function X(e) {
	let t = /^\d+\.\d+\.\d+$/;
	return K(e) && typeof e.imported == "boolean" && (e.path === null || typeof e.path == "string") && (e.source_url === null || typeof e.source_url == "string") && (e.installed_version === null || typeof e.installed_version == "string" && t.test(e.installed_version)) && (e.available_version === null || typeof e.available_version == "string" && t.test(e.available_version)) && typeof e.update_available == "boolean" && typeof e.remove_in_settings == "boolean";
}
function Te(e) {
	return K(e) && typeof e.plan_id == "string" && /^[a-f0-9]{32}$/.test(e.plan_id) && [
		"install",
		"update",
		"restore",
		"remove"
	].includes(String(e.action)) && (e.version === null || typeof e.version == "string" && /^\d+\.\d+\.\d+$/.test(e.version));
}
function Ee(e) {
	return K(e) && typeof e.state == "string" && [
		"succeeded",
		"failed",
		"recovery_required"
	].includes(e.state) && (e.error === null || typeof e.error == "string");
}
function De(e) {
	return K(e) && Array.isArray(e.items) && e.items.length <= 33 && e.items.every((e) => K(e) && typeof e.extension_id == "string" && (e.imported === void 0 || typeof e.imported == "boolean"));
}
function Z(e) {
	return K(e) && typeof e.code == "string" ? e.code : void 0;
}
function Oe(e) {
	window.history.pushState(null, "", e), window.dispatchEvent(new CustomEvent("location-changed", {
		detail: { replace: !1 },
		bubbles: !0,
		composed: !0
	}));
}
function ke(e) {
	Oe(`/config/blueprint/dashboard/import?blueprint_url=${encodeURIComponent(e)}`);
}
async function Q(e, t, n, r = {}) {
	let i = await e.callWS({
		type: "sonoff_device_hub/" + t,
		...r
	});
	if (!n(i)) throw Error("format");
	return i;
}
async function $(e, t, n, r = {}) {
	for (let i = 0; i < 2; i += 1) {
		let a = [], o = /* @__PURE__ */ new Set(), s = null, c;
		try {
			do {
				let i = await Q(e, t, (e) => K(e) && Array.isArray(e.items) && e.items.length <= 100 && e.items.every(n) && (e.next_cursor === null || typeof e.next_cursor == "string") && typeof e.inventory_revision == "string" && (e.catalog_revision === null || Number.isSafeInteger(e.catalog_revision)), {
					...r,
					limit: 100,
					...s ? { cursor: s } : {}
				}), l = JSON.stringify([i.inventory_revision, i.catalog_revision]);
				if (c !== void 0 && c !== l) throw { code: "stale_cursor" };
				if (c = l, s = i.next_cursor, s !== null) {
					if (!i.items.length || o.has(s) || o.size >= 100) throw Error("format");
					o.add(s);
				}
				a.push(...i.items);
			} while (s);
			return a;
		} catch (e) {
			if (i !== 0 || Z(e) !== "stale_cursor") throw e;
		}
	}
	throw Error("format");
}
// src/strings.ts
var Ae = {
	devices: "My Devices",
	supported: "Supported",
	blueprints: "Blueprints",
	title: "SONOFF Device Hub",
	backToDevices: "My Devices",
	backToSupported: "Supported",
	deviceSummary: "devices",
	supportedSummary: "models",
	inHome: "In home",
	noSupported: "No catalog models available.",
	updatesSummary: "updates available",
	quirks: "ZHA Quirks",
	quirkInstall: "Install",
	quirkUpdate: "Update",
	quirkRemove: "Uninstall",
	quirkInstallFor: "Install the ZHA Quirk for",
	quirkRemoveFor: "Uninstall the ZHA Quirk for",
	quirkBackup: "Back up",
	quirkRecovery: "An interrupted Quirk change could not finish. Retry Install or Uninstall.",
	quirkBusy: "A different administrator or Quirk has a pending change.",
	quirkFailed: "The Quirk operation could not be completed.",
	quirkConflict: "An existing ZHA Quirk conflicts with this model and cannot be safely backed up.",
	quirkRestartRequired: "Custom quirks path was added to configuration.yaml. Restart Home Assistant, then Install again.",
	quirkConfigUnavailable: "Could not update configuration.yaml for ZHA custom quirks. Add custom_quirks_path under zha manually.",
	quirkNotInstalled: "Not installed",
	quirkInstalled: "Installed",
	quirkLegacy: "This older installation can be uninstalled.",
	loading: "Loading Device Hub…",
	reconnecting: "Reconnecting to Home Assistant…",
	error: "Unable to load Device Hub data.",
	retry: "Retry",
	moreActions: "More actions",
	download: "Download diagnostics",
	downloadError: "Unable to download diagnostics.",
	refresh: "Refresh catalog",
	refreshing: "Refreshing catalog…",
	refreshError: "Catalog refresh failed. Last verified data, when available, is still shown.",
	rateLimit: "Wait a moment before refreshing again.",
	fresh: "Catalog up to date",
	stale: "Cached catalog · stale",
	missing: "No verified catalog",
	freshnessError: "Catalog could not be refreshed.",
	lastChecked: "Last checked",
	generated: "Catalog generated",
	revision: "Revision",
	notAvailable: "Unavailable",
	deviceSearch: "Search devices…",
	noDevices: "No eligible SONOFF devices found.",
	noSearch: "No results for this search.",
	unknown: "Unknown",
	available: "Available",
	model: "Model",
	integration: "Integration",
	extensionCount: "extensions",
	updateAvailable: "Update available",
	synthetic: "Synthetic test metadata",
	installed: "Imported",
	approve: "Confirm",
	cancel: "Cancel",
	import: "Import",
	blueprintInstall: "Import",
	blueprintReimport: "Update",
	blueprintRemove: "Delete",
	blueprintNotImported: "Not imported",
	versionTransition: "version transition",
	updateInSettings: "Already imported. Update or remove it in Settings → Automations & Scenes → Blueprints.",
	removeInSettings: "Remove this blueprint in Home Assistant Blueprint settings.",
	blueprintFailed: "The blueprint operation could not be completed.",
	blueprintImportFailed: "The blueprint could not be opened for import.",
	blueprintInUse: "This blueprint is used by one or more automations. Remove those automations first.",
	blueprintStale: "The catalog must be verified online before this blueprint change.",
	dashboardCards: "Dashboard cards",
	installedCards: "Manage installed cards",
	noCards: "No cards installed by Hub.",
	cardFailed: "The card operation could not be completed.",
	cardExternal: "This card is already managed outside Hub.",
	cardConflict: "Dashboard resource or file ownership changed. Check Dashboard Resources.",
	cardWithdrawn: "This installed digest is blocked in the Extensions catalog.",
	cardYamlAdd: "Add this module under lovelace.resources and reload Dashboard resources.",
	cardYamlRemove: "Remove this resource from YAML and reload Dashboard resources.",
	cardCommunity: "Community contribution",
	cardContribute: "Contribution repository",
	cardSetup: "Reload the browser, then add this card on a Dashboard.",
	cardSetupDocs: "How to add cards"
}, je = /* @__PURE__ */ new Map([["en", Ae]]);
function Me(e) {
	let t = e?.toLowerCase().replaceAll("_", "-");
	return t && (je.get(t) ?? je.get(t.split("-")[0])) || Ae;
}
// src/panel.ts
var Ne = class extends G {
	static properties = {
		hass: { attribute: !1 },
		show: { state: !0 },
		page: { state: !0 },
		query: { state: !0 },
		homeSegment: { state: !0 },
		hub: { state: !0 },
		catalog: { state: !0 },
		devices: { state: !0 },
		supportedDevices: { state: !0 },
		blueprints: { state: !0 },
		device: { state: !0 },
		catalogDevice: { state: !0 },
		catalogDetail: { state: !0 },
		deviceMatches: { state: !0 },
		blueprintStatuses: { state: !0 },
		announcement: { state: !0 },
		refreshing: { state: !0 },
		menuOpen: { state: !0 },
		blueprintBusy: { state: !0 },
		installed: { state: !0 },
		quirk: { state: !0 },
		quirkPlan: { state: !0 },
		quirkWorking: { state: !0 },
		quirkError: { state: !0 },
		detailLoading: { state: !0 },
		cards: { state: !0 },
		cardEntity: { state: !0 },
		cardBusy: { state: !0 }
	};
	static styles = o`
    :host {
      --hub-surface: var(--card-background-color, var(--primary-background-color));
      --hub-edge: var(--divider-color, #8887);
      --hub-ink: var(--primary-text-color, #213040);
      --hub-secondary: var(--secondary-text-color, #5c6b79);
      --hub-accent: var(--primary-color, #1975a1);
      display: block;
      min-height: 100%;
      color: var(--hub-ink);
      background: var(--primary-background-color);
      line-height: 1.5;
    }

    main {
      box-sizing: border-box;
      width: 100%;
      max-width: min(56rem, 100%);
      margin-inline: auto;
      padding: clamp(0.85rem, 2vw, 2rem) clamp(0.85rem, 3vw, 2.5rem);
    }
    h1, h2, h3, p { margin: 0; }
    h1 { font-size: clamp(1.35rem, 2.2vw + 0.85rem, 2rem); line-height: 1.2; font-weight: 620; }
    h2 { font-size: clamp(1.05rem, 0.4vw + 1rem, 1.25rem); font-weight: 600; }
    h3 { font-size: clamp(1.1rem, 0.35vw + 1.05rem, 1.25rem); font-weight: 600; margin: 1.35rem 0 0.55rem; }
    header, .actions { display: flex; flex-wrap: wrap; gap: 0.55rem 1rem; }
    header { align-items: flex-start; justify-content: space-between; }
    .brand-text {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0.2rem 0.65rem;
    }
    .actions { align-items: center; }
    .version, .muted, .summary { color: var(--hub-secondary); }
    .version { font-size: 0.95rem; font-weight: 500; }
    .summary { margin-top: 0.35rem; font-size: 0.95rem; }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
    .menu { position: relative; }
    .menu-toggle {
      min-width: 2.75rem;
      min-height: 2.75rem;
      padding: 0;
      display: grid;
      place-items: center;
      border: 0;
      background: transparent;
      font-size: 1.35rem;
      line-height: 1;
      letter-spacing: 0.05em;
      color: var(--hub-secondary);
    }
    .menu-toggle:hover:not(:disabled) { color: var(--hub-ink); border-color: transparent; }
    .menu-panel {
      position: absolute;
      inset-inline-end: 0;
      top: calc(100% + 0.25rem);
      z-index: 2;
      min-width: 12.5rem;
      padding: 0.35rem;
      border: 1px solid var(--hub-edge);
      border-radius: 0.55rem;
      background: var(--hub-surface);
      box-shadow: 0 0.35rem 1rem #0002;
      display: grid;
      gap: 0.15rem;
    }
    .menu-panel button {
      width: 100%;
      border: 0;
      background: transparent;
      min-height: 2.5rem;
    }
    .menu-panel button:hover:not(:disabled) { background: var(--primary-background-color, #0001); }

    button, input {
      font: inherit;
      color: inherit;
      box-sizing: border-box;
      border-radius: 0.45rem;
    }
    button {
      min-height: 2.75rem;
      padding: 0.45rem 0.75rem;
      background: var(--hub-surface);
      border: 1px solid var(--hub-edge);
      text-align: start;
      cursor: pointer;
    }
    button:hover:not(:disabled) { border-color: var(--hub-accent); }
    button:disabled { opacity: 0.6; cursor: wait; }
    button:focus-visible, input:focus-visible { outline: 2px solid var(--hub-accent); outline-offset: 2px; }
    button.primary {
      background: var(--hub-accent);
      color: var(--text-primary-color, #fff);
      border-color: var(--hub-accent);
    }
    button.link {
      border: 0;
      background: transparent;
      color: var(--hub-accent);
      font-size: clamp(1.05rem, 0.3vw + 1rem, 1.15rem);
      font-weight: 550;
      min-height: 2.5rem;
      padding-inline: 0;
    }

    .catalog-foot {
      margin-top: 1.75rem;
      padding-top: 0.85rem;
      border-top: 1px solid var(--hub-edge);
      font-size: 0.9rem;
      color: var(--hub-secondary);
      text-align: start;
    }
    .catalog-foot[data-state=stale], .catalog-foot[data-state=missing] {
      color: var(--warning-color, #c47817);
    }
    .notice { min-height: 1.6rem; margin-block: 0.35rem; }

    .search { margin-block: 1rem; }
    .search input {
      width: 100%;
      min-height: 2.65rem;
      border: 1px solid var(--hub-edge);
      background: var(--hub-surface);
      padding: 0.4rem 0.75rem;
    }
    .entries { list-style: none; margin: 0; padding: 0; }
    .entries li { margin-block: 0 0.55rem; }
    .entry, .card {
      width: 100%;
      display: flex;
      gap: 0.75rem 1rem;
      justify-content: space-between;
      align-items: center;
      box-sizing: border-box;
    }
    .entry { flex-wrap: nowrap; }
    .card {
      flex-wrap: wrap;
      align-items: flex-start;
      padding: clamp(0.8rem, 1.5vw, 1.05rem) clamp(0.85rem, 1.8vw, 1.15rem);
      border: 1px solid var(--hub-edge);
      border-radius: 0.6rem;
      background: var(--hub-surface);
    }
    /* Stacked dashboard/quirk/blueprint cards need a gap so borders do not touch. */
    section > .card + .card { margin-top: 0.55rem; }
    .card > div:first-child { flex: 1 1 12rem; min-width: 0; }
    .entry-body { flex: 1 1 auto; min-width: 0; }
    .entry-body b, .card b { display: block; }
    .entry-body .muted {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .card-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0.15rem 0.75rem;
      margin-top: 0.25rem;
    }
    a.upstream {
      color: var(--hub-accent);
      text-decoration: none;
      white-space: nowrap;
    }
    a.upstream:hover { text-decoration: underline; }
    a.upstream:focus-visible { outline: 2px solid var(--hub-accent); outline-offset: 2px; }
    .entry-chevron { flex: 0 0 auto; color: var(--hub-secondary); line-height: 1; }
    .card > div:first-child, dd { min-width: 0; overflow-wrap: break-word; }
    .card pre {
      display: block;
      width: 100%;
      max-width: 100%;
      margin: 0.55rem 0 0;
      padding: 0.55rem 0.7rem;
      box-sizing: border-box;
      overflow-x: auto;
      white-space: pre;
      border-radius: 0.4rem;
      background: var(--primary-background-color, #0002);
      font: 0.85rem/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    .update { color: var(--hub-accent); font-style: normal; }
    .fixture { font-size: 0.85rem; color: var(--hub-secondary); margin-top: 0.25rem; }
    .card .actions {
      margin-top: 0.65rem;
      width: 100%;
      justify-content: flex-end;
      flex: 1 1 auto;
    }
    .card .actions button { white-space: nowrap; flex: 0 0 auto; }
    .device-hero { margin-top: 0.75rem; }
    .segmented {
      display: inline-flex;
      gap: 1.25rem;
      margin-block: 0.85rem 0.35rem;
      border: 0;
      background: transparent;
    }
    .segmented button {
      min-height: 2.5rem;
      padding: 0.15rem 0;
      border: 0;
      border-radius: 0;
      border-bottom: 2px solid transparent;
      background: transparent;
      color: var(--hub-secondary);
      font-size: clamp(1.05rem, 0.3vw + 1rem, 1.15rem);
      font-weight: 550;
    }
    .segmented button[aria-pressed="true"] {
      color: var(--hub-accent);
      border-bottom-color: var(--hub-accent);
      background: transparent;
    }

    @media (min-width: 48rem) {
      .card {
        flex-wrap: nowrap;
        align-items: center;
      }
      .card .actions {
        margin-top: 0;
        width: auto;
        flex: 0 0 auto;
        justify-content: flex-end;
      }
      .entries {
        display: grid;
        gap: 0.55rem;
      }
      .entries li { margin: 0; }
    }

    @media (max-width: 30rem) {
      .brand-text { gap: 0.1rem 0.45rem; }
      .version { font-size: 0.9rem; }
      .catalog-foot { font-size: 0.85rem; }
      .menu-toggle { min-width: 2.5rem; min-height: 2.5rem; }
    }

    @media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto; } }
  `;
	connection;
	sequence = 0;
	selection = 0;
	refreshMarker = 0;
	constructor() {
		super(), this.show = "loading", this.page = "list", this.query = "", this.homeSegment = "devices", this.devices = [], this.supportedDevices = [], this.blueprints = [], this.deviceMatches = [], this.blueprintStatuses = {}, this.refreshing = !1, this.menuOpen = !1, this.blueprintBusy = !1, this.installed = [], this.quirkWorking = !1, this.detailLoading = !1, this.cards = [], this.cardEntity = null, this.cardBusy = !1;
	}
	connectedCallback() {
		super.connectedCallback(), this.syncConnection();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.syncConnection();
	}
	updated(e) {
		e.has("hass") && this.syncConnection();
	}
	get text() {
		return Me(this.hass?.locale?.language || this.hass?.language);
	}
	syncConnection() {
		let e = this.isConnected ? this.hass?.connection : void 0;
		e !== this.connection && (this.sequence += 1, this.selection += 1, this.refreshMarker += 1, this.refreshing = !1, this.connection?.removeEventListener("ready", this.load), this.connection?.removeEventListener("disconnected", this.onDisconnect), this.connection = e, e?.addEventListener("ready", this.load), e?.addEventListener("disconnected", this.onDisconnect), e && this.load());
	}
	onDisconnect = () => {
		this.sequence += 1, this.selection += 1, this.refreshMarker += 1, this.refreshing = !1, this.show = "reconnecting";
	};
	load = async () => {
		let e = this.hass;
		if (!e || !this.connection?.connected) {
			this.onDisconnect();
			return;
		}
		let t = ++this.sequence;
		this.selection += 1, this.show !== "ready" && (this.show = "loading");
		try {
			let n = await Q(e, "get_status", ye);
			if (t !== this.sequence) return;
			let r = await Q(e, "get_catalog_status", Y);
			for (let n = 0; r.outcome === "refreshing" && n < 44; n += 1) {
				if (await new Promise((e) => setTimeout(e, 500)), t !== this.sequence) return;
				r = await Q(e, "get_catalog_status", Y);
			}
			let [i, a, o, s] = await Promise.all([
				$(e, "list_devices", xe),
				$(e, "list_supported_devices", Se),
				$(e, "list_extensions", we),
				Q(e, "list_blueprint_installations", De).catch(() => ({ items: [] }))
			]);
			if (t !== this.sequence) return;
			this.hub = n, this.catalog = r, this.devices = i, this.supportedDevices = a, this.blueprints = o, this.installed = s.items, this.quirkPlan = void 0, this.quirkWorking = !1, this.quirkError = void 0;
			let c = this.device?.id;
			if (this.device = void 0, this.catalogDevice = void 0, this.catalogDetail = void 0, this.deviceMatches = [], this.blueprintStatuses = {}, this.quirk = void 0, this.page = "list", this.detailLoading = !1, this.show = "ready", c) {
				let e = i.find((e) => e.id === c);
				e && this.openDevice(e);
			}
		} catch {
			t === this.sequence && (this.show = "error");
		}
	};
	refresh = async () => {
		if (!this.hass || this.refreshing) return;
		this.menuOpen = !1;
		let e = this.sequence, t = ++this.refreshMarker;
		this.refreshing = !0, this.announcement = void 0;
		try {
			let t = await Q(this.hass, "refresh_catalog", Y);
			if (e !== this.sequence) return;
			this.announcement = t.outcome === "rate_limited" ? "rateLimit" : t.outcome === "error" ? "refreshError" : void 0, await this.load();
		} catch {
			e === this.sequence && (this.announcement = "refreshError");
		} finally {
			t === this.refreshMarker && (this.refreshing = !1);
		}
	};
	download = async () => {
		if (this.hass) {
			this.menuOpen = !1;
			try {
				let e = await this.hass.fetchWithAuth("/api/sonoff_device_hub/diagnostics");
				if (!e.ok) throw Error("download");
				let t = await e.blob();
				if (t.size > 262144 || !t.type.includes("application/json")) throw Error("format");
				let n = /filename="(sonoff-device-hub-diagnostics-[0-9]{8}T[0-9]{6}Z\.json)"/.exec(e.headers.get("Content-Disposition") || "")?.[1], r = URL.createObjectURL(t), i = document.createElement("a");
				i.href = r, i.download = n || "sonoff-device-hub-diagnostics.json", i.click(), setTimeout(() => URL.revokeObjectURL(r), 0);
			} catch {
				this.announcement = "downloadError";
			}
		}
	};
	async backToList() {
		let e = ++this.selection;
		this.page = "list", this.device = void 0, this.catalogDevice = void 0, this.catalogDetail = void 0, this.deviceMatches = [], this.blueprintStatuses = {}, this.blueprintBusy = !1, this.quirk = void 0, this.quirkPlan = void 0, this.quirkWorking = !1, this.quirkError = void 0, this.detailLoading = !1, this.announcement = void 0;
		let t = this.hass;
		if (t && this.connection?.connected) try {
			let [n, r] = await Promise.all([$(t, "list_devices", xe), $(t, "list_supported_devices", Se)]);
			if (e !== this.selection) return;
			this.devices = n, this.supportedDevices = r;
		} catch {
			e === this.selection && (this.announcement = "error");
		}
	}
	backToSupported() {
		this.homeSegment = "supported", this.backToList();
	}
	formatVersions(e, t, n) {
		return n && e && t ? `${e} -> ${t}` : e ?? t ?? null;
	}
	async openDevice(e) {
		if (!this.hass) return;
		let t = ++this.selection;
		this.page = "detail", this.device = e, this.catalogDevice = void 0, this.catalogDetail = void 0, this.cards = [], this.cardEntity = null, this.deviceMatches = [], this.blueprintStatuses = {}, this.blueprintBusy = !1, this.quirk = void 0, this.quirkPlan = void 0, this.quirkError = void 0, this.detailLoading = !0, this.announcement = void 0;
		try {
			let [n] = await Promise.all([$(this.hass, "list_extensions", we, { device_id: e.id }), this.loadDashboardCards(t).catch(() => {})]);
			if (t !== this.selection) return;
			this.deviceMatches = n;
			let r = {};
			if (await Promise.all(n.filter((e) => !e.test_only).map(async (e) => {
				try {
					r[e.id] = await Q(this.hass, "get_blueprint_lifecycle", X, { extension_id: e.id });
				} catch {}
			})), t !== this.selection) return;
			this.blueprintStatuses = r;
			let i = await Q(this.hass, "get_quirk", J, { device_id: e.id }).catch(() => ({ quirk: null }));
			if (t !== this.selection) return;
			this.quirk = i.quirk ?? void 0;
		} catch (e) {
			t === this.selection && (this.announcement = "error", Z(e) === "not_found" && await this.load());
		} finally {
			t === this.selection && (this.detailLoading = !1);
		}
	}
	async openCatalogDevice(e) {
		if (!this.hass) return;
		let t = ++this.selection;
		this.page = "catalog", this.catalogDevice = e, this.catalogDetail = void 0, this.device = void 0, this.cards = [], this.cardEntity = null, this.deviceMatches = [], this.blueprintStatuses = {}, this.blueprintBusy = !1, this.quirk = void 0, this.quirkPlan = void 0, this.quirkError = void 0, this.detailLoading = !0, this.announcement = void 0;
		try {
			let n = await Q(this.hass, "get_catalog_device", Ce, { catalog_device_id: e.id });
			if (t !== this.selection) return;
			this.catalogDetail = n, this.deviceMatches = n.blueprints.map((e) => ({
				id: e.id,
				name: e.name,
				models: [n.model],
				publisher: "",
				repository: "",
				test_only: e.test_only,
				selection: {
					version: null,
					state: "available"
				}
			}));
			let r = {};
			if (await Promise.all(n.blueprints.filter((e) => !e.test_only).map(async (e) => {
				try {
					r[e.id] = await Q(this.hass, "get_blueprint_lifecycle", X, { extension_id: e.id });
				} catch {}
			})), t !== this.selection || (this.blueprintStatuses = r, await this.loadDashboardCards(t).catch(() => {}), t !== this.selection)) return;
			if (n.quirks.length) {
				let e = await Q(this.hass, "get_quirk", J, { extension_id: n.quirks[0].id }).catch(() => ({ quirk: null }));
				if (t !== this.selection) return;
				this.quirk = e.quirk ?? void 0;
			}
		} catch (e) {
			t === this.selection && (this.announcement = "error", Z(e) === "not_found" && await this.load());
		} finally {
			t === this.selection && (this.detailLoading = !1);
		}
	}
	async loadDashboardCards(e = this.selection) {
		if (!this.hass) return;
		let t = this.page === "catalog" && this.catalogDevice ? { catalog_device_id: this.catalogDevice.id } : this.page === "detail" && this.device ? { device_id: this.device.id } : {}, n = await Q(this.hass, "list_dashboard_cards", ve, t);
		e === this.selection && (this.cards = n.items, this.cardEntity = n.entity);
	}
	async showInstalledCards() {
		this.menuOpen = !1, this.page = "cards", this.cards = [], this.cardEntity = null;
		let e = ++this.selection;
		try {
			await this.loadDashboardCards(e);
		} catch {
			this.selection === e && (this.announcement = "cardFailed");
		}
	}
	async changeDashboardCard(e, t) {
		if (!this.hass || this.cardBusy) return;
		let n = this.page === "detail" ? this.device?.id : void 0, r = this.page === "catalog" ? this.catalogDevice?.id : void 0, i = !!e.update_available && e.owned, a = !t && (e.state === "available" || i || !!e.candidate_digest && e.state === "installed" && e.owned) && e.installable !== !1 && !this.catalog?.local_preview;
		if (!t && !a || !t && !n && !r) return;
		let o = t ? this.text.quirkRemove : e.state === "installed" ? this.text.quirkUpdate : this.text.quirkInstall;
		if (!window.confirm(`${o} ${e.title} ${t ? "" : e.candidate_tag ?? ""}?`)) return;
		let s = this.selection;
		this.cardBusy = !0, this.announcement = void 0;
		try {
			await this.hass.callWS(t ? {
				type: "sonoff_device_hub/remove_dashboard_card",
				card_id: e.id
			} : {
				type: "sonoff_device_hub/install_dashboard_card",
				card_id: e.id,
				...e.candidate_digest ? { sha256: e.candidate_digest } : {},
				...e.candidate_key ? { selection: e.candidate_key } : {},
				...r ? { catalog_device_id: r } : { device_id: n }
			});
		} catch {
			this.selection === s && (this.announcement = "cardFailed");
		} finally {
			this.selection === s && await this.loadDashboardCards(s).catch(() => {
				this.announcement = "cardFailed";
			}), this.cardBusy = !1;
		}
	}
	renderDashboardCards() {
		if (!this.cards.length) return null;
		let e = this.text;
		return P`<section aria-label=${e.dashboardCards}>
      <h3>${e.dashboardCards}</h3>
      ${this.cards.map((t) => {
			let n = this.page === "catalog" ? this.catalogDetail?.dashboard.find((e) => e.id === t.id)?.integrations : void 0;
			return P`<article class="card">
        <div>
          <b>${t.title}</b>
          <div class="card-meta">
            ${n?.length ? P`
              <span class="muted">${n.map((e) => e.toUpperCase()).join(" · ")}</span>
            ` : null}
            ${this.formatVersions(t.installed_version, t.available_version, !!t.update_available) ? P`<span class="muted">${this.formatVersions(t.installed_version, t.available_version, !!t.update_available)}</span>` : null}
            ${t.source === "github_release" ? P`
              ${t.installed_tag || t.candidate_tag ? P`<span class="muted">${t.installed_tag ?? t.candidate_tag}</span>` : null}
              ${t.repository ? P`
                <a class="upstream" href=${`https://github.com/${t.repository}`}
                  target="_blank" rel="noopener noreferrer">${e.cardContribute}</a>
              ` : null}
            ` : null}
          </div>
          ${t.state === "external" ? P`<p>${e.cardExternal}</p>` : null}
          ${t.state === "conflict" ? P`<p>${e.cardConflict}</p>` : null}
          ${t.withdrawn ? P`<p>${e.cardWithdrawn}</p>` : null}
          ${t.state === "yaml_pending" ? P`
            ${t.previous_url ? P`<p>${e.cardYamlRemove} <code>${t.previous_url}</code></p>` : null}
            ${t.resource_url ? P`<p>${e.cardYamlAdd}</p><pre>${`- url: ${t.resource_url}\n  type: module`}</pre>` : null}
          ` : null}
          ${t.state === "installed" ? P`
            <p>${e.cardSetup}
              <a class="upstream" href="https://www.home-assistant.io/dashboards/cards/#adding-cards-to-your-dashboard"
                target="_blank" rel="noopener noreferrer">${e.cardSetupDocs}</a>
            </p>
          ` : null}
        </div>
        <div class="actions">
          ${t.state === "yaml_pending" ? P`
            <button @click=${() => this.loadDashboardCards()}>
              ${e.retry}
            </button>` : null}
          ${(this.page === "detail" || this.page === "catalog") && t.state === "available" && t.installable !== !1 && !this.catalog?.local_preview ? P`
            <button class="primary" ?disabled=${this.cardBusy} @click=${() => this.changeDashboardCard(t, !1)}>
              ${e.quirkInstall}
            </button>` : null}
          ${(this.page === "detail" || this.page === "catalog") && t.state === "installed" && t.owned && !t.withdrawn && t.installable !== !1 && !this.catalog?.local_preview && (t.candidate_digest || t.update_available) ? P`
            <button class="primary" ?disabled=${this.cardBusy} @click=${() => this.changeDashboardCard(t, !1)}>
              ${e.quirkUpdate}
            </button>` : null}
          ${t.owned && t.state !== "yaml_pending" ? P`
            <button ?disabled=${this.cardBusy} @click=${() => this.changeDashboardCard(t, !0)}>
              ${e.quirkRemove}
            </button>` : null}
        </div>
      </article>`;
		})}
    </section>`;
	}
	async changeQuirk(e) {
		if (!this.hass || !this.quirk || this.quirkWorking || this.page !== "catalog" && !this.device) return;
		let t = e === "install" ? this.quirk.available_version : null;
		if (e === "install") {
			let e = t ? ` ${t}` : "";
			if (!window.confirm(`${this.text.quirkInstallFor} ${this.quirk.device_model}${e}?`)) return;
		}
		if (e === "remove" && !window.confirm(`${this.text.quirkRemoveFor} ${this.quirk.device_model}?`)) return;
		let n = this.selection, r = this.quirkPlan, i = this.page === "catalog" ? { extension_id: this.quirk.extension_id } : { device_id: this.device.id };
		this.quirkWorking = !0, this.quirkError = void 0;
		try {
			if (e !== "confirm") {
				if (r = await Q(this.hass, "prepare_quirk", be, {
					action: e,
					...i
				}), n !== this.selection) return;
				if (r.action !== e || t && r.version !== t) throw Error("format");
				if (e === "install" && r.backup && !window.confirm(`${this.text.quirkBackup} ${r.backup.source} → ${r.backup.destination}?`)) return;
				if (e === "update") {
					this.quirkPlan = r;
					return;
				}
			}
			if (!r) return;
			let a = await Q(this.hass, "approve_quirk", J, {
				plan_id: r.plan_id,
				...i
			});
			if (n !== this.selection) return;
			this.quirk = a.quirk ?? void 0, this.quirkPlan = void 0;
		} catch (e) {
			if (n === this.selection) {
				this.quirkPlan = void 0;
				let t = Z(e);
				this.quirkError = t === "custom_quirk_conflict" || t === "built_in_quirk_conflict" ? "quirkConflict" : t === "quirks_restart_required" ? "quirkRestartRequired" : t === "quirks_config_unavailable" ? "quirkConfigUnavailable" : "quirkFailed";
			}
		} finally {
			n === this.selection && (this.quirkWorking = !1);
		}
	}
	openOfficialImport(e) {
		let t = this.blueprintStatuses[e]?.source_url;
		if (t && !this.blueprintBusy) {
			this.announcement = void 0;
			try {
				ke(t);
			} catch {
				this.announcement = "blueprintImportFailed";
			}
		}
	}
	async deleteBlueprint(e) {
		let t = this.hass;
		if (!t || this.blueprintBusy || !window.confirm(`${this.text.blueprintRemove} ${e.name}?`)) return;
		let n = this.selection;
		this.blueprintBusy = !0, this.announcement = void 0;
		try {
			let r = await Q(t, "prepare_blueprint", Te, {
				action: "remove",
				extension_id: e.id
			});
			if (n !== this.selection) return;
			if (r.action !== "remove") throw Error("format");
			let i = await Q(t, "approve_blueprint", Ee, {
				plan_id: r.plan_id,
				idempotency_key: r.plan_id
			});
			if (n !== this.selection) return;
			if (i.state !== "succeeded") {
				this.announcement = i.error === "blueprint_in_use" ? "blueprintInUse" : "blueprintFailed";
				return;
			}
			this.installed = this.installed.filter((t) => t.extension_id !== e.id);
			let a = await Q(t, "get_blueprint_lifecycle", X, { extension_id: e.id });
			n === this.selection && (this.blueprintStatuses = {
				...this.blueprintStatuses,
				[e.id]: a
			});
		} catch (e) {
			n === this.selection && (this.announcement = Z(e) === "blueprint_in_use" ? "blueprintInUse" : "blueprintFailed");
		} finally {
			n === this.selection && (this.blueprintBusy = !1);
		}
	}
	date(e) {
		return e ? new Date(e).toLocaleString("en") : this.text.notAvailable;
	}
	renderBlueprints() {
		let e = this.text;
		return this.deviceMatches.length ? P`
      <section aria-label=${e.blueprints}>
        <h3>${e.blueprints}</h3>
        <ul class="entries">${this.deviceMatches.map((t) => {
			let n = this.blueprintStatuses[t.id], r = n?.imported ?? this.installed.some((e) => e.extension_id === t.id), i = !t.test_only && !!n?.source_url && !this.catalog?.local_preview, a = n ? this.formatVersions(n.installed_version, n.available_version, n.update_available) : null;
			return P`<li class="card">
            <span>
              <b>${t.name}</b>
              <span class="muted">${r ? e.installed : e.blueprintNotImported}</span>
              ${a ? P`<span class="muted">${a}</span>` : null}
              ${t.test_only ? P`<div class="fixture">${e.synthetic}</div>` : null}
            </span>
            <div class="actions">
              ${!r && i ? P`
                <button class="primary" ?disabled=${this.blueprintBusy}
                  @click=${() => this.openOfficialImport(t.id)}>${e.import}</button>` : null}
              ${r && n?.update_available && i ? P`
                <button class="primary" ?disabled=${this.blueprintBusy}
                  @click=${() => this.openOfficialImport(t.id)}>${e.blueprintReimport}</button>` : null}
              ${r && !t.test_only ? P`
                <button ?disabled=${this.blueprintBusy}
                  @click=${() => this.deleteBlueprint(t)}>${e.blueprintRemove}</button>` : null}
            </div>
          </li>`;
		})}</ul>
      </section>
    ` : null;
	}
	renderQuirkSection() {
		let e = this.quirk;
		if (!e || this.page !== "catalog" && !this.device) return null;
		let t = this.text, n = this.quirkPlan, r = e.state === "idle" && !n, i = !!e.installed_version, a = {
			install: t.quirkInstall,
			update: t.quirkUpdate,
			remove: t.quirkRemove
		}, o = this.quirkError ? t[this.quirkError] : e.state === "recovery_required" ? t.quirkRecovery : e.state === "busy" ? t.quirkBusy : e.legacy_installed ? t.quirkLegacy : "";
		return P`
      <section aria-label=${t.quirks}>
        <h3>${t.quirks}</h3>
        <div class="card">
          <span>
            <b>${i ? t.quirkInstalled : t.quirkNotInstalled}</b>
            ${this.formatVersions(e.installed_version, e.available_version, e.update_available) ? P`<span class="muted">${this.formatVersions(e.installed_version, e.available_version, e.update_available)}</span>` : null}
            ${e.update_available ? P`<span class="muted update">${t.updateAvailable}</span>` : null}
            ${o ? P`<p role="status" class="notice">${o}</p>` : null}
          </span>
          <div class="actions">
            ${r && !i && !this.catalog?.local_preview ? P`<button class="primary" ?disabled=${this.quirkWorking}
                @click=${() => this.changeQuirk("install")}>${t.quirkInstall}</button>` : null}
            ${r && i && e.update_available && !this.catalog?.local_preview ? P`<button class="primary" ?disabled=${this.quirkWorking}
                @click=${() => this.changeQuirk("update")}>${t.quirkUpdate}</button>` : null}
            ${r && i ? P`<button ?disabled=${this.quirkWorking}
                @click=${() => this.changeQuirk("remove")}>${t.quirkRemove}</button>` : null}
          </div>
          ${n ? P`
            <aside class="actions">
              <strong>${a[n.action]}</strong>
              ${n.backup ? P`<span>${t.quirkBackup} ${n.backup.source} → ${n.backup.destination}</span>` : null}
              <button class="primary" ?disabled=${this.quirkWorking}
                @click=${() => this.changeQuirk("confirm")}>${t.approve}</button>
              <button ?disabled=${this.quirkWorking}
                @click=${() => {
			this.quirkPlan = void 0;
		}}>${t.cancel}</button>
            </aside>
          ` : null}
        </div>
      </section>
    `;
	}
	renderDetail() {
		let e = this.text, t = this.device;
		return t ? P`
      <button class="link" @click=${() => this.backToList()}>← ${e.backToDevices}</button>
      <div class="card device-hero">
        <div>
          <h2>${t.name}</h2>
          <p class="muted">${t.model ?? e.unknown} · ${t.integration.toUpperCase()}</p>
        </div>
      </div>
      ${this.detailLoading ? P`<p class="muted">${e.loading}</p>` : P`
        ${this.renderBlueprints()}
        ${this.renderQuirkSection()}
        ${this.renderDashboardCards()}
        ${!this.deviceMatches.length && !this.quirk && !this.cards.length ? P`<p class="muted">${e.noDevices}</p>` : null}
      `}
    ` : null;
	}
	renderCatalogDetail() {
		let e = this.text, t = this.catalogDetail, n = this.catalogDevice;
		if (!n && !t) return null;
		let r = t?.model ?? n.model, i = t?.manufacturer ?? n.manufacturer, a = t?.integrations ?? n.integrations;
		return P`
      <button class="link" @click=${() => this.backToSupported()}>← ${e.backToSupported}</button>
      <div class="card device-hero">
        <div>
          <h2>${r}</h2>
          <p class="muted">${i} · ${a.map((e) => e.toUpperCase()).join(" · ")}</p>
        </div>
      </div>
      ${this.detailLoading ? P`<p class="muted">${e.loading}</p>` : P`
        ${this.renderBlueprints()}
        ${this.renderQuirkSection()}
        ${this.renderDashboardCards()}
        ${!this.deviceMatches.length && !this.quirk && !this.cards.length ? P`<p class="muted">${e.noSupported}</p>` : null}
      `}
    `;
	}
	renderList() {
		let e = this.text, t = this.query.trim().toLowerCase(), n = this.homeSegment === "supported", r = this.devices.filter((e) => [e.name, e.model ?? ""].some((e) => e.toLowerCase().includes(t))), i = this.supportedDevices.filter((e) => [e.model, e.manufacturer].some((e) => e.toLowerCase().includes(t))), a = (n ? this.supportedDevices : this.devices).filter((e) => e.update_available).length;
		return P`
      <div class="segmented" role="group" aria-label=${e.title}>
        <button type="button" aria-pressed=${n ? "false" : "true"}
          @click=${() => {
			this.homeSegment = "devices";
		}}>${e.devices}</button>
        <button type="button" aria-pressed=${n ? "true" : "false"}
          @click=${() => {
			this.homeSegment = "supported";
		}}>${e.supported}</button>
      </div>
      ${n ? P`
        <p class="summary">${this.supportedDevices.length} ${e.supportedSummary}${a ? P` · <span class="update">${a} ${e.updatesSummary}</span>` : null}</p>
        <div class="search">
          <label class="sr-only" for="query">${e.deviceSearch}</label>
          <input id="query" type="search" .value=${this.query} placeholder=${e.deviceSearch}
            @input=${(e) => {
			this.query = e.target.value;
		}}>
        </div>
        ${i.length ? P`<ul class="entries">${i.map((t) => P`
          <li><button class="entry card" @click=${() => this.openCatalogDevice(t)}>
            <span class="entry-body">
              <b>${t.model}</b>
              <span class="muted">${t.extension_count} ${e.extensionCount}${t.matched_count ? P` · ${e.inHome}: ${t.matched_count}` : null}${t.update_available ? P` · <span class="update">${e.updateAvailable}</span>` : null}</span>
            </span>
            <span class="entry-chevron" aria-hidden="true">›</span>
          </button></li>`)}</ul>` : P`<p>${t ? e.noSearch : e.noSupported}</p>`}
      ` : P`
        <p class="summary">${this.devices.length} ${e.deviceSummary}${a ? P` · <span class="update">${a} ${e.updatesSummary}</span>` : null}</p>
        <div class="search">
          <label class="sr-only" for="query">${e.deviceSearch}</label>
          <input id="query" type="search" .value=${this.query} placeholder=${e.deviceSearch}
            @input=${(e) => {
			this.query = e.target.value;
		}}>
        </div>
        ${r.length ? P`<ul class="entries">${r.map((t) => P`
          <li><button class="entry card" @click=${() => this.openDevice(t)}>
            <span class="entry-body">
              <b>${t.name}</b>
              <span class="muted">${t.model ?? e.unknown} · ${t.integration.toUpperCase()}</span>
              <span class="muted">${t.compatible_count} ${e.extensionCount}${t.update_available ? P` · <span class="update">${e.updateAvailable}</span>` : null}</span>
            </span>
            <span class="entry-chevron" aria-hidden="true">›</span>
          </button></li>`)}</ul>` : P`<p>${t ? e.noSearch : e.noDevices}</p>`}
      `}
    `;
	}
	render() {
		let e = this.text, t = this.catalog;
		return P`
      <main>
        <header>
          <div class="brand-text">
            <h1>${e.title}</h1>
            ${this.hub && this.show === "ready" ? P`<span class="version">v${this.hub.app_version}</span>` : null}
          </div>
          ${this.show === "ready" ? P`
            <div class="menu">
              <button class="menu-toggle" type="button" aria-haspopup="menu"
                aria-expanded=${this.menuOpen ? "true" : "false"}
                aria-label=${e.moreActions}
                @click=${() => {
			this.menuOpen = !this.menuOpen;
		}}>⋮</button>
              ${this.menuOpen ? P`
                <div class="menu-panel" role="menu">
                  <button role="menuitem" type="button" ?disabled=${this.refreshing}
                    @click=${this.refresh}>${e.refresh}</button>
                  <button role="menuitem" type="button" @click=${this.download}>${e.download}</button>
                  <button role="menuitem" type="button" @click=${this.showInstalledCards}>${e.installedCards}</button>
                </div>
              ` : null}
            </div>
          ` : null}
        </header>
        <div role="status" class="notice">
          ${this.show === "ready" ? this.refreshing ? e.refreshing : this.announcement ? e[this.announcement] : "" : e[this.show]}
        </div>
        ${this.show === "error" ? P`<button @click=${this.load}>${e.retry}</button>` : null}
        ${this.show === "ready" && t ? P`
          ${this.page === "cards" ? P`
            <button class="link" @click=${() => this.backToList()}>← ${e.backToDevices}</button>
            ${this.renderDashboardCards() ?? P`<p>${e.noCards}</p>`}
          ` : this.page === "detail" ? this.renderDetail() : this.page === "catalog" ? this.renderCatalogDetail() : this.renderList()}
          <footer class="catalog-foot" data-state=${t.freshness} aria-live="polite">
            ${e[t.freshness]}
            ${t.last_checked_at ? P` · ${this.date(t.last_checked_at)}` : null}
            ${t.safe_error ? P` · ${e.freshnessError}` : null}
            ${this.blueprints.some((e) => e.test_only) ? P` · ${e.synthetic}` : null}
          </footer>
        ` : null}
      </main>
    `;
	}
};
customElements.get("sonoff-device-hub") || customElements.define("sonoff-device-hub", Ne);
