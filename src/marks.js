const COPIED = ["fontFamily", "fontSize", "fontWeight", "fontStyle", "fontStretch", "fontVariant", "fontFeatureSettings", "lineHeight", "letterSpacing", "wordSpacing", "textAlign", "textIndent", "textTransform", "direction", "tabSize", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "wordBreak", "overflowWrap"];

/** The lines under the words: a see-through copy of the text that lies on the text box and takes no clicks. */
export function marksFor(area) {
  const doc = area.ownerDocument;
  const box = doc.createElement("div");
  box.className = "tp-marks";
  box.setAttribute("aria-hidden", "true");
  area.before(box);

  const place = () => {
    const css = getComputedStyle(area);
    for (const name of COPIED) box.style[name] = css[name];
    box.style.left = `${area.offsetLeft + area.clientLeft}px`;
    box.style.top = `${area.offsetTop + area.clientTop}px`;
    box.style.width = `${area.clientWidth}px`;
    box.style.height = `${area.clientHeight}px`;
    box.scrollTop = area.scrollTop;
  };
  const scroll = () => { box.scrollTop = area.scrollTop; };
  const watch = new ResizeObserver(place);
  watch.observe(area);
  if (area.offsetParent) watch.observe(area.offsetParent);
  area.addEventListener("scroll", scroll, {passive: true});

  return {
    draw(issues) {
      const text = area.value;
      const nodes = [];
      let at = 0;
      for (const issue of issues) {
        nodes.push(text.slice(at, issue.start));
        const mark = doc.createElement("span");
        mark.className = `tp-mark tp-${issue.kind}`;
        mark.textContent = text.slice(issue.start, issue.end);
        nodes.push(mark);
        at = issue.end;
      }
      // A last line that is empty needs a letter to have a height.
      nodes.push(`${text.slice(at)}\u200b`);
      box.replaceChildren(...(issues.length ? nodes : []));
      if (issues.length) place();
    },
    remove() {
      watch.disconnect();
      area.removeEventListener("scroll", scroll);
      box.remove();
    },
  };
}
