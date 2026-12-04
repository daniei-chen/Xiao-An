/**
 * 渲染层文案映射。
 *
 * 只改「用户看到的字」，不改存储里的 id / label：
 * 写回预设会触发 store 的 400ms 自动同步，并可能撞上合并上限，
 * 所以像 `mock_120` 这种历史 id 一律保持原样，只在渲染时换名字。
 */

/**
 * 专注预设的显示名。
 *
 * `mock_120` 的原始 label 是「行测全真模考」，但站内并没有全真卷
 * （判断推理四类 / 片段阅读 / 语句表达都是零题），叫「全真」比内容大；
 * 它实际只是「把行测拆成几段分别限时」，所以统一显示为「分段计时」。
 */
const PRESET_LABEL_RENDER: Record<string, string> = {
  mock_120: '分段计时',
};

/** 取预设的显示名：命中映射就用映射值，否则用核心包给的 label。 */
export function focusPresetLabel(id: string, fallbackLabel: string): string {
  return PRESET_LABEL_RENDER[id] ?? fallbackLabel;
}
