// React removes a closed popup at once, so a copy of it plays the closing animation.
// Watching the page covers every popup and every way of closing one.
function playExit(modal: HTMLElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const copy = modal.cloneNode(true) as HTMLElement;
  copy.style.display = "";
  copy.classList.add("leaving");
  copy.setAttribute("aria-hidden", "true");
  copy.inert = true;
  // A copy doesn't keep what was typed or picked, so carry that over.
  const fields = "input, textarea, select";
  const originals = modal.querySelectorAll<HTMLInputElement>(fields);
  copy.querySelectorAll<HTMLInputElement>(fields).forEach((field, i) => (field.value = originals[i].value));
  document.body.append(copy);
  setTimeout(() => copy.remove(), 180);
}

const isModal = (node: Node): node is HTMLElement =>
  node instanceof HTMLElement && node.classList.contains("modal") && !node.classList.contains("leaving");

new MutationObserver((changes) => {
  for (const change of changes) {
    change.removedNodes.forEach((node) => isModal(node) && playExit(node));
    // A minimized terminal is hidden instead of removed.
    const target = change.target;
    if (change.type === "attributes" && isModal(target) && target.style.display === "none"
      && !change.oldValue?.includes("display: none")) {
      playExit(target);
    }
  }
}).observe(document.body, { subtree: true, childList: true, attributeFilter: ["style"], attributeOldValue: true });
