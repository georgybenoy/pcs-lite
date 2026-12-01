import type {
  FontWeightOption,
  TextAlignOption,
  TextLayer,
  TextStyle,
} from '../types/customization';

export const FONT_OPTIONS: ReadonlyArray<{ label: string; value: string }> = [
  {
    label: 'Studio Sans',
    value: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
  {
    label: 'Editorial Serif',
    value: "Georgia, 'Times New Roman', serif",
  },
  {
    label: 'Technical Mono',
    value: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  },
  {
    label: 'Condensed Display',
    value: "Impact, 'Arial Narrow', sans-serif",
  },
  {
    label: 'Humanist Sans',
    value: 'Verdana, Geneva, sans-serif',
  },
];

const TEXT_COLOR_PRESETS = [
  '#171717',
  '#FFFFFF',
  '#525252',
  '#1D4ED8',
  '#B91C1C',
  '#15803D',
  '#D97706',
];

interface TextEditorPanelProps {
  layer: TextLayer;
  onUpdateText: (layerId: string, nextStyle: Partial<TextStyle>) => void;
}

export function TextEditorPanel({ layer, onUpdateText }: TextEditorPanelProps) {
  const { text } = layer;

  return (
    <div className="panel-section">
      <div className="panel-section-header">
        <h2 className="panel-title">Text Properties</h2>
        <span className="panel-hint">{layer.name}</span>
      </div>

      <div className="control-row">
        <label htmlFor="text-layer-content" className="field-label">
          Text content
        </label>
        <textarea
          id="text-layer-content"
          className="text-input-area"
          rows={2}
          value={text.content}
          onChange={(e) => onUpdateText(layer.id, { content: e.target.value })}
        />
      </div>

      <div className="control-grid-two">
        <div className="control-row">
          <label htmlFor="text-font-family" className="field-label">
            Font family
          </label>
          <select
            id="text-font-family"
            className="select-input"
            value={text.fontFamily}
            onChange={(e) => onUpdateText(layer.id, { fontFamily: e.target.value })}
          >
            {FONT_OPTIONS.map((font) => (
              <option key={font.label} value={font.value}>
                {font.label}
              </option>
            ))}
          </select>
        </div>

        <div className="control-row">
          <label htmlFor="text-font-weight" className="field-label">
            Weight
          </label>
          <select
            id="text-font-weight"
            className="select-input"
            value={text.fontWeight}
            onChange={(e) =>
              onUpdateText(layer.id, {
                fontWeight: e.target.value as FontWeightOption,
              })
            }
          >
            <option value="400">Regular (400)</option>
            <option value="500">Medium (500)</option>
            <option value="600">SemiBold (600)</option>
            <option value="700">Bold (700)</option>
          </select>
        </div>
      </div>

      <div className="control-row">
        <div className="panel-section-header">
          <label htmlFor="text-font-size" className="field-label">
            Font size
          </label>
          <span className="mono-caption">{text.fontSize} px</span>
        </div>
        <input
          id="text-font-size"
          type="range"
          min={14}
          max={120}
          step={2}
          value={text.fontSize}
          onChange={(e) =>
            onUpdateText(layer.id, { fontSize: Number(e.target.value) })
          }
        />
      </div>

      <div className="control-row">
        <span className="field-label">Alignment</span>
        <div className="segmented-control" role="group" aria-label="Text alignment">
          {(['left', 'center', 'right'] as TextAlignOption[]).map((alignment) => (
            <button
              key={alignment}
              type="button"
              className={`segmented-btn ${text.align === alignment ? 'is-active' : ''}`}
              aria-pressed={text.align === alignment}
              onClick={() => onUpdateText(layer.id, { align: alignment })}
            >
              {alignment.charAt(0).toUpperCase() + alignment.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="control-row">
        <div className="panel-section-header">
          <label htmlFor="text-color-picker" className="field-label">
            Text color
          </label>
          <span className="mono-caption">{text.color.toUpperCase()}</span>
        </div>
        <div className="swatch-row">
          {TEXT_COLOR_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`swatch-dot ${
                text.color.toLowerCase() === preset.toLowerCase() ? 'is-selected' : ''
              }`}
              style={{ backgroundColor: preset }}
              aria-label={`Text color ${preset}`}
              onClick={() => onUpdateText(layer.id, { color: preset })}
            />
          ))}
          <input
            id="text-color-picker"
            type="color"
            className="color-input-chip"
            aria-label="Custom text color"
            value={text.color}
            onChange={(e) => onUpdateText(layer.id, { color: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
}
