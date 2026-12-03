import "server-only";
import { findPack, type PackId } from "@/lib/lessons-shared";

// Le contenu des leçons (les fichiers HTML du coach, dans src/content/lessons).
// Chaque module n'est chargé que quand un membre qui y a droit l'ouvre.

const LOADERS: Partial<Record<PackId, Record<number, () => Promise<{ default: string }>>>> = {
  A1: {
    1: () => import("@/content/lessons/a1/m01"),
    2: () => import("@/content/lessons/a1/m02"),
    3: () => import("@/content/lessons/a1/m03"),
    4: () => import("@/content/lessons/a1/m04"),
    5: () => import("@/content/lessons/a1/m05"),
    6: () => import("@/content/lessons/a1/m06"),
    7: () => import("@/content/lessons/a1/m07"),
    8: () => import("@/content/lessons/a1/m08"),
    9: () => import("@/content/lessons/a1/m09"),
    10: () => import("@/content/lessons/a1/m10"),
    11: () => import("@/content/lessons/a1/m11"),
  },
  A2: {
    1: () => import("@/content/lessons/a2/m01"),
    2: () => import("@/content/lessons/a2/m02"),
    3: () => import("@/content/lessons/a2/m03"),
    4: () => import("@/content/lessons/a2/m04"),
    5: () => import("@/content/lessons/a2/m05"),
    6: () => import("@/content/lessons/a2/m06"),
    7: () => import("@/content/lessons/a2/m07"),
    8: () => import("@/content/lessons/a2/m08"),
    9: () => import("@/content/lessons/a2/m09"),
    10: () => import("@/content/lessons/a2/m10"),
    11: () => import("@/content/lessons/a2/m11"),
  },
  B1: {
    1: () => import("@/content/lessons/b1/m01"),
    2: () => import("@/content/lessons/b1/m02"),
    3: () => import("@/content/lessons/b1/m03"),
    4: () => import("@/content/lessons/b1/m04"),
    5: () => import("@/content/lessons/b1/m05"),
    6: () => import("@/content/lessons/b1/m06"),
    7: () => import("@/content/lessons/b1/m07"),
    8: () => import("@/content/lessons/b1/m08"),
    9: () => import("@/content/lessons/b1/m09"),
    10: () => import("@/content/lessons/b1/m10"),
    11: () => import("@/content/lessons/b1/m11"),
  },
  B2: {
    1: () => import("@/content/lessons/b2/m01"),
    2: () => import("@/content/lessons/b2/m02"),
    3: () => import("@/content/lessons/b2/m03"),
    4: () => import("@/content/lessons/b2/m04"),
    5: () => import("@/content/lessons/b2/m05"),
    6: () => import("@/content/lessons/b2/m06"),
    7: () => import("@/content/lessons/b2/m07"),
    8: () => import("@/content/lessons/b2/m08"),
    9: () => import("@/content/lessons/b2/m09"),
    10: () => import("@/content/lessons/b2/m10"),
    11: () => import("@/content/lessons/b2/m11"),
  },
  C1: {
    1: () => import("@/content/lessons/c1/m01"),
    2: () => import("@/content/lessons/c1/m02"),
    3: () => import("@/content/lessons/c1/m03"),
    4: () => import("@/content/lessons/c1/m04"),
    5: () => import("@/content/lessons/c1/m05"),
    6: () => import("@/content/lessons/c1/m06"),
    7: () => import("@/content/lessons/c1/m07"),
    8: () => import("@/content/lessons/c1/m08"),
    9: () => import("@/content/lessons/c1/m09"),
    10: () => import("@/content/lessons/c1/m10"),
    11: () => import("@/content/lessons/c1/m11"),
  },
  C2: {
    1: () => import("@/content/lessons/c2/m01"),
    2: () => import("@/content/lessons/c2/m02"),
    3: () => import("@/content/lessons/c2/m03"),
    4: () => import("@/content/lessons/c2/m04"),
    5: () => import("@/content/lessons/c2/m05"),
    6: () => import("@/content/lessons/c2/m06"),
    7: () => import("@/content/lessons/c2/m07"),
    8: () => import("@/content/lessons/c2/m08"),
    9: () => import("@/content/lessons/c2/m09"),
    10: () => import("@/content/lessons/c2/m10"),
    11: () => import("@/content/lessons/c2/m11"),
  },
  BE: {
    1: () => import("@/content/lessons/be/m01"),
    2: () => import("@/content/lessons/be/m02"),
    3: () => import("@/content/lessons/be/m03"),
    4: () => import("@/content/lessons/be/m04"),
    5: () => import("@/content/lessons/be/m05"),
    6: () => import("@/content/lessons/be/m06"),
    7: () => import("@/content/lessons/be/m07"),
    8: () => import("@/content/lessons/be/m08"),
    9: () => import("@/content/lessons/be/m09"),
    10: () => import("@/content/lessons/be/m10"),
    11: () => import("@/content/lessons/be/m11"),
    12: () => import("@/content/lessons/be/m12"),
    13: () => import("@/content/lessons/be/m13"),
    14: () => import("@/content/lessons/be/m14"),
    15: () => import("@/content/lessons/be/m15"),
    16: () => import("@/content/lessons/be/m16"),
    17: () => import("@/content/lessons/be/m17"),
    18: () => import("@/content/lessons/be/m18"),
    19: () => import("@/content/lessons/be/m19"),
    20: () => import("@/content/lessons/be/m20"),
    21: () => import("@/content/lessons/be/m21"),
    22: () => import("@/content/lessons/be/m22"),
    23: () => import("@/content/lessons/be/m23"),
    24: () => import("@/content/lessons/be/m24"),
    25: () => import("@/content/lessons/be/m25"),
    26: () => import("@/content/lessons/be/m26"),
    27: () => import("@/content/lessons/be/m27"),
    28: () => import("@/content/lessons/be/m28"),
    29: () => import("@/content/lessons/be/m29"),
    30: () => import("@/content/lessons/be/m30"),
  },
};

