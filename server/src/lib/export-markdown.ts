type TipTapMark = {
  type?: string;
  attrs?: Record<string, unknown>;
};

type TipTapNode = {
  type?: string;
  attrs?: Record<string, unknown>;
  text?: string;
  marks?: TipTapMark[];
  content?: TipTapNode[];
};

function escapeMarkdownText(text: string): string {
  return text.replace(/([\\`*_[\]{}()#+.!|-])/g, "\\$1");
}

function renderInline(nodes: TipTapNode[] | undefined): string {
  if (!nodes?.length) return "";

  return nodes
    .map((node) => {
      if (node.type === "hardBreak") return "  \n";
      if (node.type !== "text" || typeof node.text !== "string") {
        if (node.content) return renderInline(node.content);
        return "";
      }

      let text = escapeMarkdownText(node.text);
      const marks = node.marks ?? [];

      for (const mark of marks) {
        switch (mark.type) {
          case "bold":
            text = `**${text}**`;
            break;
          case "italic":
            text = `*${text}*`;
            break;
          case "underline":
            text = `<u>${text}</u>`;
            break;
          case "code":
            text = `\`${node.text.replace(/`/g, "\\`")}\``;
            break;
          case "link": {
            const href =
              typeof mark.attrs?.href === "string" ? mark.attrs.href : "";
            if (href) text = `[${text}](${href})`;
            break;
          }
          default:
            break;
        }
      }

      return text;
    })
    .join("");
}

function renderList(
  node: TipTapNode,
  ordered: boolean,
  depth = 0,
): string {
  const indent = "  ".repeat(depth);
  const items = node.content ?? [];

  return items
    .map((item, index) => {
      const marker = ordered ? `${index + 1}.` : "-";
      const blocks = item.content ?? [];
      const lines: string[] = [];

      blocks.forEach((block, blockIndex) => {
        if (block.type === "bulletList" || block.type === "orderedList") {
          lines.push(
            renderList(block, block.type === "orderedList", depth + 1),
          );
          return;
        }

        const inline = renderInline(block.content ?? [block]).trim();
        if (blockIndex === 0) {
          lines.push(`${indent}${marker} ${inline}`.trimEnd());
        } else if (inline) {
          lines.push(`${indent}  ${inline}`);
        }
      });

      return lines.join("\n");
    })
    .filter(Boolean)
    .join("\n");
}

function renderBlock(node: TipTapNode): string {
  switch (node.type) {
    case "paragraph": {
      const text = renderInline(node.content).trimEnd();
      return text;
    }
    case "heading": {
      const levelRaw = node.attrs?.level;
      const level =
        typeof levelRaw === "number" && levelRaw >= 1 && levelRaw <= 3
          ? levelRaw
          : 1;
      const text = renderInline(node.content).trim();
      return `${"#".repeat(level)} ${text}`.trimEnd();
    }
    case "bulletList":
      return renderList(node, false);
    case "orderedList":
      return renderList(node, true);
    case "blockquote": {
      const inner = (node.content ?? [])
        .map((child) => renderBlock(child))
        .filter(Boolean)
        .join("\n\n")
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n");
      return inner;
    }
    case "codeBlock": {
      const language =
        typeof node.attrs?.language === "string" ? node.attrs.language : "";
      const code = (node.content ?? [])
        .map((child) => (typeof child.text === "string" ? child.text : ""))
        .join("");
      return `\`\`\`${language}\n${code}\n\`\`\``;
    }
    case "horizontalRule":
      return "---";
    default:
      if (node.content?.length) {
        return node.content.map((child) => renderBlock(child)).filter(Boolean).join("\n\n");
      }
      return "";
  }
}

/** Converts TipTap document JSON into Markdown. */
export function tipTapToMarkdown(content: unknown): string {
  const root = content as TipTapNode | null;
  if (!root || root.type !== "doc") return "";

  return (root.content ?? [])
    .map((node) => renderBlock(node))
    .filter((block) => block.trim() !== "")
    .join("\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .concat("\n");
}

export function markdownFilename(title: string): string {
  const stem = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${stem || "document"}.md`;
}
