import "./style.css";
import { GoogleGenAI } from "@google/genai";

const elApiKey = document.querySelector<HTMLInputElement>("#apiKey")!;
const elRemember = document.querySelector<HTMLInputElement>("#rememberKey")!;
const elModel = document.querySelector<HTMLSelectElement>("#model")!;
const elStream = document.querySelector<HTMLInputElement>("#stream")!;
const elMessage = document.querySelector<HTMLTextAreaElement>("#message")!;
const elSend = document.querySelector<HTMLButtonElement>("#send")!;
const elOutput = document.querySelector<HTMLPreElement>("#output")!;

const LS_KEY = "gemini_byok_api_key";

function setOutput(s: string) {
  elOutput.textContent = s;
}
function appendOutput(s: string) {
  elOutput.textContent = (elOutput.textContent ?? "") + s;
}

function loadSavedKey() {
  const saved = localStorage.getItem(LS_KEY);
  if (saved) {
    elApiKey.value = saved;
    elRemember.checked = true;
  }
}

function maybePersistKey() {
  if (elRemember.checked) {
    localStorage.setItem(LS_KEY, elApiKey.value);
  } else {
    localStorage.removeItem(LS_KEY);
  }
}

loadSavedKey();
elRemember.addEventListener("change", maybePersistKey);
elApiKey.addEventListener("input", () => {
  if (elRemember.checked) maybePersistKey();
});

async function sendOnce() {
  const apiKey = elApiKey.value.trim();
  const model = elModel.value.trim() || "gemini-2.5-flash";
  const msg = elMessage.value.trim();

  if (!apiKey) {
    setOutput("API Key が空です。");
    return;
  }
  if (!msg) {
    setOutput("Message が空です。");
    return;
  }

  elSend.disabled = true;
  setOutput("");

  try {
    // ブラウザでも初期化は同じ（ただし鍵の扱いは自己責任） :contentReference[oaicite:5]{index=5}
    const ai = new GoogleGenAI({ apiKey });

    if (elStream.checked) {
      // Streaming: generateContentStream :contentReference[oaicite:6]{index=6}
      const stream = await ai.models.generateContentStream({
        model,
        contents: msg,
      });
      for await (const chunk of stream) {
        appendOutput(chunk.text ?? "");
      }
    } else {
      // Non-stream: generateContent :contentReference[oaicite:7]{index=7}
      const resp = await ai.models.generateContent({
        model,
        contents: msg,
      });
      setOutput(resp.text ?? "");
    }
  } catch (e: any) {
    // だいたい message / status が入る想定
    const name = e?.name ? String(e.name) : "Error";
    const message = e?.message ? String(e.message) : String(e);
    const status = e?.status ? ` (status: ${e.status})` : "";
    setOutput(`${name}${status}\n${message}`);
  } finally {
    elSend.disabled = false;
  }
}

elSend.addEventListener("click", () => void sendOnce());

// Ctrl/Cmd + Enter で送信
elMessage.addEventListener("keydown", (ev) => {
  if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
    ev.preventDefault();
    void sendOnce();
  }
});

// --- Key Help Dialog wiring (CSP-friendly: no inline handlers) ---
const elOpenKeyHelp = document.querySelector<HTMLButtonElement>("#openKeyHelp");
const elKeyHelpDialog = document.querySelector<HTMLDialogElement>("#keyHelpDialog");
const elCurrentHost = document.querySelector<HTMLElement>("#currentHost");
const elRefExamples = document.querySelector<HTMLUListElement>("#referrerExamples");

if (elOpenKeyHelp && elKeyHelpDialog) {
  elOpenKeyHelp.addEventListener("click", () => {
    // Fill dynamic examples each time (so it matches current origin)
    const host = window.location.host; // includes port if any
    if (elCurrentHost) elCurrentHost.textContent = host;

    if (elRefExamples) {
      const items = [
        host,          // example.com  (no trailing slash)
        `${host}/*`,   // example.com/*
      ];
      elRefExamples.innerHTML = items
        .map((s) => `<li><code>${s}</code></li>`)
        .join("");
    }

    elKeyHelpDialog.showModal();
  });
}
