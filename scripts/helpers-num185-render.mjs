import fs from "node:fs";
import ts from "typescript";
import * as THREE from "three";
import { createJiti } from "jiti";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("..", import.meta.url));
export const jiti = createJiti(import.meta.url, { alias: { "@": root + "src" } });
export const read = (p) => fs.readFileSync(root + p, "utf8");

/** Transpile selected declarations from a game component without loading the browser-only game. */
export function extract(file, names, scope) {
  const src = read(file);
  const ast = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found = new Map();
  for (const st of ast.statements) {
    if (ts.isFunctionDeclaration(st) && st.name && names.includes(st.name.text)) found.set(st.name.text, st.getText(ast).replace(/^export\s+/, ""));
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && names.includes(d.name.text)) found.set(d.name.text, "const " + d.getText(ast) + ";");
      }
    }
  }
  for (const n of names) if (!found.has(n)) throw new Error("Missing " + n + " in " + file);
  const code = ts.transpileModule(names.map((n) => found.get(n)).join("\n") + "\nreturn {" + names.join(",") + "};", {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React },
  }).outputText;
  const React = { Fragment: "fragment", createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }) };
  const env = { THREE, React, ...scope };
  return new Function(...Object.keys(env), code)(...Object.values(env));
}

/** Expand a component into three.js meshes using its actual geometry and transforms. */
export function toScene(node, parent = new THREE.Group()) {
  if (Array.isArray(node)) { for (const n of node) toScene(n, parent); return parent; }
  if (!node || typeof node !== "object") return parent;
  const { type, props } = node;
  if (type === "fragment") return toScene(props.children, parent);
  if (typeof type === "function") return toScene(type(props), parent);
  let obj = null;
  if (type === "group") obj = new THREE.Group();
  if (type === "mesh") obj = new THREE.Mesh();
  if (type === "boxGeometry") { parent.geometry = new THREE.BoxGeometry(...props.args); return parent; }
  if (type === "shapeGeometry") { parent.geometry = new THREE.ShapeGeometry(...props.args); return parent; }
  if (!obj) return parent;
  obj.name = props.name || type;
  if (props.position) obj.position.set(...props.position);
  if (props.rotation) obj.rotation.set(...props.rotation);
  if (type === "mesh") obj.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  parent.add(obj);
  toScene(props.children, obj);
  parent.updateMatrixWorld(true);
  return parent;
}
