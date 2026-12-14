import { toggleMarkdownTask } from "@hound/core/notes";
import { useMemo, useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { AsyncAction, RecordForm, type RefreshWorkspace } from "./forms";
import { shareFile } from "./share-file";
import { Button, Panel, Type } from "./ui";

type MarkdownNode = {
  type: string;
  value?: string;
  url?: string;
  checked?: boolean | null;
  ordered?: boolean;
  start?: number | null;
  children?: MarkdownNode[];
  position?: { start: { offset?: number } };
};
const parser = unified().use(remarkParse).use(remarkGfm);

export function NotesPanel({
  label,
  value,
  revision,
  refresh,
  save,
}: {
  label: string;
  value: string;
  revision: number;
  refresh?: RefreshWorkspace;
  save: (notes: string, revision: number) => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const tree = useMemo(() => parser.parse(value) as MarkdownNode, [value]);

  async function toggle(offset: number, checked: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await save(toggleMarkdownTask(value, offset, checked), revision);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Couldn’t update the task.",
      );
    } finally {
      setBusy(false);
    }
  }

  function block(node: MarkdownNode, key: number): React.ReactNode {
    const children = node.children ?? [];
    if (node.type === "html" || node.type === "definition") return null;
    if (node.type === "list")
      return (
        <View key={key} style={styles.list}>
          {children.map((item, index) => {
            const offset = item.position?.start.offset;
            return (
              <View key={index} style={styles.listEntry}>
                {item.checked != null && offset !== undefined ? (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{
                      checked: item.checked,
                      disabled: busy,
                    }}
                    accessibilityLabel={
                      item.checked
                        ? "Mark task incomplete"
                        : "Mark task complete"
                    }
                    disabled={busy}
                    hitSlop={6}
                    onPress={() => void toggle(offset, !item.checked)}
                  >
                    <Type variant="label" tone="accentInk">
                      {item.checked ? "☑" : "☐"}
                    </Type>
                  </Pressable>
                ) : (
                  <Type tone="muted">
                    {node.ordered ? (node.start ?? 1) + index + "." : "•"}
                  </Type>
                )}
                <View style={styles.listContent}>
                  {(item.children ?? []).map(block)}
                </View>
              </View>
            );
          })}
        </View>
      );
    if (
      node.type === "blockquote" ||
      node.type === "table" ||
      node.type === "tableRow"
    )
      return (
        <View key={key} style={styles.listContent}>
          {children.map(block)}
        </View>
      );
    if (node.type === "thematicBreak")
      return (
        <Type key={key} tone="muted">
          ────────
        </Type>
      );
    return (
      <Type
        key={key}
        variant={node.type === "heading" ? "heading" : "body"}
        style={node.type === "code" ? styles.code : undefined}
      >
        {node.value ?? children.map(inline)}
      </Type>
    );
  }

  return (
    <Panel>
      <Type variant="heading">{label}</Type>
      {value.trim() ? (
        tree.children?.map(block)
      ) : (
        <Type tone="muted">No notes yet.</Type>
      )}
      {error && (
        <Type tone="negative" accessibilityLiveRegion="polite">
          {error}
        </Type>
      )}
      <Button
        label={"Edit " + label.toLowerCase()}
        secondary
        onPress={() => setEditing(true)}
      />
      {Boolean(value.trim()) && (
        <AsyncAction
          label={"Export " + label.toLowerCase()}
          run={() => shareFile(label + ".md", value, "text/markdown")}
        />
      )}
      {editing && (
        <RecordForm
          title={"Edit " + label.toLowerCase()}
          initial={{ notes: value }}
          fields={[
            {
              name: "notes",
              label,
              multiline: true,
              placeholder: "Write in Markdown…",
            },
          ]}
          revision={revision}
          refresh={refresh}
          close={() => setEditing(false)}
          save={({ notes }, _, expected) => save(notes, expected)}
        />
      )}
    </Panel>
  );
}

function inline(node: MarkdownNode, key: number): React.ReactNode {
  const children = node.children ?? [];
  if (node.type === "text") return node.value;
  if (node.type === "break") return "\n";
  if (node.type === "html" || node.type === "image") return null;
  if (node.type === "link" && node.url && /^https?:\/\//i.test(node.url)) {
    const url = node.url;
    return (
      <Type
        key={key}
        accessibilityRole="link"
        tone="accentInk"
        onPress={() => void Linking.openURL(url).catch(() => {})}
      >
        {children.map(inline)}
      </Type>
    );
  }
  const style =
    node.type === "strong"
      ? styles.strong
      : node.type === "emphasis"
        ? styles.emphasis
        : node.type === "delete"
          ? styles.deleted
          : node.type === "inlineCode"
            ? styles.code
            : undefined;
  return (
    <Type key={key} style={style}>
      {node.value ?? children.map(inline)}
    </Type>
  );
}

const styles = StyleSheet.create({
  list: { gap: 5 },
  listEntry: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  listContent: { flex: 1, gap: 2 },
  strong: { fontWeight: "700" },
  emphasis: { fontStyle: "italic" },
  deleted: { textDecorationLine: "line-through" },
  code: { fontFamily: "monospace" },
});
