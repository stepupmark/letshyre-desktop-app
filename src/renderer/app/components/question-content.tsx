import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

// A small Markdown subset rendered as React elements, never HTML, so server text can't
// inject markup.
type Block =
  | { type: "heading"; level: number; content: string }
  | { type: "code"; content: string }
  | { type: "ul" | "ol"; items: string[] }
  | { type: "p"; content: string };

const isFence = (line: string) => /^\s*```/.test(line);
const isHeading = (line: string) => /^\s*#{1,6}\s+/.test(line);
const isUl = (line: string) => /^\s*[-*]\s+/.test(line);
const isOl = (line: string) => /^\s*\d+\.\s+/.test(line);

const parseBlocks = (source: string): Block[] => {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  const at = (index: number) => lines[index] ?? "";

  while (i < lines.length) {
    const line = at(i);
    if (isFence(line)) {
      const code: string[] = [];
      for (i += 1; i < lines.length && !isFence(at(i)); i += 1) code.push(at(i));
      i += 1;
      blocks.push({ type: "code", content: code.join("\n") });
      continue;
    }
    const heading = /^\s*(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1]?.length ?? 1, content: heading[2] ?? "" });
      i += 1;
      continue;
    }
    const list = isUl(line) ? "ul" : isOl(line) ? "ol" : null;
    if (list) {
      const test = list === "ul" ? isUl : isOl;
      const marker = list === "ul" ? /^\s*[-*]\s+/ : /^\s*\d+\.\s+/;
      const items: string[] = [];
      for (; i < lines.length && test(at(i)); i += 1) items.push(at(i).replace(marker, ""));
      blocks.push({ type: list, items });
      continue;
    }
    if (line.trim() === "") {
      i += 1;
      continue;
    }
    const paragraph: string[] = [];
    for (
      ;
      i < lines.length &&
      at(i).trim() !== "" &&
      ![isFence, isHeading, isUl, isOl].some((test) => test(at(i)));
      i += 1
    ) {
      paragraph.push(at(i));
    }
    blocks.push({ type: "p", content: paragraph.join("\n") });
  }
  return blocks;
};

// Stars are also the power operator, so x ** 2 + y ** 2 and (x)**2 + y**2 are not bold.
const INLINE = /(`[^`]+`|(?<![\p{L}\p{N})\]])\*\*(?!\s)[^*]+(?<!\s)\*\*(?![\p{L}\p{N}]))/gu;

const inline = (text: string, key: string): ReactNode[] =>
  text.split(INLINE).map((part, index) => {
    // Splitting on a group puts every match at an odd index.
    if (index % 2 === 0) return part;
    if (part.startsWith("`")) {
      return (
        <code
          key={`${key}-${index}`}
          className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return (
      <strong key={`${key}-${index}`} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    );
  });

export function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg border bg-code p-4 font-mono text-mono text-code-foreground select-none">
      <code>{code}</code>
    </pre>
  );
}

export function QuestionContent({ source, className }: { source: string; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3 select-none", className)}>
      {parseBlocks(source).map((block, index) => {
        const key = `b${index}`;
        switch (block.type) {
          case "heading":
            return (
              <p key={key} className="font-semibold">
                {inline(block.content, key)}
              </p>
            );
          case "code":
            return <CodeBlock key={key} code={block.content} />;
          case "ul":
          case "ol": {
            const List = block.type;
            return (
              <List
                key={key}
                className={cn(
                  "flex flex-col gap-1 ps-5",
                  block.type === "ul" ? "list-disc" : "list-decimal",
                )}
              >
                {block.items.map((item, itemIndex) => (
                  <li key={`${key}-${itemIndex}`}>{inline(item, `${key}-${itemIndex}`)}</li>
                ))}
              </List>
            );
          }
          default:
            return (
              <p key={key} className="whitespace-pre-line">
                {inline(block.content, key)}
              </p>
            );
        }
      })}
    </div>
  );
}
