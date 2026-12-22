"use strict";
const $ = (id) => document.getElementById(id);
const extensions = [1, 2, 3].map((i) => $("ext" + i));
const dialog = $("modal"),
  form = dialog.querySelector("form");
let rows = [],
  current = null,
  action = "",
  busy = false,
  loaded = false;
const normalize = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const digits = (s) => s.replace(/\D/g, "");
function el(type, text, css) {
  const item = document.createElement(type);
  if (text) item.textContent = text;
  if (css) item.className = css;
  return item;
}
function contactLink(label, kind, number) {
  const link = el("a", label, kind);
  link.setAttribute("aria-label", label + " · " + number);
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg"),
    path = document.createElementNS(ns, "path");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "19");
  svg.setAttribute("height", "19");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute(
    "d",
    kind === "dial"
      ? "M6 3H4a2 2 0 0 0-2 2c1 9 8 16 17 17a2 2 0 0 0 2-2v-3l-5-2-2 2a16 16 0 0 1-7-7l2-2-2-5Z"
      : "M4 17a9.5 9.5 0 1 1 3 3l-5 2Z M8 10h8M8 14h5",
  );
  for (const [k, v] of Object.entries({
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.8",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  }))
    path.setAttribute(k, v);
  svg.append(path);
  link.prepend(svg);
  return link;
}
function render() {
  const q = normalize($("search").value),
    n = digits(q);
  const matches = rows.filter(
    (r) =>
      normalize(r.nombre).includes(q) ||
      (n &&
        (digits(r.telefono).includes(n) ||
          r.internos?.some((ext) => ext.includes(n)))),
  );
  $("count").textContent = rows.length + " / 100";
  $("add").disabled = busy || !loaded || rows.length >= 100;
  $("status").textContent = !loaded
    ? ""
    : !rows.length
      ? "Todavía no hay números. Agregá el primero para empezar."
      : q
        ? matches.length + " coincidencias"
        : rows.length === 100
          ? "Agenda completa. Quitá un número para agregar otro."
          : "Tocá un número para llamar.";
  const list = $("list");
  list.replaceChildren();
  for (const r of matches) {
    const card = el("article"),
      info = el("div", "", "info"),
      buttons = el("div", "", "actions");
    const call = el("a", r.telefono);
    call.href = "tel:" + r.telefono;
    if (r.nombre) info.append(el("strong", r.nombre));
    info.append(call);
    if (r.internos?.length) {
      const tags = el("div", "", "tags");
      for (const ext of r.internos) tags.append(el("span", "Int. " + ext));
      info.append(tags);
    }
    const dial = contactLink("Llamar", "dial", r.telefono);
    dial.href = call.href;
    buttons.append(dial);
    const num = digits(r.telefono);
    if (num.length >= 7) {
      const wa = contactLink("WhatsApp", "whatsapp", r.telefono);
      wa.href =
        "https://wa.me/" +
        (!r.telefono.startsWith("+") && num.length === 10 ? "549" : "") +
        num;
      wa.target = "_blank";
      wa.rel = "noreferrer";
      buttons.append(wa);
    } else {
      const unavailable = contactLink("WhatsApp", "whatsapp", r.telefono);
      unavailable.setAttribute("aria-disabled", "true");
      unavailable.title = "Falta el número completo para WhatsApp";
      buttons.append(unavailable);
    }
    for (const op of ["editar", "quitar"]) {
      const btn = el(
        "button",
        op === "editar" ? "Editar" : "Quitar",
        op === "quitar" ? "danger" : "",
      );
      btn.addEventListener("click", () => openForm(op, r));
      buttons.append(btn);
    }
    const icon = el(
      "span",
      Array.from(r.nombre)[0]?.toUpperCase() || "#",
      "avatar",
    );
    icon.setAttribute("aria-hidden", "true");
    card.append(icon, info, buttons);
    list.append(card);
  }
}
function openForm(op, r = null) {
  if (busy) return;
  current = r;
  action = op;
  const remove = op === "quitar";
  $("title").textContent = remove
    ? "¿Quitar este número?"
    : r
      ? "Editar contacto"
      : "Agregar número";
  $("name").value = r?.nombre || "";
  $("tel").value = r?.telefono || "";
  extensions.forEach((input, i) => {
    input.value = r?.internos?.[i] || "";
    input.disabled = remove;
  });
  $("fields").hidden = remove;
  $("tel").required = !remove;
  $("message").textContent = remove
    ? [r.nombre, r.telefono].filter(Boolean).join(" · ") +
      " — Se quitará para todos."
    : "El número quedará visible para cualquiera con el enlace.";
  $("warning").textContent = "";
  $("ok").textContent = remove ? "Quitar para todos" : "Guardar";
  $("ok").className = remove ? "danger" : "primary";
  dialog.showModal();
  $(remove ? "cancel" : "tel").focus();
}
async function request(op = "listar") {
  if (busy) return;
  busy = true;
  const writing = op !== "listar",
    feedback = writing ? $("warning") : $("error");
  feedback.textContent = "";
  $("refresh").disabled =
    $("ok").disabled =
    $("cancel").disabled =
    $("add").disabled =
      true;
  try {
    const payload = writing
      ? {
          accion: op,
          ficha: current?.id || null,
          version_actual: current?.revision || null,
          alias_publico: $("name").value.trim(),
          numero: $("tel").value.trim(),
          extensiones: extensions.map((x) => x.value.trim()).filter(Boolean),
        }
      : { accion: "listar" };
    const res = await fetch(
      "https://epeyqrtnuqaydqbffihs.supabase.co/rest/v1/rpc/artear_internos",
      {
        method: "POST",
        credentials: "omit",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          apikey: "sb_publishable_viaiB00u5pCuwrEApaOgQA_JMx0AQhD",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(16000),
      },
    );
    const data = await res.json();
    if (!res.ok || !Array.isArray(data)) {
      feedback.textContent =
        data?.code === "P0001"
          ? data.message
          : "No se pudo completar la operación. Actualizá la lista.";
      return;
    }
    loaded = true;
    rows = data;
    if (writing) {
      dialog.close();
      $("search").value = "";
      $("error").textContent = "";
    }
  } catch {
    feedback.textContent =
      "No se pudo confirmar la operación. Revisá la conexión y actualizá antes de reintentar.";
  } finally {
    busy = false;
    $("refresh").disabled = $("ok").disabled = $("cancel").disabled = false;
    render();
  }
}
$("add").onclick = () => openForm("agregar");
$("refresh").onclick = () => request();
$("search").oninput = render;
$("cancel").onclick = () => dialog.close();
dialog.oncancel = (e) => {
  if (busy) e.preventDefault();
};
form.onsubmit = (e) => {
  e.preventDefault();
  request(action);
};
window.addEventListener("focus", () => {
  if (!dialog.open) request();
});
setInterval(() => {
  if (
    !document.hidden &&
    !dialog.open &&
    !$("list").contains(document.activeElement)
  )
    request();
}, 60000);
request();