/** Le HTML d'un module, ou null s'il n'existe pas. (Le droit d'accès se vérifie avant !) */
export async function loadLessonHtml(packId: string, n: number): Promise<string | null> {
  const pack = findPack(packId);
  if (!pack || !pack.modules.some((m) => m.n === n)) return null;
  const load = LOADERS[pack.id]?.[n];
  if (!load) return null;
  return withIcons((await load()).default);
}

/* ---------- Pas d'emoji dans l'app : les emojis des leçons deviennent des icônes dessinées ---------- */

const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

/** Chaque emoji des leçons -> son icône et son nom (lu par les lecteurs d'écran). */
const LESSON_ICONS: Record<string, { label: string; svg: string }> = {
  "🔊": { label: "Listen", svg: svg('<path d="M4 9h3l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>') },
  "🎤": { label: "Record", svg: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>') },
  "▶": { label: "Play", svg: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>' },
  "■": { label: "Stop", svg: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>' },
  "✓": { label: "Correct", svg: svg('<path d="m5 12 5 5 9-10"/>') },
  "✗": { label: "Wrong", svg: svg('<path d="M6 6l12 12M18 6 6 18"/>') },
};

/**
 * Ajoute à la leçon un petit script qui remplace les emojis par des icônes (SVG), au chargement
 * et à chaque changement (ex : le bouton « Record » devient « Stop »). Le fichier du coach reste tel quel.
 */
function withIcons(html: string): string {
  const icons = JSON.stringify(LESSON_ICONS).replace(/</g, "\\u003c");
  const inject = `<style>.tc-ico{display:inline-flex;width:1.1em;height:1.1em;vertical-align:-0.18em}.tc-ico svg{width:100%;height:100%}</style>
<script>(function(){var I=${icons};var K=Object.keys(I);var RE=new RegExp("("+K.join("|")+")\\uFE0F?","g");
function fix(root){if(!root)return;var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),list=[],n;
while((n=w.nextNode())){var p=n.parentNode;if(p&&!/^(SCRIPT|STYLE|TEXTAREA|OPTION|TITLE)$/.test(p.nodeName)&&RE.test(n.nodeValue))list.push(n);RE.lastIndex=0;}
list.forEach(function(t){var parts=t.nodeValue.split(RE),f=document.createDocumentFragment();for(var i=0;i<parts.length;i++){var s=parts[i];if(!s||s==="\\uFE0F")continue;
if(I[s]){var e=document.createElement("span");e.className="tc-ico";e.setAttribute("role","img");e.setAttribute("aria-label",I[s].label);e.innerHTML=I[s].svg;f.appendChild(e);}else f.appendChild(document.createTextNode(s));}
if(t.parentNode)t.parentNode.replaceChild(f,t);});}
function start(){fix(document.body);new MutationObserver(function(ms){ms.forEach(function(m){if(m.type==="characterData")fix(m.target.parentNode);else m.addedNodes.forEach(function(x){fix(x.nodeType===3?x.parentNode:x);});});}).observe(document.body,{childList:true,subtree:true,characterData:true});}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();})();</script>`;
  return html.includes("</head>") ? html.replace("</head>", `${inject}</head>`) : inject + html;
}
