/**
 * Copy text to the clipboard, in whatever browser the founder happens to be using.
 *
 * `navigator.clipboard` needs a secure context and a permission that can be refused. Falling
 * back to a hidden textarea + `execCommand("copy")` keeps the button working on plain http and
 * in locked-down browsers, where the alternative is a button that silently does nothing.
 */
export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    document.execCommand("copy");
    document.body.removeChild(field);
  }
}
