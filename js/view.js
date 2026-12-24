// A tiny renderer. The screens are plain HTML in index.html with four additions:
//   {{ name }}                text from the values made in screens.js
//   :attribute="..{{ name }}" an attribute with a value in it
//   @click, @input="name"     what to run on a tap or on typing
//   <show when="name">, <each of="list" as="item">   a part that comes and goes, and a part that repeats
// Drawing again only touches what changed, so typing, scrolling and focus are left alone.
const HOLE = /\{\{\s*([\w.]+)\s*\}\}/g;

const lookup = (path) => { const [first, ...rest] = path.split('.'); return (scope) => rest.reduce((v, key) => v == null ? v : v[key], scope[first]); };
function textOf(source) {
  const parts = source.split(HOLE).map((part, i) => i % 2 ? lookup(part) : () => part);
  return (scope) => parts.map((part) => part(scope) ?? '').join('');
}

let nextId = 0;
/* Turns a template node into a function that adds its nodes to `out`. Keys keep a node matched to itself between drawings. */
function compile(node) {
  const id = ++nextId;
  if (node.nodeType === Node.TEXT_NODE) {
    if (!node.data.trim()) return null;
    const text = textOf(node.data);
    return (scope, out, key) => out.push({ key: `${id}${key}`, text: text(scope) });
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  const inside = [...node.childNodes].map(compile).filter(Boolean), all = (scope, out, key) => inside.forEach((f) => f(scope, out, key));
  if (node.localName === 'show') {
    const when = lookup(node.getAttribute('when'));
    return (scope, out, key) => { if (when(scope)) all(scope, out, key); };
  }
  if (node.localName === 'each') {
    const list = lookup(node.getAttribute('of')), as = node.getAttribute('as');
    return (scope, out, key) => (list(scope) || []).forEach((item, i) => all({ ...scope, [as]: item }, out, `${key}-${i}`));
  }
  const blank = node.cloneNode(false), values = [], events = [];
  [...node.attributes].forEach(({ name, value }) => {
    if (name[0] === ':') { values.push([name.slice(1), textOf(value)]); blank.removeAttribute(name); }
    if (name[0] === '@') { events.push([name.slice(1), lookup(value)]); blank.removeAttribute(name); }
  });
  return (scope, out, key) => {
    const children = [];
    all(scope, children, key);
    out.push({ key: `${id}${key}`, blank, values: values.map(([name, f]) => [name, f(scope)]), events: events.map(([name, f]) => [name, f(scope)]), children });
  };
}

export function setValue(el, name, value) {
  if (name === 'value') { if (el.value !== value) el.value = value; return; }
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
function make(v) {
  if (v.text !== undefined) return document.createTextNode(v.text);
  const el = document.importNode(v.blank, false);
  el.run = {};
  v.events.forEach(([name]) => el.addEventListener(name, (e) => el.run[name] && el.run[name](e)));
  return el;
}
function patch(parent, wanted) {
  const old = new Map([...parent.childNodes].map((n) => [n.key, n]));
  let before = parent.firstChild;
  wanted.forEach((v) => {
    let node = old.get(v.key);
    if (node) old.delete(v.key); else { node = make(v); node.key = v.key; }
    if (node === before) before = before.nextSibling; else parent.insertBefore(node, before);
    if (v.text !== undefined) { if (node.data !== v.text) node.data = v.text; return; }
    v.events.forEach(([name, f]) => { node.run[name] = f; });
    patch(node, v.children);
    v.values.forEach(([name, value]) => setValue(node, name, value));
  });
  old.forEach((n) => n.remove());
}

/* Draws the template into `root`; call the function it returns with new values to draw again. */
export function mount(template, root) {
  const parts = [...template.content.childNodes].map(compile).filter(Boolean);
  return (values) => { const out = []; parts.forEach((f) => f(values, out, '')); patch(root, out); };
}
