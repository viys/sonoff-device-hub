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
var y = globalThis, b = (e) => e, x = y.trustedTypes, S = x ? x.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, ae = "$lit$", C = `lit$${Math.random().toFixed(9).slice(2)}$`, oe = "?" + C, se = `<${oe}>`, w = document, T = () => w.createComment(""), E = (e) => e === null || typeof e != "object" && typeof e != "function", D = Array.isArray, ce = (e) => D(e) || typeof e?.[Symbol.iterator] == "function", O = "[ 	\n\f\r]", k = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, A = /-->/g, j = />/g, M = RegExp(`>|${O}(?:([^\\s"'>=/]+)(${O}*=${O}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), N = /'/g, P = /"/g, F = /^(?:script|style|textarea|title)$/i, I = ((e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}))(1), L = Symbol.for("lit-noChange"), R = Symbol.for("lit-nothing"), z = /* @__PURE__ */ new WeakMap(), B = w.createTreeWalker(w, 129);
function V(e, t) {
	if (!D(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return S === void 0 ? t : S.createHTML(t);
}
var le = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = k;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === k ? c[1] === "!--" ? o = A : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = M) : (F.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = M) : o = j : o === M ? c[0] === ">" ? (o = i ?? k, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? M : c[3] === "\"" ? P : N) : o === P || o === N ? o = M : o === A || o === j ? o = k : (o = M, i = void 0);
		let d = o === M && e[t + 1].startsWith("/>") ? " " : "";
		a += o === k ? n + se : l >= 0 ? (r.push(s), n.slice(0, l) + ae + n.slice(l) + C + d) : n + C + (l === -2 ? t : d);
	}
	return [V(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, H = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = le(t, n);
		if (this.el = e.createElement(l, r), B.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = B.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(ae)) {
					let t = u[o++], n = i.getAttribute(e).split(C), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? de : r[1] === "?" ? fe : r[1] === "@" ? pe : G
					}), i.removeAttribute(e);
				} else e.startsWith(C) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (F.test(i.tagName)) {
					let e = i.textContent.split(C), t = e.length - 1;
					if (t > 0) {
						i.textContent = x ? x.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], T()), B.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], T());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === oe) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(C, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += C.length - 1;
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
function U(e, t, n = e, r) {
	if (t === L) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = E(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = U(e, i._$AS(e, t.values), i, r)), t;
}
var ue = class {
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
		B.currentNode = r;
		let i = B.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new W(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new me(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = B.nextNode(), a++);
		}
		return B.currentNode = w, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, W = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = R, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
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
		e = U(this, e, t), E(e) ? e === R || e == null || e === "" ? (this._$AH !== R && this._$AR(), this._$AH = R) : e !== this._$AH && e !== L && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? ce(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== R && E(this._$AH) ? this._$AA.nextSibling.data = e : this.T(w.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = H.createElement(V(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new ue(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = z.get(e.strings);
		return t === void 0 && z.set(e.strings, t = new H(e)), t;
	}
	k(t) {
		D(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(T()), this.O(T()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = b(e).nextSibling;
			b(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, G = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = R, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = R;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = U(this, e, t, 0), a = !E(e) || e !== this._$AH && e !== L, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = U(this, r[n + o], t, o), s === L && (s = this._$AH[o]), a ||= !E(s) || s !== this._$AH[o], s === R ? e = R : e !== R && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === R ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, de = class extends G {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === R ? void 0 : e;
	}
}, fe = class extends G {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== R);
	}
}, pe = class extends G {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = U(this, e, t, 0) ?? R) === L) return;
		let n = this._$AH, r = e === R && n !== R || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== R && (n === R || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, me = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		U(this, e);
	}
};
(0, y.litHtmlPolyfillSupport)?.(H, W), (y.litHtmlVersions ??= []).push("3.3.3");
var he = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new W(t.insertBefore(T(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, K = globalThis, q = class extends v {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = he(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return L;
	}
};
q._$litElement$ = !0, q.finalized = !0, K.litElementHydrateSupport?.({ LitElement: q }), (0, K.litElementPolyfillSupport)?.({ LitElement: q }), (K.litElementVersions ??= []).push("4.2.2");
// src/api.ts
function J(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function Y(e) {
	return Array.isArray(e) && e.every((e) => typeof e == "string");
}
function ge(e) {
	return J(e) && (e.entity === null || typeof e.entity == "string" && /^climate\.[a-z0-9_]+$/.test(e.entity)) && Array.isArray(e.items) && e.items.every((e) => J(e) && [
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
	].includes(String(e.state)) && ["candidate_tag", "installed_tag"].every((t) => e[t] === null || typeof e[t] == "string") && (e.candidate_digest === null || typeof e.candidate_digest == "string" && /^[a-f0-9]{64}$/.test(e.candidate_digest)) && ["resource_url", "previous_url"].every((t) => e[t] === null || typeof e[t] == "string" && e[t].startsWith("/sonoff_device_hub_cards/")) && typeof e.owned == "boolean" && typeof e.withdrawn == "boolean");
}
function _e(e) {
	return J(e) && e.api_version === 1 && e.readiness === "ready" && typeof e.app_version == "string" && Y(e.capabilities) && [
		"status",
		"catalog",
		"discovery",
		"diagnostics"
	].every((t) => e.capabilities.includes(t));
}
function ve(e) {
	if (!J(e)) return !1;
	let t = e.quirk, n = /^[a-f0-9]{40}([a-f0-9]{24})?$/;
	return t === null || J(t) && typeof t.extension_id == "string" && typeof t.available_version == "string" && n.test(t.available_version) && typeof t.legacy_installed == "boolean" && typeof t.update_available == "boolean" && typeof t.device_id == "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(t.device_id) && typeof t.device_model == "string" && t.device_model.length > 0 && (t.installed_version === null || typeof t.installed_version == "string" && n.test(t.installed_version)) && [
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
function ye(e) {
	return J(e) && typeof e.plan_id == "string" && /^[a-f0-9]{32}$/.test(e.plan_id) && [
		"install",
		"update",
		"remove"
	].includes(String(e.action)) && typeof e.version == "string" && /^[a-f0-9]{40}([a-f0-9]{24})?$/.test(e.version) && typeof e.sha256 == "string" && /^[a-f0-9]{64}$/.test(e.sha256) && e.restart_required === !0;
}
function X(e) {
	return J(e) && (e.revision === null || Number.isSafeInteger(e.revision)) && [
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
function be(e) {
	return J(e) && typeof e.id == "string" && typeof e.name == "string" && (e.model === null || typeof e.model == "string") && (e.integration === "zha" || e.integration === "mqtt") && [
		"compatible",
		"incompatible",
		"unknown"
	].includes(String(e.state)) && Y(e.reasons) && Number.isSafeInteger(e.compatible_count) && Number(e.compatible_count) >= 0 && (e.update_available === void 0 || typeof e.update_available == "boolean");
}
function xe(e) {
	return J(e) && typeof e.id == "string" && typeof e.name == "string" && typeof e.publisher == "string" && (e.license === void 0 || e.license === null || typeof e.license == "string") && typeof e.repository == "string" && typeof e.test_only == "boolean" && Y(e.models) && J(e.selection) && [
		"available",
		"unavailable",
		"unknown",
		"revoked"
	].includes(String(e.selection.state)) && (e.selection.version === null || typeof e.selection.version == "string");
}
function Se(e) {
	return J(e) && typeof e.imported == "boolean" && (e.path === null || typeof e.path == "string") && (e.source_url === null || typeof e.source_url == "string") && e.remove_in_settings === !0;
}
function Ce(e) {
	return J(e) && Array.isArray(e.items) && e.items.length <= 33 && e.items.every((e) => J(e) && typeof e.extension_id == "string" && (e.imported === void 0 || typeof e.imported == "boolean"));
}
function Z(e) {
	return J(e) && typeof e.code == "string" ? e.code : void 0;
}
function we(e) {
	let t = `/config/blueprint/dashboard/import?blueprint_url=${encodeURIComponent(e)}`;
	window.history.pushState(null, "", t), window.dispatchEvent(new CustomEvent("location-changed", {
		detail: { replace: !1 },
		bubbles: !0,
		composed: !0
	}));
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
				let i = await Q(e, t, (e) => J(e) && Array.isArray(e.items) && e.items.length <= 100 && e.items.every(n) && (e.next_cursor === null || typeof e.next_cursor == "string") && typeof e.inventory_revision == "string" && (e.catalog_revision === null || Number.isSafeInteger(e.catalog_revision)), {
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
var Te = {
	devices: "My Devices",
	blueprints: "Blueprints",
	title: "SONOFF Device Hub",
	backToDevices: "My Devices",
	deviceSummary: "devices",
	updatesSummary: "updates available",
	quirks: "ZHA Quirks",
	quirkInstall: "Install",
	quirkUpdate: "Update",
	quirkRemove: "Uninstall",
	quirkRecovery: "An interrupted Quirk change could not finish. Retry Install or Uninstall.",
	quirkBusy: "A different administrator or Quirk has a pending change.",
	quirkFailed: "The Quirk operation could not be completed.",
	quirkConflict: "A custom ZHA quirk already matches this device. Remove it from the custom quirks folder, then retry.",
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
	updateInSettings: "Already imported. Update or remove it in Settings → Automations & Scenes → Blueprints.",
	removeInSettings: "Remove this blueprint in Home Assistant Blueprint settings.",
	blueprintFailed: "The blueprint could not be opened for import.",
	blueprintStale: "The catalog must be verified online before importing.",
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
}, Ee = /* @__PURE__ */ new Map([["en", Te]]);
function De(e) {
	let t = e?.toLowerCase().replaceAll("_", "-");
	return t && (Ee.get(t) ?? Ee.get(t.split("-")[0])) || Te;
}
// src/panel.ts
var Oe = class extends q {
	static properties = {
		hass: { attribute: !1 },
		show: { state: !0 },
		page: { state: !0 },
		query: { state: !0 },
		hub: { state: !0 },
		catalog: { state: !0 },
		devices: { state: !0 },
		blueprints: { state: !0 },
		device: { state: !0 },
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
		super(), this.show = "loading", this.page = "list", this.query = "", this.devices = [], this.blueprints = [], this.deviceMatches = [], this.blueprintStatuses = {}, this.refreshing = !1, this.menuOpen = !1, this.blueprintBusy = !1, this.installed = [], this.quirkWorking = !1, this.detailLoading = !1, this.cards = [], this.cardEntity = null, this.cardBusy = !1;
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
		return De(this.hass?.locale?.language || this.hass?.language);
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
			let n = await Q(e, "get_status", _e);
			if (t !== this.sequence) return;
			let r = await Q(e, "get_catalog_status", X);
			for (let n = 0; r.outcome === "refreshing" && n < 44; n += 1) {
				if (await new Promise((e) => setTimeout(e, 500)), t !== this.sequence) return;
				r = await Q(e, "get_catalog_status", X);
			}
			let [i, a, o] = await Promise.all([
				$(e, "list_devices", be),
				$(e, "list_extensions", xe),
				Q(e, "list_blueprint_installations", Ce).catch(() => ({ items: [] }))
			]);
			if (t !== this.sequence) return;
			this.hub = n, this.catalog = r, this.devices = i, this.blueprints = a, this.installed = o.items, this.quirkPlan = void 0, this.quirkWorking = !1, this.quirkError = void 0;
			let s = this.device?.id;
			if (this.device = void 0, this.deviceMatches = [], this.blueprintStatuses = {}, this.quirk = void 0, this.page = "list", this.detailLoading = !1, this.show = "ready", s) {
				let e = i.find((e) => e.id === s);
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
			let t = await Q(this.hass, "refresh_catalog", X);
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
	backToList() {
		this.selection += 1, this.page = "list", this.device = void 0, this.deviceMatches = [], this.blueprintStatuses = {}, this.quirk = void 0, this.quirkPlan = void 0, this.quirkWorking = !1, this.quirkError = void 0, this.detailLoading = !1, this.announcement = void 0;
	}
	async openDevice(e) {
		if (!this.hass) return;
		let t = ++this.selection;
		this.page = "detail", this.device = e, this.cards = [], this.cardEntity = null, this.deviceMatches = [], this.blueprintStatuses = {}, this.quirk = void 0, this.quirkPlan = void 0, this.quirkError = void 0, this.detailLoading = !0, this.announcement = void 0;
		try {
			let [n] = await Promise.all([$(this.hass, "list_extensions", xe, { device_id: e.id }), this.loadDashboardCards(e.id, t).catch(() => {})]);
			if (t !== this.selection) return;
			this.deviceMatches = n;
			let r = {};
			if (await Promise.all(n.filter((e) => !e.test_only).map(async (e) => {
				try {
					r[e.id] = await Q(this.hass, "get_blueprint_lifecycle", Se, { extension_id: e.id });
				} catch {}
			})), t !== this.selection) return;
			this.blueprintStatuses = r;
			let i = await Q(this.hass, "get_quirk", ve, { device_id: e.id }).catch(() => ({ quirk: null }));
			if (t !== this.selection) return;
			this.quirk = i.quirk?.device_id === e.id ? i.quirk : void 0;
		} catch (e) {
			t === this.selection && (this.announcement = "error", Z(e) === "not_found" && await this.load());
		} finally {
			t === this.selection && (this.detailLoading = !1);
		}
	}
	async loadDashboardCards(e, t = this.selection) {
		if (!this.hass) return;
		let n = await Q(this.hass, "list_dashboard_cards", ge, e ? { device_id: e } : {});
		t === this.selection && (this.cards = n.items, this.cardEntity = n.entity);
	}
	async showInstalledCards() {
		this.menuOpen = !1, this.page = "cards", this.cards = [], this.cardEntity = null;
		let e = ++this.selection;
		try {
			await this.loadDashboardCards(void 0, e);
		} catch {
			this.selection === e && (this.announcement = "cardFailed");
		}
	}
	async changeDashboardCard(e, t) {
		if (!this.hass || this.cardBusy) return;
		let n = this.page === "detail" ? this.device?.id : void 0;
		if (!t && (!n || !e.candidate_digest)) return;
		let r = t ? this.text.quirkRemove : e.installed_tag ? this.text.quirkUpdate : this.text.quirkInstall;
		if (!window.confirm(`${r} ${e.title} ${t ? "" : e.candidate_tag ?? ""}?`)) return;
		let i = this.selection;
		this.cardBusy = !0, this.announcement = void 0;
		try {
			await this.hass.callWS(t ? {
				type: "sonoff_device_hub/remove_dashboard_card",
				card_id: e.id
			} : {
				type: "sonoff_device_hub/install_dashboard_card",
				card_id: e.id,
				device_id: n,
				sha256: e.candidate_digest
			});
		} catch {
			this.selection === i && (this.announcement = "cardFailed");
		} finally {
			this.selection === i && await this.loadDashboardCards(n, i).catch(() => {
				this.announcement = "cardFailed";
			}), this.cardBusy = !1;
		}
	}
	renderDashboardCards() {
		if (!this.cards.length) return null;
		let e = this.text;
		return I`<section aria-label=${e.dashboardCards}>
      <h3>${e.dashboardCards}</h3>
      ${this.cards.map((t) => I`<article class="card">
        <div>
          <b>${t.title}</b>
          <div class="card-meta">
            ${t.source === "github_release" ? I`
              ${t.installed_tag || t.candidate_tag ? I`<span class="muted">${t.installed_tag ?? t.candidate_tag}</span>` : null}
              ${t.repository ? I`
                <span class="muted">${e.cardCommunity}</span>
                <a class="upstream" href=${`https://github.com/${t.repository}`}
                  target="_blank" rel="noopener noreferrer">${e.cardContribute}</a>
              ` : null}
            ` : null}
          </div>
          ${t.state === "external" ? I`<p>${e.cardExternal}</p>` : null}
          ${t.state === "conflict" ? I`<p>${e.cardConflict}</p>` : null}
          ${t.withdrawn ? I`<p>${e.cardWithdrawn}</p>` : null}
          ${t.state === "yaml_pending" ? I`
            ${t.previous_url ? I`<p>${e.cardYamlRemove} <code>${t.previous_url}</code></p>` : null}
            ${t.resource_url ? I`<p>${e.cardYamlAdd}</p><pre>${`- url: ${t.resource_url}\n  type: module`}</pre>` : null}
          ` : null}
          ${t.state === "installed" ? I`
            <p>${e.cardSetup}
              <a class="upstream" href="https://www.home-assistant.io/dashboards/cards/#adding-cards-to-your-dashboard"
                target="_blank" rel="noopener noreferrer">${e.cardSetupDocs}</a>
            </p>
          ` : null}
        </div>
        <div class="actions">
          ${t.state === "yaml_pending" ? I`
            <button @click=${() => this.loadDashboardCards(this.page === "detail" ? this.device?.id : void 0)}>
              ${e.retry}
            </button>` : null}
          ${this.page === "detail" && t.candidate_digest ? I`
            <button class="primary" ?disabled=${this.cardBusy} @click=${() => this.changeDashboardCard(t, !1)}>
              ${t.installed_tag ? e.quirkUpdate : e.quirkInstall}
            </button>` : null}
          ${t.owned && t.state !== "yaml_pending" ? I`
            <button ?disabled=${this.cardBusy} @click=${() => this.changeDashboardCard(t, !0)}>
              ${e.quirkRemove}
            </button>` : null}
        </div>
      </article>`)}
    </section>`;
	}
	async changeQuirk(e) {
		if (!this.hass || !this.quirk || !this.device || this.quirkWorking) return;
		let t = this.selection, n = this.quirkPlan, r = this.device.id;
		if (e !== "confirm" || n) {
			this.quirkWorking = !0, this.quirkError = void 0;
			try {
				if (e === "install" || e === "update" || e === "remove") {
					let n = await Q(this.hass, "prepare_quirk", ye, {
						action: e,
						device_id: r
					});
					t === this.selection && (this.quirkPlan = n);
					return;
				}
				let i = await Q(this.hass, "approve_quirk", ve, {
					plan_id: n.plan_id,
					device_id: r
				});
				if (t !== this.selection) return;
				this.quirk = i.quirk ?? void 0, this.quirkPlan = void 0;
			} catch (e) {
				if (t === this.selection) {
					this.quirkPlan = void 0;
					let t = Z(e);
					this.quirkError = t === "custom_quirk_conflict" || t === "built_in_quirk_conflict" ? "quirkConflict" : t === "quirks_restart_required" ? "quirkRestartRequired" : t === "quirks_config_unavailable" ? "quirkConfigUnavailable" : "quirkFailed";
				}
			} finally {
				t === this.selection && (this.quirkWorking = !1);
			}
		}
	}
	openOfficialImport(e) {
		let t = this.blueprintStatuses[e]?.source_url;
		if (t && !this.blueprintBusy) {
			this.announcement = void 0;
			try {
				we(t);
			} catch {
				this.announcement = "blueprintFailed";
			}
		}
	}
	date(e) {
		return e ? new Date(e).toLocaleString("en") : this.text.notAvailable;
	}
	renderBlueprints() {
		let e = this.text;
		return this.deviceMatches.length ? I`
      <section aria-label=${e.blueprints}>
        <h3>${e.blueprints}</h3>
        <ul class="entries">${this.deviceMatches.map((t) => {
			let n = this.blueprintStatuses[t.id], r = n?.imported || this.installed.some((e) => e.extension_id === t.id), i = !r && this.catalog?.freshness === "fresh" && !t.test_only && !!n?.source_url;
			return I`<li class="card">
            <span>
              <b>${t.name}</b>
              <span class="muted">${r ? e.installed : e.quirkNotInstalled}</span>
              ${t.test_only ? I`<div class="fixture">${e.synthetic}</div>` : null}
              ${r ? I`<p class="muted">${e.updateInSettings}</p>` : null}
            </span>
            ${i ? I`<div class="actions">
              <button class="primary" ?disabled=${this.blueprintBusy}
                @click=${() => this.openOfficialImport(t.id)}>${e.import}</button>
            </div>` : null}
          </li>`;
		})}</ul>
      </section>
    ` : null;
	}
	renderQuirkSection() {
		let e = this.quirk;
		if (!e || !this.device || e.device_id !== this.device.id) return null;
		let t = this.text, n = this.quirkPlan, r = e.state === "idle" && !n, i = !!e.installed_version, a = {
			install: t.quirkInstall,
			update: t.quirkUpdate,
			remove: t.quirkRemove
		}, o = this.quirkError ? t[this.quirkError] : e.state === "recovery_required" ? t.quirkRecovery : e.state === "busy" ? t.quirkBusy : e.legacy_installed ? t.quirkLegacy : "";
		return I`
      <section aria-label=${t.quirks}>
        <h3>${t.quirks}</h3>
        <div class="card">
          <span>
            <b>${i ? t.quirkInstalled : t.quirkNotInstalled}</b>
            ${e.update_available ? I`<span class="muted update">${t.updateAvailable}</span>` : null}
            ${o ? I`<p role="status" class="notice">${o}</p>` : null}
          </span>
          <div class="actions">
            ${r && !i ? I`<button class="primary" ?disabled=${this.quirkWorking}
                @click=${() => this.changeQuirk("install")}>${t.quirkInstall}</button>` : null}
            ${r && i && e.update_available ? I`<button class="primary" ?disabled=${this.quirkWorking}
                @click=${() => this.changeQuirk("update")}>${t.quirkUpdate}</button>` : null}
            ${r && i ? I`<button ?disabled=${this.quirkWorking}
                @click=${() => this.changeQuirk("remove")}>${t.quirkRemove}</button>` : null}
          </div>
          ${n ? I`
            <aside class="actions">
              <strong>${a[n.action]}</strong>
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
		return t ? I`
      <button class="link" @click=${() => this.backToList()}>← ${e.backToDevices}</button>
      <div class="card device-hero">
        <div>
          <h2>${t.name}</h2>
          <p class="muted">${t.model ?? e.unknown} · ${t.integration.toUpperCase()}</p>
        </div>
      </div>
      ${this.detailLoading ? I`<p class="muted">${e.loading}</p>` : I`
        ${this.renderBlueprints()}
        ${this.renderQuirkSection()}
        ${this.renderDashboardCards()}
        ${!this.deviceMatches.length && !this.quirk && !this.cards.length ? I`<p class="muted">${e.noDevices}</p>` : null}
      `}
    ` : null;
	}
	renderList() {
		let e = this.text, t = this.query.trim().toLowerCase(), n = this.devices.filter((e) => [e.name, e.model ?? ""].some((e) => e.toLowerCase().includes(t))), r = this.devices.filter((e) => e.update_available).length;
		return I`
      <h2>${e.devices}</h2>
      <p class="summary">${this.devices.length} ${e.deviceSummary}${r ? I` · <span class="update">${r} ${e.updatesSummary}</span>` : null}</p>
      <div class="search">
        <label class="sr-only" for="query">${e.deviceSearch}</label>
        <input id="query" type="search" .value=${this.query} placeholder=${e.deviceSearch}
          @input=${(e) => {
			this.query = e.target.value;
		}}>
      </div>
      ${n.length ? I`<ul class="entries">${n.map((t) => I`
        <li><button class="entry card" @click=${() => this.openDevice(t)}>
          <span class="entry-body">
            <b>${t.name}</b>
            <span class="muted">${t.model ?? e.unknown} · ${t.integration.toUpperCase()}</span>
            <span class="muted">${t.compatible_count} ${e.extensionCount}${t.update_available ? I` · <span class="update">${e.updateAvailable}</span>` : null}</span>
          </span>
          <span class="entry-chevron" aria-hidden="true">›</span>
        </button></li>`)}</ul>` : I`<p>${t ? e.noSearch : e.noDevices}</p>`}
    `;
	}
	render() {
		let e = this.text, t = this.catalog;
		return I`
      <main>
        <header>
          <div class="brand-text">
            <h1>${e.title}</h1>
            ${this.hub && this.show === "ready" ? I`<span class="version">v${this.hub.app_version}</span>` : null}
          </div>
          ${this.show === "ready" ? I`
            <div class="menu">
              <button class="menu-toggle" type="button" aria-haspopup="menu"
                aria-expanded=${this.menuOpen ? "true" : "false"}
                aria-label=${e.moreActions}
                @click=${() => {
			this.menuOpen = !this.menuOpen;
		}}>⋮</button>
              ${this.menuOpen ? I`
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
        ${this.show === "error" ? I`<button @click=${this.load}>${e.retry}</button>` : null}
        ${this.show === "ready" && t ? I`
          ${this.page === "cards" ? I`
            <button class="link" @click=${() => this.backToList()}>← ${e.backToDevices}</button>
            ${this.renderDashboardCards() ?? I`<p>${e.noCards}</p>`}
          ` : this.page === "detail" ? this.renderDetail() : this.renderList()}
          <footer class="catalog-foot" data-state=${t.freshness} aria-live="polite">
            ${e[t.freshness]}
            ${t.last_checked_at ? I` · ${this.date(t.last_checked_at)}` : null}
            ${t.safe_error ? I` · ${e.freshnessError}` : null}
            ${this.blueprints.some((e) => e.test_only) ? I` · ${e.synthetic}` : null}
          </footer>
        ` : null}
      </main>
    `;
	}
};
customElements.get("sonoff-device-hub") || customElements.define("sonoff-device-hub", Oe);
