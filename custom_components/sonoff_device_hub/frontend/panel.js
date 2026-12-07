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
var y = globalThis, ae = (e) => e, b = y.trustedTypes, x = b ? b.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, S = "$lit$", C = `lit$${Math.random().toFixed(9).slice(2)}$`, w = "?" + C, oe = `<${w}>`, T = document, E = () => T.createComment(""), D = (e) => e === null || typeof e != "object" && typeof e != "function", O = Array.isArray, se = (e) => O(e) || typeof e?.[Symbol.iterator] == "function", k = "[ 	\n\f\r]", A = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, ce = /-->/g, le = />/g, j = RegExp(`>|${k}(?:([^\\s"'>=/]+)(${k}*=${k}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), ue = /'/g, de = /"/g, fe = /^(?:script|style|textarea|title)$/i, M = ((e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}))(1), N = Symbol.for("lit-noChange"), P = Symbol.for("lit-nothing"), F = /* @__PURE__ */ new WeakMap(), I = T.createTreeWalker(T, 129);
function L(e, t) {
	if (!O(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return x === void 0 ? t : x.createHTML(t);
}
var pe = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = A;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === A ? c[1] === "!--" ? o = ce : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = j) : (fe.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = j) : o = le : o === j ? c[0] === ">" ? (o = i ?? A, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? j : c[3] === "\"" ? de : ue) : o === de || o === ue ? o = j : o === ce || o === le ? o = A : (o = j, i = void 0);
		let d = o === j && e[t + 1].startsWith("/>") ? " " : "";
		a += o === A ? n + oe : l >= 0 ? (r.push(s), n.slice(0, l) + S + n.slice(l) + C + d) : n + C + (l === -2 ? t : d);
	}
	return [L(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, R = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = pe(t, n);
		if (this.el = e.createElement(l, r), I.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = I.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(S)) {
					let t = u[o++], n = i.getAttribute(e).split(C), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? he : r[1] === "?" ? ge : r[1] === "@" ? _e : V
					}), i.removeAttribute(e);
				} else e.startsWith(C) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (fe.test(i.tagName)) {
					let e = i.textContent.split(C), t = e.length - 1;
					if (t > 0) {
						i.textContent = b ? b.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], E()), I.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], E());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === w) c.push({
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
		let n = T.createElement("template");
		return n.innerHTML = e, n;
	}
};
function z(e, t, n = e, r) {
	if (t === N) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = D(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = z(e, i._$AS(e, t.values), i, r)), t;
}
var me = class {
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
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? T).importNode(t, !0);
		I.currentNode = r;
		let i = I.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new B(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new ve(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = I.nextNode(), a++);
		}
		return I.currentNode = T, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, B = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = P, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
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
		e = z(this, e, t), D(e) ? e === P || e == null || e === "" ? (this._$AH !== P && this._$AR(), this._$AH = P) : e !== this._$AH && e !== N && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? se(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== P && D(this._$AH) ? this._$AA.nextSibling.data = e : this.T(T.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = R.createElement(L(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new me(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = F.get(e.strings);
		return t === void 0 && F.set(e.strings, t = new R(e)), t;
	}
	k(t) {
		O(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(E()), this.O(E()), this, this.options)) : r = n[i], r._$AI(a), i++;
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
}, V = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = P, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = P;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = z(this, e, t, 0), a = !D(e) || e !== this._$AH && e !== N, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = z(this, r[n + o], t, o), s === N && (s = this._$AH[o]), a ||= !D(s) || s !== this._$AH[o], s === P ? e = P : e !== P && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === P ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, he = class extends V {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === P ? void 0 : e;
	}
}, ge = class extends V {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== P);
	}
}, _e = class extends V {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = z(this, e, t, 0) ?? P) === N) return;
		let n = this._$AH, r = e === P && n !== P || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== P && (n === P || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, ve = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		z(this, e);
	}
};
(0, y.litHtmlPolyfillSupport)?.(R, B), (y.litHtmlVersions ??= []).push("3.3.3");
var ye = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new B(t.insertBefore(E(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, H = globalThis, U = class extends v {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = ye(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return N;
	}
};
U._$litElement$ = !0, U.finalized = !0, H.litElementHydrateSupport?.({ LitElement: U }), (0, H.litElementPolyfillSupport)?.({ LitElement: U }), (H.litElementVersions ??= []).push("4.2.2");
// src/api.ts
function W(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function G(e) {
	return Array.isArray(e) && e.every((e) => typeof e == "string");
}
function be(e) {
	return W(e) && e.api_version === 1 && e.readiness === "ready" && typeof e.app_version == "string" && G(e.capabilities) && [
		"status",
		"catalog",
		"discovery",
		"diagnostics"
	].every((t) => e.capabilities.includes(t));
}
function xe(e) {
	if (!W(e)) return !1;
	let t = e.panel;
	return t === null || W(t) && typeof t.revision == "string" && /^[0-9a-f]{64}$/.test(t.revision) && typeof t.mount_id == "string" && /^[0-9a-f]{32}$/.test(t.mount_id) && typeof t.device_id == "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(t.device_id) && typeof t.command_scope == "string" && /^[a-z][a-z0-9_]{0,47}$/.test(t.command_scope);
}
function K(e) {
	if (!W(e)) return !1;
	let t = e.quirk, n = /^[a-f0-9]{40}([a-f0-9]{24})?$/;
	return t === null || W(t) && typeof t.extension_id == "string" && typeof t.available_version == "string" && n.test(t.available_version) && typeof t.legacy_installed == "boolean" && typeof t.update_available == "boolean" && typeof t.device_id == "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(t.device_id) && typeof t.device_model == "string" && t.device_model.length > 0 && (t.installed_version === null || typeof t.installed_version == "string" && n.test(t.installed_version)) && [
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
function Se(e) {
	return W(e) && typeof e.plan_id == "string" && /^[a-f0-9]{32}$/.test(e.plan_id) && [
		"install",
		"update",
		"remove"
	].includes(String(e.action)) && typeof e.version == "string" && /^[a-f0-9]{40}([a-f0-9]{24})?$/.test(e.version) && typeof e.sha256 == "string" && /^[a-f0-9]{64}$/.test(e.sha256) && e.restart_required === !0;
}
function q(e) {
	return W(e) && (e.revision === null || Number.isSafeInteger(e.revision)) && [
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
function Ce(e) {
	return W(e) && typeof e.id == "string" && typeof e.name == "string" && (e.model === null || typeof e.model == "string") && (e.integration === "zha" || e.integration === "mqtt") && [
		"compatible",
		"incompatible",
		"unknown"
	].includes(String(e.state)) && G(e.reasons) && Number.isSafeInteger(e.compatible_count) && Number(e.compatible_count) >= 0 && (e.update_available === void 0 || typeof e.update_available == "boolean");
}
function J(e) {
	return W(e) && typeof e.id == "string" && typeof e.name == "string" && typeof e.publisher == "string" && (e.license === void 0 || e.license === null || typeof e.license == "string") && typeof e.repository == "string" && typeof e.test_only == "boolean" && G(e.models) && W(e.selection) && [
		"available",
		"unavailable",
		"unknown",
		"revoked"
	].includes(String(e.selection.state)) && (e.selection.version === null || typeof e.selection.version == "string");
}
function we(e) {
	return W(e) && typeof e.description == "string" && (e.match === void 0 || W(e.match) && [
		"compatible",
		"incompatible",
		"unknown"
	].includes(String(e.match.state)) && G(e.match.reasons)) && J(e);
}
function Y(e) {
	return W(e) && typeof e.imported == "boolean" && (e.path === null || typeof e.path == "string") && (e.source_url === null || typeof e.source_url == "string") && e.remove_in_settings === !0;
}
function Te(e) {
	return W(e) && Array.isArray(e.items) && e.items.length <= 33 && e.items.every((e) => W(e) && typeof e.extension_id == "string" && (e.imported === void 0 || typeof e.imported == "boolean"));
}
function X(e) {
	return W(e) && typeof e.code == "string" ? e.code : void 0;
}
function Ee(e) {
	let t = `/config/blueprint/dashboard/import?blueprint_url=${encodeURIComponent(e)}`;
	window.history.pushState(null, "", t), window.dispatchEvent(new CustomEvent("location-changed", {
		detail: { replace: !1 },
		bubbles: !0,
		composed: !0
	}));
}
async function Z(e, t, n, r = {}) {
	let i = await e.callWS({
		type: "sonoff_device_hub/" + t,
		...r
	});
	if (!n(i)) throw Error("format");
	return i;
}
async function Q(e, t, n, r = {}) {
	for (let i = 0; i < 2; i += 1) {
		let a = [], o = /* @__PURE__ */ new Set(), s = null, c;
		try {
			do {
				let i = await Z(e, t, (e) => W(e) && Array.isArray(e.items) && e.items.length <= 100 && e.items.every(n) && (e.next_cursor === null || typeof e.next_cursor == "string") && typeof e.inventory_revision == "string" && (e.catalog_revision === null || Number.isSafeInteger(e.catalog_revision)), {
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
			if (i !== 0 || X(e) !== "stale_cursor") throw e;
		}
	}
	throw Error("format");
}
// src/strings.ts
var De = {
	devices: "My Devices",
	blueprints: "Blueprints",
	title: "SONOFF Device Hub",
	panel: "Device Panels",
	panelLoading: "Loading device panel…",
	panelError: "Unable to open this device panel.",
	quirks: "ZHA Quirks",
	quirkInstall: "Install",
	quirkUpdate: "Update",
	quirkRemove: "Uninstall",
	quirkRecovery: "An interrupted Quirk change could not finish. Retry Install or Uninstall.",
	quirkBusy: "A different administrator or Quirk has a pending change.",
	quirkFailed: "The Quirk operation could not be completed.",
	quirkConflict: "A custom ZHA quirk already matches this device. Remove it from the custom quirks folder, then retry.",
	quirkNotInstalled: "Not installed",
	quirkInstalledVersion: "Status",
	quirkLegacy: "This older installation can be uninstalled.",
	quirkDevice: "Target device",
	loading: "Loading Device Hub…",
	reconnecting: "Reconnecting to Home Assistant…",
	error: "Unable to load Device Hub data.",
	retry: "Retry",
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
	deviceSearch: "Search by device name or model",
	blueprintSearch: "Search by blueprint name or model",
	noDevices: "No eligible SONOFF devices found.",
	noBlueprints: "No blueprints in the verified catalog.",
	noSearch: "No results for this search.",
	selectDevice: "Select a device to view its matching blueprints.",
	selectBlueprint: "Select a blueprint to see details and compatibility.",
	compatible: "Compatible",
	incompatible: "Incompatible",
	unknown: "Unknown",
	available: "Available",
	unavailable: "No compatible release",
	revoked: "Release revoked",
	publisher: "Publisher",
	license: "License",
	source: "Source",
	models: "Supported models",
	version: "Available version",
	model: "Model",
	integration: "Integration",
	reasons: "Matching evidence",
	blueprintCount: "Compatible blueprints",
	extensionCount: "extensions",
	updateAvailable: "Update available",
	browseAll: "Browse all blueprints",
	synthetic: "Synthetic test metadata",
	deviceBlueprints: "Blueprints for this device",
	missing_evidence: "The device record is missing required matching evidence.",
	ambiguous_identity: "More than one curated identity matches the device record.",
	catalog_missing: "A verified catalog is needed to evaluate this device.",
	no_rule: "No curated model rule matches the device record.",
	no_blueprint: "No blueprint targets the matched model.",
	release_unavailable: "The matched model has no available release for this HA and Hub.",
	supported: "The device matches a curated model and an available release.",
	installed: "Imported",
	installedVersion: "Imported path",
	blueprintTarget: "Blueprint path",
	approve: "Confirm",
	cancel: "Cancel",
	digest: "SHA-256",
	sourceUrl: "Source URL",
	import: "Import",
	updateInSettings: "Already imported. Update or remove it in Settings → Automations & Scenes → Blueprints.",
	removeInSettings: "Remove this blueprint in Home Assistant Blueprint settings.",
	blueprintFailed: "The blueprint could not be opened for import.",
	blueprintStale: "The catalog must be verified online before importing."
}, $ = /* @__PURE__ */ new Map([["en", De]]);
function Oe(e) {
	let t = e?.toLowerCase().replaceAll("_", "-");
	return t && ($.get(t) ?? $.get(t.split("-")[0])) || De;
}
// src/panel.ts
var ke = class extends U {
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
		details: { state: !0 },
		deviceMatches: { state: !0 },
		requestedBlueprint: { state: !0 },
		blueprintDevice: { state: !0 },
		announcement: { state: !0 },
		refreshing: { state: !0 },
		lifecycle: { state: !0 },
		blueprintBusy: { state: !0 },
		installed: { state: !0 },
		managedOnly: { state: !0 },
		devicePanel: { state: !0 },
		embeddedPanel: { state: !0 },
		panelError: { state: !0 },
		quirk: { state: !0 },
		quirkPlan: { state: !0 },
		quirkWorking: { state: !0 },
		quirkError: { state: !0 }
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

    main { box-sizing: border-box; max-width: 72rem; margin: auto; padding: clamp(1rem, 3vw, 2.5rem); }
    h1, h2, h3, p { margin: 0; }
    h1 { font-size: clamp(1.45rem, 3vw, 2rem); line-height: 1.2; font-weight: 620; }
    h2 { font-size: 1.15rem; font-weight: 600; }
    h3 { font-size: 1rem; margin: 1.2rem 0 0.35rem; }
    header, .actions, .catalog-meta { display: flex; flex-wrap: wrap; gap: 0.55rem 1rem; }
    header { align-items: flex-start; justify-content: space-between; }
    .actions { align-items: center; }
    .version, .muted, dt, .catalog-meta { color: var(--hub-secondary); }
    .version { display: block; margin-block: 0.25rem; }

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

    .catalog {
      margin-block: 1.2rem;
      border: 1px solid var(--hub-edge);
      border-inline-start: 3px solid var(--hub-accent);
      border-radius: 0.45rem;
      background: var(--hub-surface);
      padding: 0.8rem 1rem;
    }
    .catalog[data-state=stale], .catalog[data-state=missing] {
      border-inline-start-color: var(--warning-color, #c47817);
    }
    .catalog-meta { margin-top: 0.25rem; font-size: 0.9rem; }
    .notice { min-height: 1.6rem; margin-block: 0.35rem; }
    nav { display: flex; flex-wrap: wrap; gap: 0.35rem; border-bottom: 1px solid var(--hub-edge); }
    nav button { border: 0; background: transparent; border-radius: 0; border-bottom: 3px solid transparent; }
    nav button[aria-pressed=true] { border-bottom-color: var(--hub-accent); font-weight: 650; }

    .search { margin-block: 1rem; }
    .search label { display: block; font-weight: 550; }
    .search input {
      width: min(100%, 28rem);
      margin-top: 0.3rem;
      min-height: 2.65rem;
      border: 1px solid var(--hub-edge);
      background: var(--hub-surface);
      padding: 0.4rem 0.75rem;
    }
    .content { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 1rem; align-items: start; }
    .entries, .facts { margin: 0; padding: 0; }
    .entries { list-style: none; }
    .entries li { margin-block: 0 0.35rem; }
    .entry { width: 100%; display: flex; flex-wrap: wrap; gap: 0.25rem 0.75rem; justify-content: space-between; }
    .entry[aria-pressed=true] { border-color: var(--hub-accent); box-shadow: inset 2px 0 var(--hub-accent); }
    .entry b { display: block; }
    .entry span, aside, dd { min-width: 0; overflow-wrap: anywhere; }
    aside { padding: 1rem; border: 1px solid var(--hub-edge); border-radius: 0.6rem; background: var(--hub-surface); }
    aside p { margin-block: 0.65rem; }
    aside h2 { margin-bottom: 0.35rem; }
    aside .description {
      margin-block: 0.85rem 1rem;
      font-size: 1.05rem;
      line-height: 1.6;
      white-space: pre-wrap;
    }
    .facts div { padding-block: 0.35rem; border-bottom: 1px solid var(--hub-edge); }
    dd { margin: 0; }
    dt { font-size: 0.85rem; }
    .reasons { padding-inline-start: 1.15rem; }
    .fixture { font-size: 0.85rem; color: var(--hub-secondary); margin-top: 0.25rem; }
    @media (max-width: 690px) { .content { grid-template-columns: minmax(0, 1fr); } }
    @media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto; } }
  `;
	connection;
	unsubscribePanel;
	panelRequest = 0;
	panelOpen = 0;
	sequence = 0;
	selection = 0;
	refreshMarker = 0;
	constructor() {
		super(), this.show = "loading", this.page = "devices", this.query = "", this.devices = [], this.blueprints = [], this.deviceMatches = [], this.refreshing = !1, this.blueprintBusy = !1, this.installed = [], this.managedOnly = !1, this.panelError = !1, this.quirkWorking = !1;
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
		return Oe(this.hass?.locale?.language || this.hass?.language);
	}
	syncConnection() {
		let e = this.isConnected ? this.hass?.connection : void 0;
		e !== this.connection && (this.sequence += 1, this.selection += 1, this.refreshMarker += 1, this.refreshing = !1, this.connection?.removeEventListener("ready", this.load), this.connection?.removeEventListener("disconnected", this.onDisconnect), this.unsubscribePanel?.().catch(() => {}), this.unsubscribePanel = void 0, this.clearDevicePanel(), this.connection = e, e?.addEventListener("ready", this.load), e?.addEventListener("disconnected", this.onDisconnect), e && (this.load(), e.subscribeEvents?.(this.loadDevicePanel, "sonoff_device_hub_device_panel_changed").then((t) => {
			e === this.connection ? (this.unsubscribePanel = t, this.loadDevicePanel()) : t().catch(() => {});
		}).catch(() => {})));
	}
	onDisconnect = () => {
		this.sequence += 1, this.selection += 1, this.refreshMarker += 1, this.refreshing = !1, this.clearDevicePanel(), this.show = "reconnecting";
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
			let n = await Z(e, "get_status", be);
			if (t !== this.sequence) return;
			let r = await Z(e, "get_catalog_status", q);
			for (let n = 0; r.outcome === "refreshing" && n < 44; n += 1) {
				if (await new Promise((e) => setTimeout(e, 500)), t !== this.sequence) return;
				r = await Z(e, "get_catalog_status", q);
			}
			let [i, a, o, s] = await Promise.all([
				Q(e, "list_devices", Ce),
				Q(e, "list_extensions", J),
				Z(e, "list_blueprint_installations", Te).catch(() => ({ items: [] })),
				Z(e, "get_quirk", K).catch(() => ({ quirk: null }))
			]);
			if (t !== this.sequence) return;
			this.hub = n, this.catalog = r, this.devices = i, this.blueprints = a, this.installed = o.items, this.quirk = s.quirk ?? void 0, this.quirkPlan = void 0, this.quirkWorking = !1, this.quirkError = void 0, this.page === "quirks" && !this.quirk && this.setPage("devices"), this.device = void 0, this.blueprintDevice = void 0, this.requestedBlueprint = void 0, this.details = void 0, this.managedOnly = !1, this.lifecycle = void 0, this.deviceMatches = [], this.show = "ready", this.loadDevicePanel();
		} catch {
			t === this.sequence && (this.show = "error");
		}
	};
	clearDevicePanel() {
		this.panelRequest += 1, this.devicePanel = void 0, this.page === "panel" && this.setPage("devices");
	}
	loadDevicePanel = async () => {
		if (!this.hass || !this.connection?.connected) return;
		let e = ++this.panelRequest;
		try {
			let { panel: t } = await Z(this.hass, "get_device_panel", xe);
			if (e !== this.panelRequest || t?.revision === this.devicePanel?.revision && t?.device_id === this.devicePanel?.device_id && t?.command_scope === this.devicePanel?.command_scope && t?.mount_id === this.devicePanel?.mount_id) return;
			if (!t) {
				this.clearDevicePanel();
				return;
			}
			this.devicePanel = t, this.page === "panel" && this.setPage("panel");
		} catch {
			e === this.panelRequest && this.clearDevicePanel();
		}
	};
	async openDevicePanel(e) {
		let t = ++this.panelOpen;
		try {
			if (await import(
				/* @vite-ignore */
				`/api/sonoff_device_hub/device-panel/${e.revision}/mount.js`
), t !== this.panelOpen || e !== this.devicePanel || !this.hass) return;
			let n = `sonoff-hub-device-panel-${e.revision}`;
			if (!customElements.get(n)) throw Error("missing_device_panel");
			let r = document.createElement(n);
			r.context = Object.freeze({
				api: 1,
				deviceId: e.device_id,
				invoke: async (n, r) => {
					if (!this.hass || !this.connection?.connected || t !== this.panelOpen || ![
						"read",
						"prepare",
						"approve"
					].includes(n)) throw Error("device_panel_unavailable");
					return this.hass.callWS({
						...r,
						type: `sonoff_device_hub/${e.command_scope}/${n}`,
						device_id: e.device_id
					});
				}
			}), this.embeddedPanel = r;
		} catch {
			t === this.panelOpen && (this.panelError = !0);
		}
	}
	refresh = async () => {
		if (!this.hass || this.refreshing) return;
		let e = this.sequence, t = ++this.refreshMarker;
		this.refreshing = !0, this.announcement = void 0;
		try {
			let t = await Z(this.hass, "refresh_catalog", q);
			if (e !== this.sequence) return;
			this.announcement = t.outcome === "rate_limited" ? "rateLimit" : t.outcome === "error" ? "refreshError" : void 0, await this.load();
		} catch {
			e === this.sequence && (this.announcement = "refreshError");
		} finally {
			t === this.refreshMarker && (this.refreshing = !1);
		}
	};
	download = async () => {
		if (this.hass) try {
			let e = await this.hass.fetchWithAuth("/api/sonoff_device_hub/diagnostics");
			if (!e.ok) throw Error("download");
			let t = await e.blob();
			if (t.size > 262144 || !t.type.includes("application/json")) throw Error("format");
			let n = /filename="(sonoff-device-hub-diagnostics-[0-9]{8}T[0-9]{6}Z\.json)"/.exec(e.headers.get("Content-Disposition") || "")?.[1], r = URL.createObjectURL(t), i = document.createElement("a");
			i.href = r, i.download = n || "sonoff-device-hub-diagnostics.json", i.click(), setTimeout(() => URL.revokeObjectURL(r), 0);
		} catch {
			this.announcement = "downloadError";
		}
	};
	setPage(e) {
		this.selection += 1, this.panelOpen += 1, this.embeddedPanel = void 0, this.panelError = !1, this.quirkPlan = void 0, this.quirkWorking = !1, this.quirkError = void 0, this.page = e, this.query = "", this.requestedBlueprint = void 0, this.blueprintDevice = void 0, this.details = void 0, this.lifecycle = void 0, this.managedOnly = !1, this.device = void 0, this.deviceMatches = [], e === "panel" && this.devicePanel && this.openDevicePanel(this.devicePanel);
	}
	async changeQuirk(e) {
		if (!this.hass || !this.quirk || this.quirkWorking) return;
		let t = this.selection, n = this.quirkPlan;
		if (e !== "confirm" || n) {
			this.quirkWorking = !0, this.quirkError = void 0;
			try {
				if (e === "install" || e === "update" || e === "remove") {
					let n = await Z(this.hass, "prepare_quirk", Se, { action: e });
					t === this.selection && (this.quirkPlan = n);
					return;
				}
				let r = await Z(this.hass, "approve_quirk", K, { plan_id: n.plan_id });
				if (t !== this.selection) return;
				this.quirk = r.quirk ?? void 0, this.quirkPlan = void 0, this.quirk || this.setPage("devices");
			} catch (e) {
				if (t === this.selection) {
					this.quirkPlan = void 0;
					let t = X(e);
					this.quirkError = t === "custom_quirk_conflict" || t === "built_in_quirk_conflict" ? "quirkConflict" : "quirkFailed";
				}
			} finally {
				t === this.selection && (this.quirkWorking = !1);
			}
		}
	}
	renderQuirk() {
		let e = this.quirk;
		if (!e) return null;
		let t = this.text, n = this.quirkPlan, r = e.state === "idle" && !n, i = {
			install: t.quirkInstall,
			update: t.quirkUpdate,
			remove: t.quirkRemove
		}, a = !!e.installed_version;
		return M`
      <section aria-label=${t.quirks}>
        <h2>${e.extension_id}</h2>
        <dl class="facts">
          <div><dt>${t.quirkDevice}</dt><dd>${e.device_model} · ${e.device_id}</dd></div>
          <div><dt>${t.quirkInstalledVersion}</dt><dd>${a ? t.installed : t.quirkNotInstalled}</dd></div>
        </dl>
        <p role="status" class="notice">${this.quirkError ? t[this.quirkError] : e.state === "recovery_required" ? t.quirkRecovery : e.state === "busy" ? t.quirkBusy : e.legacy_installed ? t.quirkLegacy : ""}</p>
        <div class="actions">
          ${r && !a ? M`<button ?disabled=${this.quirkWorking} @click=${() => this.changeQuirk("install")}>${t.quirkInstall}</button>` : null}
          ${r && a && e.update_available ? M`<button ?disabled=${this.quirkWorking} @click=${() => this.changeQuirk("update")}>${t.quirkUpdate}</button>` : null}
          ${r && a ? M`<button ?disabled=${this.quirkWorking} @click=${() => this.changeQuirk("remove")}>${t.quirkRemove}</button>` : null}
        </div>
        ${n ? M`
          <aside>
            <h3>${i[n.action]}</h3>
            <button ?disabled=${this.quirkWorking} @click=${() => this.changeQuirk("confirm")}>${t.approve}</button>
            <button ?disabled=${this.quirkWorking} @click=${() => {
			this.quirkPlan = void 0;
		}}>${t.cancel}</button>
          </aside>
        ` : null}
      </section>
    `;
	}
	async openDevice(e) {
		if (!this.hass) return;
		let t = ++this.selection;
		this.device = e, this.deviceMatches = [], this.announcement = void 0;
		try {
			let n = await Q(this.hass, "list_extensions", J, { device_id: e.id });
			t === this.selection && (this.deviceMatches = n);
		} catch (e) {
			t === this.selection && (this.announcement = "error", X(e) === "not_found" && await this.load());
		}
	}
	async openBlueprint(e, t) {
		if (!this.hass) return;
		let n = ++this.selection;
		this.page = "blueprints", this.requestedBlueprint = e.id, this.blueprintDevice = t, this.details = void 0, this.lifecycle = void 0, this.managedOnly = !1, this.announcement = void 0;
		try {
			let r = await Z(this.hass, "get_extension", we, {
				extension_id: e.id,
				...t ? { device_id: t } : {}
			});
			if (n !== this.selection) return;
			if (this.details = r, !r.test_only) {
				let e = await Z(this.hass, "get_blueprint_lifecycle", Y, { extension_id: r.id });
				n === this.selection && (this.lifecycle = e);
			}
		} catch {
			n === this.selection && (this.announcement = "error");
		}
	}
	async openInstalled(e) {
		let t = this.blueprints.find((t) => t.id === e);
		if (t) {
			await this.openBlueprint(t);
			return;
		}
		if (!this.hass) return;
		let n = ++this.selection;
		this.requestedBlueprint = e, this.details = void 0, this.lifecycle = void 0, this.managedOnly = !0;
		try {
			let t = await Z(this.hass, "get_blueprint_lifecycle", Y, { extension_id: e });
			n === this.selection && (this.lifecycle = t);
		} catch (e) {
			n === this.selection && this.showBlueprintError(e);
		}
	}
	openOfficialImport() {
		let e = this.lifecycle?.source_url;
		if (e && !this.blueprintBusy) {
			this.announcement = void 0;
			try {
				Ee(e);
			} catch {
				this.announcement = "blueprintFailed";
			}
		}
	}
	showBlueprintError(e) {
		let t = X(e);
		this.announcement = t === "stale_catalog" ? "blueprintStale" : t === "remove_in_settings" ? "removeInSettings" : "blueprintFailed";
	}
	blueprintActions(e) {
		let t = this.lifecycle, n = this.text;
		return t ? t.imported ? M`<p class="muted">${n.updateInSettings}</p>` : this.catalog?.freshness === "fresh" && !e?.test_only && t.source_url ? M`
      <p class="actions">
        <button ?disabled=${this.blueprintBusy} @click=${() => this.openOfficialImport()}>${n.import}</button>
      </p>` : null : null;
	}
	date(e) {
		return e ? new Date(e).toLocaleString("en") : this.text.notAvailable;
	}
	reasons(e) {
		let t = this.text;
		return M`<ul class="reasons">${e.map((e) => M`<li>${Object.hasOwn(t, e) ? t[e] : t.unknown}</li>`)}</ul>`;
	}
	deviceDetail() {
		let e = this.text;
		if (!this.device) return M`<p class="muted">${e.selectDevice}</p>`;
		let t = this.device;
		return M`
      <h2>${t.name}</h2>
      <dl class="facts">
        <div><dt>${e.model}</dt><dd>${t.model ?? e.unknown}</dd></div>
        <div><dt>${e.integration}</dt><dd>${t.integration.toUpperCase()}</dd></div>
        <div><dt>${e.blueprintCount}</dt><dd>${t.compatible_count}</dd></div>
      </dl>
      <h3>${e.reasons}</h3>${this.reasons(t.reasons)}
      ${this.deviceMatches.length ? M`<h3>${e.deviceBlueprints}</h3>
        <ul class="entries">${this.deviceMatches.map((e) => M`
          <li><button class="entry" @click=${() => this.openBlueprint(e, t.id)}>
            ${e.name}
          </button></li>`)}</ul>` : null}
    `;
	}
	blueprintDetail() {
		let e = this.text;
		if (this.managedOnly) return M`<h2>${this.requestedBlueprint}</h2>${this.blueprintActions()}`;
		if (!this.details) return M`<p class="muted">${this.requestedBlueprint && !this.announcement ? e.loading : e.selectBlueprint}</p>`;
		let t = this.details;
		return M`
      <h2>${t.name}</h2>
      ${t.test_only ? M`<div class="fixture">${e.synthetic}</div>` : null}
      <p class="muted">${t.models.join(", ")}</p>
      ${t.match ? M`<h3>${e[t.match.state]}</h3>${this.reasons(t.match.reasons)}
        <button @click=${() => this.setPage("blueprints")}>${e.browseAll}</button>` : null}
      ${this.blueprintActions(t)}
    `;
	}
	render() {
		let e = this.text, t = this.catalog, n = this.query.trim().toLowerCase(), r = this.devices.filter((e) => [e.name, e.model ?? ""].some((e) => e.toLowerCase().includes(n))), i = new Set(this.installed.map((e) => e.extension_id)), a = this.blueprints.filter((e) => [e.name, ...e.models].some((e) => e.toLowerCase().includes(n))), o = this.installed.filter((e) => !this.blueprints.some((t) => t.id === e.extension_id) && e.extension_id.toLowerCase().includes(n));
		return M`
      <main>
        <header>
          <div><h1>${e.title}</h1>${this.hub && this.show === "ready" ? M`<span class="version">${this.hub.app_version}</span>` : null}</div>
          ${this.show === "ready" ? M`<div class="actions">
            <button ?disabled=${this.refreshing} @click=${this.refresh}>${e.refresh}</button>
            <button @click=${this.download}>${e.download}</button>
          </div>` : null}
        </header>
        <div role="status" class="notice">
          ${this.show === "ready" ? this.refreshing ? e.refreshing : this.announcement ? e[this.announcement] : "" : e[this.show]}
        </div>
        ${this.show === "error" ? M`<button @click=${this.load}>${e.retry}</button>` : null}
        ${this.show === "ready" && t ? M`
          <section class="catalog" data-state=${t.freshness} aria-live="polite">
            <strong>${e[t.freshness]}</strong>
            ${t.safe_error ? M`<p>${e.freshnessError}</p>` : null}
            <div class="catalog-meta">
              <span>${e.lastChecked} ${this.date(t.last_checked_at)}</span>
              ${t.revision === null ? null : M`<span>${e.revision} ${t.revision}</span>`}
            </div>
            ${this.blueprints.some((e) => e.test_only) ? M`<div class="fixture">${e.synthetic}</div>` : null}
          </section>
          <nav aria-label=${e.title}>
            <button aria-pressed=${this.page === "devices"} @click=${() => this.setPage("devices")}>${e.devices}</button>
            <button aria-pressed=${this.page === "blueprints"} @click=${() => this.setPage("blueprints")}>${e.blueprints}</button>
            ${this.quirk ? M`
              <button aria-pressed=${this.page === "quirks"} @click=${() => this.setPage("quirks")}>${e.quirks}</button>
            ` : null}
            ${this.devicePanel ? M`
              <button aria-pressed=${this.page === "panel"} @click=${() => this.setPage("panel")}>${e.panel}</button>
            ` : null}
          </nav>
          ${this.page === "quirks" ? this.renderQuirk() : this.page === "panel" ? M`
            <section aria-label=${e.panel}>
              ${this.embeddedPanel ?? M`<p role="status">${this.panelError ? e.panelError : e.panelLoading}</p>`}
            </section>
          ` : M`
          <div class="search">
            <label for="query">${this.page === "devices" ? e.deviceSearch : e.blueprintSearch}</label>
            <input id="query" type="search" .value=${this.query}
              @input=${(e) => {
			this.query = e.target.value;
		}}>
          </div>
          <div class="content">
            <section aria-label=${e[this.page]}>
              ${this.page === "devices" ? M`
                ${r.length ? M`<ul class="entries">${r.map((t) => M`
                  <li><button class="entry" aria-pressed=${t.id === this.device?.id}
                      @click=${() => this.openDevice(t)}>
                    <span><b>${t.name}</b><span class="muted">${t.model ?? e.unknown} · ${t.integration.toUpperCase()}</span></span>
                    <span>${t.compatible_count} ${e.extensionCount}${t.update_available ? M` · <em>${e.updateAvailable}</em>` : null}</span>
                  </button></li>`)}</ul>` : M`<p>${n ? e.noSearch : e.noDevices}</p>`}
              ` : M`
                ${a.length ? M`<ul class="entries">${a.map((t) => M`
                  <li><button class="entry" aria-pressed=${t.id === this.requestedBlueprint}
                      @click=${() => this.openBlueprint(t, t.id === this.requestedBlueprint ? this.blueprintDevice : void 0)}>
                    <span><b>${t.name}</b><span class="muted">${t.models.join(", ")}</span></span>
                    <span>${i.has(t.id) ? e.installed : e.available}</span>
                  </button></li>`)}</ul>` : M`<p>${n ? e.noSearch : e.noBlueprints}</p>`}
                ${o.length ? M`
                  <h3>${e.installed}</h3>
                  <ul class="entries">${o.map((t) => M`
                    <li><button class="entry" aria-pressed=${t.extension_id === this.requestedBlueprint}
                        @click=${() => this.openInstalled(t.extension_id)}>
                      <b>${t.extension_id}</b>
                      <span>${e.installed}</span>
                    </button></li>`)}</ul>` : null}
              `}
            </section>
            <aside aria-live="polite">${this.page === "devices" ? this.deviceDetail() : this.blueprintDetail()}</aside>
          </div>
          `}
        ` : null}
      </main>
    `;
	}
};
customElements.get("sonoff-device-hub") || customElements.define("sonoff-device-hub", ke);
