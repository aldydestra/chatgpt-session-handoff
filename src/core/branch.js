import { stripCitations } from "./utils.js";

export function extractActiveMessages(data) {
  const mapping = data?.mapping || {};
  let nodeId = data?.current_node;
  if (!nodeId || !mapping[nodeId]) {
    nodeId = Object.keys(mapping).find((k) => (mapping[k]?.children || []).length === 0);
  }

  const chain = [];
  const visited = new Set();
  while (nodeId && mapping[nodeId] && !visited.has(nodeId)) {
    visited.add(nodeId);
    chain.push(mapping[nodeId]);
    nodeId = mapping[nodeId].parent;
  }
  chain.reverse();

  const messages = [];
  for (const node of chain) {
    const msg = node?.message;
    if (!msg?.content?.parts) continue;

    const role = msg.author?.role || "unknown";
    const contentType = msg.content?.content_type || "text";

    if (role === "system" || role === "tool") continue;
    if (role === "user" && contentType === "user_editable_context") continue;
    if (role === "assistant" && contentType !== "text") continue;
    if (role === "assistant" && msg.recipient && msg.recipient !== "all") continue;
    if (msg.metadata?.is_visually_hidden_from_conversation) continue;

    const textParts = [];
    for (const part of msg.content.parts) {
      if (typeof part === "string") {
        textParts.push(part);
      } else if (part?.content_type === "image_asset_pointer") {
        textParts.push("[Gambar terlampir]");
      } else if (typeof part?.text === "string") {
        textParts.push(part.text);
      }
    }

    if (msg.metadata?.attachments?.length) {
      for (const att of msg.metadata.attachments) {
        textParts.push(`[File terlampir: ${att.name || "attachment"}]`);
      }
    }

    const text = stripCitations(textParts.join("\n")).trim();
    if (!text) continue;

    messages.push({ role, text });
  }
  return messages;
}
