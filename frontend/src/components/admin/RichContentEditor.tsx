'use client';

import { useId, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { Mark, Node } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import { NodeSelection } from '@tiptap/pm/state';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Eraser,
  Film,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Trash2,
  Underline,
  Undo2,
  Video,
} from 'lucide-react';
import { RichDocument } from '@/components/ui/RichDocument';
import { uploadAdminImage, uploadAdminVideo } from '@/lib/api/admin-image';
import {
  documentFonts,
  documentTextStyle,
  textStyleAttributes,
  imagePlacement,
  imageWidth,
  mediaSource,
  readDocument,
  safeLink,
  videoEmbedUrl,
  type RichNode,
} from '@/lib/api/content-body';

const QUICK_TEXT_COLORS = [
  { label: 'Đen mặc định', hex: '#1e293b' },
  { label: 'Xanh Navy BM SOLAR', hex: '#0d2e63' },
  { label: 'Xanh BM SOLAR', hex: '#0d4ea6' },
  { label: 'Cam BM SOLAR', hex: '#ff6b19' },
  { label: 'Đỏ nổi bật', hex: '#dc2626' },
  { label: 'Xanh lá', hex: '#15803d' },
  { label: 'Xám trung tính', hex: '#64748b' },
];

const QUICK_HIGHLIGHT_COLORS = [
  { label: 'Vàng sáng', hex: '#fef08a' },
  { label: 'Xanh dương nhạt', hex: '#dbeafe' },
  { label: 'Cam nhạt', hex: '#ffedd5' },
  { label: 'Xanh lá nhạt', hex: '#dcfce7' },
  { label: 'Hồng nhạt', hex: '#fce7f3' },
];

const FONT_LABELS: Record<string, string> = {
  inter: 'Inter',
  arial: 'Arial',
  tahoma: 'Tahoma',
  verdana: 'Verdana',
  georgia: 'Georgia',
  times: 'Times New Roman',
  courier: 'Courier New',
};

const ArticleImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      mediaId: { default: null },
      caption: { default: '' },
      placement: { default: 'center' },
      widthPercent: { default: 100 },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'figure[data-placement]',
        getAttrs: (element) => {
          const img = element.querySelector('img');
          return img
            ? {
                src: img.getAttribute('src'),
                alt: img.getAttribute('alt'),
                mediaId: element.getAttribute('data-media-id'),
                caption: element.querySelector('figcaption')?.textContent || '',
                placement: imagePlacement(element.getAttribute('data-placement')),
                widthPercent: imageWidth(parseFloat(element.style.width)),
              }
            : false;
        },
      },
      ...(this.parent?.() ?? []),
    ];
  },
  renderHTML({ node }) {
    const { src, alt, title, mediaId, placement, widthPercent, caption } = node.attrs;
    return [
      'figure',
      {
        'data-placement': imagePlacement(placement),
        'data-media-id': mediaId,
        style: 'width:' + imageWidth(widthPercent) + '%',
      },
      ['img', { src, alt: alt || '', title }],
      ...(caption ? [['figcaption', {}, caption]] : []),
    ];
  },
});

const ArticleVideo = Node.create({
  name: 'video',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: null },
      mediaId: { default: null },
      caption: { default: '' },
      placement: { default: 'center' },
      widthPercent: { default: 85 },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'figure[data-video-block]',
        getAttrs: (element) => {
          const media = element.querySelector('video, iframe');
          const src = element.getAttribute('data-video-src') || media?.getAttribute('src');
          return src
            ? {
                src,
                mediaId: element.getAttribute('data-media-id'),
                caption: element.querySelector('figcaption')?.textContent || '',
                placement: imagePlacement(element.getAttribute('data-placement')),
                widthPercent: imageWidth(parseFloat(element.style.width) || 85),
              }
            : false;
        },
      },
    ];
  },
  renderHTML({ node }) {
    const { src, mediaId, placement, widthPercent, caption } = node.attrs;
    const embed = videoEmbedUrl(src);
    const mediaChild = embed
      ? [
          'div',
          { class: 'solar-video-embed' },
          [
            'iframe',
            {
              src: embed,
              title: caption || 'Video',
              allowfullscreen: 'true',
              frameborder: '0',
            },
          ],
        ]
      : [
          'video',
          {
            src,
            controls: 'true',
            playsinline: 'true',
            preload: 'metadata',
          },
        ];

    return [
      'figure',
      {
        class: 'solar-video-figure',
        'data-video-block': 'true',
        'data-video-src': src,
        'data-placement': imagePlacement(placement),
        'data-media-id': mediaId,
        style: 'width:' + imageWidth(widthPercent) + '%',
      },
      mediaChild,
      ...(caption ? [['figcaption', {}, caption]] : []),
    ];
  },
});

function rgbToHex(input: string): string {
  const rgb = input.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (!rgb) return input;
  return (
    '#' +
    rgb
      .slice(1)
      .map((channel) => Number(channel).toString(16).padStart(2, '0'))
      .join('')
  );
}

const TextFormat = Mark.create({
  name: 'textFormat',
  addAttributes() {
    return {
      font: { default: null },
      size: { default: null },
      color: { default: null },
      bg: { default: null },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'span[data-text-format]',
        getAttrs: (element) => ({
          font: element.getAttribute('data-font'),
          size: Number(element.getAttribute('data-size')) || null,
          color: element.getAttribute('data-color'),
          bg: element.getAttribute('data-bg'),
        }),
      },
      {
        tag: 'span[style]',
        getAttrs: (element) => {
          const family = element.style.fontFamily.toLowerCase().replace(/["']/g, '').split(',')[0]?.trim();
          const font = Object.keys(documentFonts).find(
            (key) =>
              key === family ||
              documentFonts[key as keyof typeof documentFonts].toLowerCase().startsWith((family || '') + ',')
          );
          const size = element.style.fontSize.endsWith('pt')
            ? Math.round((parseFloat(element.style.fontSize) * 4) / 3)
            : parseFloat(element.style.fontSize);
          const color = rgbToHex(element.style.color);
          const bg = rgbToHex(element.style.backgroundColor);
          const attrs = textStyleAttributes({ font, size, color, bg });
          return attrs.font || attrs.size || attrs.color || attrs.bg ? attrs : false;
        },
      },
    ];
  },
  renderHTML({ mark }) {
    const attrs = textStyleAttributes(mark.attrs);
    const style = documentTextStyle(mark.attrs);
    return [
      'span',
      {
        'data-text-format': '',
        'data-font': attrs.font,
        'data-size': attrs.size,
        'data-color': attrs.color,
        'data-bg': attrs.bg,
        style: [
          style.fontFamily && 'font-family:' + style.fontFamily,
          style.fontSize && 'font-size:' + style.fontSize,
          style.color && 'color:' + style.color,
          style.backgroundColor && 'background-color:' + style.backgroundColor,
          style.padding && 'padding:' + style.padding,
          style.borderRadius && 'border-radius:' + style.borderRadius,
        ]
          .filter(Boolean)
          .join(';'),
      },
      0,
    ];
  },
});

const extensions = [
  TextFormat,
  StarterKit.configure({
    heading: { levels: [1, 2, 3, 4] },
    link: { openOnClick: false, isAllowedUri: (value) => Boolean(safeLink(value)) },
  }),
  ArticleImage,
  ArticleVideo,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
];

export function RichContentEditor({
  label,
  value,
  onChange,
  getToken,
  documentLayout = false,
}: {
  label: string;
  value: unknown;
  onChange: (document: RichNode) => void;
  getToken: () => Promise<string>;
  documentLayout?: boolean;
}) {
  const id = useId();
  const filePicker = useRef<HTMLInputElement>(null);
  const videoPicker = useRef<HTMLInputElement>(null);
  const uploadPending = useRef(false);
  const uploadFromEditor = useRef<(file: File) => void>(() => {});
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState('Đang tải tệp…');
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'edit' | 'desktop' | 'mobile'>('edit');
  const [showVideoUrlPanel, setShowVideoUrlPanel] = useState(false);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [videoCaptionInput, setVideoCaptionInput] = useState('');

  const editor = useEditor({
    extensions,
    content: readDocument(value),
    immediatelyRender: false,
    editorProps: {
      handlePaste: (_view, event) => {
        const file = Array.from(event.clipboardData?.files || []).find((item) => item.type.startsWith('image/'));
        if (!file) return false;
        event.preventDefault();
        uploadFromEditor.current(file);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const file = !moved && Array.from(event.dataTransfer?.files || []).find((item) => item.type.startsWith('image/'));
        if (!file) return false;
        event.preventDefault();
        const position = view.posAtCoords({ left: event.clientX, top: event.clientY });
        if (position) editor?.commands.setTextSelection(position.pos);
        uploadFromEditor.current(file);
        return true;
      },
      attributes: {
        class: 'solar-document rich-editor-surface',
        'aria-label': label,
        role: 'textbox',
        'aria-multiline': 'true',
      },
    },
    onUpdate: ({ editor }) => onChange(readDocument(editor.getJSON())),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor }) => {
      if (!editor) return null;
      return {
        format: textStyleAttributes(editor.getAttributes('textFormat')),
        bold: editor.isActive('bold'),
        italic: editor.isActive('italic'),
        underline: editor.isActive('underline'),
        strike: editor.isActive('strike'),
        alignLeft: editor.isActive({ textAlign: 'left' }),
        alignCenter: editor.isActive({ textAlign: 'center' }),
        alignRight: editor.isActive({ textAlign: 'right' }),
        alignJustify: editor.isActive({ textAlign: 'justify' }),
        bulletList: editor.isActive('bulletList'),
        orderedList: editor.isActive('orderedList'),
        quote: editor.isActive('blockquote'),
        heading: String(editor.getAttributes('heading').level || 'paragraph'),
        wordCount: editor.getText().trim().split(/\s+/).filter(Boolean).length,
        image:
          editor.state.selection instanceof NodeSelection && editor.state.selection.node.type.name === 'image'
            ? editor.getAttributes('image')
            : null,
        video:
          editor.state.selection instanceof NodeSelection && editor.state.selection.node.type.name === 'video'
            ? editor.getAttributes('video')
            : null,
      };
    },
  });

  async function insertImage(file: File) {
    if (!editor || uploadPending.current) return;
    uploadPending.current = true;
    setBusyLabel('Đang tải ảnh…');
    setBusy(true);
    setError('');
    editor.setEditable(false);
    try {
      const asset = await uploadAdminImage(file, getToken);
      if (!editor.isDestroyed) {
        editor.setEditable(true);
        const selection = editor.state.selection;
        const position =
          selection instanceof NodeSelection || selection.$to.depth === 0 ? selection.to : selection.$to.after(1);
        editor
          .chain()
          .insertContentAt(position, {
            type: 'image',
            attrs: { src: asset.url, mediaId: asset.id, placement: 'center', widthPercent: 80 },
          })
          .setNodeSelection(position)
          .focus()
          .run();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tải được ảnh.');
    } finally {
      if (!editor.isDestroyed) editor.setEditable(true);
      uploadPending.current = false;
      setBusy(false);
    }
  }

  function insertVideoNode(src: string, mediaId: string | null = null, caption = '') {
    if (!editor || editor.isDestroyed) return;
    const validSrc = mediaSource(src.trim());
    if (!validSrc) {
      setError('Link video cần bắt đầu bằng https://, http:// hoặc /.');
      return;
    }
    const selection = editor.state.selection;
    const position =
      selection instanceof NodeSelection || selection.$to.depth === 0 ? selection.to : selection.$to.after(1);
    editor
      .chain()
      .insertContentAt(position, {
        type: 'video',
        attrs: { src: validSrc, mediaId, caption: caption.trim(), placement: 'center', widthPercent: 85 },
      })
      .setNodeSelection(position)
      .focus()
      .run();
    setError('');
  }

  async function insertVideoFile(file: File) {
    if (!editor || uploadPending.current) return;
    uploadPending.current = true;
    setBusyLabel('Đang tải video lên máy chủ…');
    setBusy(true);
    setError('');
    editor.setEditable(false);
    try {
      const asset = await uploadAdminVideo(file, getToken);
      if (!editor.isDestroyed) {
        editor.setEditable(true);
        insertVideoNode(asset.url, asset.id);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tải được video.');
    } finally {
      if (!editor.isDestroyed) editor.setEditable(true);
      uploadPending.current = false;
      setBusy(false);
    }
  }

  uploadFromEditor.current = (file) => {
    void insertImage(file);
  };

  function moveImage(direction: -1 | 1) {
    if (!editor) return;
    const { selection, doc, tr } = editor.state;
    if (!(selection instanceof NodeSelection) || selection.$from.depth !== 0) return;
    const index = selection.$from.index();
    const neighborIndex = index + direction;
    if (neighborIndex < 0 || neighborIndex >= doc.childCount) return;
    const neighbor = doc.child(neighborIndex);
    const next = direction < 0 ? selection.from - neighbor.nodeSize : selection.from + neighbor.nodeSize;
    tr.delete(selection.from, selection.to).insert(next, selection.node);
    tr.setSelection(NodeSelection.create(tr.doc, next));
    editor.view.dispatch(tr);
    editor.view.focus();
  }

  function deleteSelectedImage() {
    if (!editor) return;
    editor.chain().focus().deleteSelection().run();
  }

  function setFormat(next: Record<string, unknown>) {
    if (!editor) return;
    const attrs = textStyleAttributes({ ...editor.getAttributes('textFormat'), ...next });
    const chain = editor.chain().focus();
    if (attrs.font || attrs.size || attrs.color || attrs.bg) chain.setMark('textFormat', attrs).run();
    else chain.unsetMark('textFormat').run();
  }

  function editLink() {
    if (!editor || editor.state.selection.empty) {
      setError('Chọn đoạn văn bản cần gắn liên kết.');
      return;
    }
    const entered = window.prompt('Địa chỉ liên kết (để trống để gỡ)', editor.getAttributes('link').href || '');
    if (entered === null) return;
    const url = entered.trim();
    if (!url) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else if (safeLink(url)) {
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    } else {
      setError('Địa chỉ liên kết cần bắt đầu bằng https://, http:// hoặc /.');
      return;
    }
    setError('');
  }

  const iconButton = (title: string, icon: React.ReactNode, action: () => void, active?: boolean) => (
    <button
      type="button"
      className="rich-tool"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={busy || !editor}
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
    >
      {icon}
    </button>
  );

  const currentImgWidth = state?.image ? imageWidth(state.image.widthPercent) : 100;
  const currentImgPlacement = state?.image ? imagePlacement(state.image.placement) : 'center';
  const currentVidWidth = state?.video ? imageWidth(state.video.widthPercent) : 85;
  const currentVidPlacement = state?.video ? imagePlacement(state.video.placement) : 'center';

  return (
    <section
      className={documentLayout ? 'rich-editor rich-editor-document' : 'rich-editor'}
      aria-labelledby={id}
      aria-busy={busy}
      data-image-upload={busy ? 'pending' : 'idle'}
    >
      <div className="rich-editor-header">
        <h3 id={id}>{label}</h3>
        <div role="group" aria-label="Chế độ hiển thị">
          {([
            ['edit', 'Soạn thảo Word'],
            ['desktop', 'Xem trước 100%'],
            ['mobile', 'Điện thoại'],
          ] as const).map(([key, name]) => (
            <button
              key={key}
              type="button"
              className="rich-tool"
              aria-pressed={mode === key}
              disabled={busy}
              onClick={() => setMode(key)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <div hidden={mode !== 'edit'}>
        {/* Row 1: Typography, Font, Size, Colors, Highlight & Inline Marks */}
        <div className="rich-toolbar" role="group" aria-label="Định dạng chữ như Word">
          <select
            aria-label="Kiểu đoạn"
            className="rich-tool"
            disabled={!editor || busy}
            value={state?.heading || 'paragraph'}
            onChange={(event) => {
              const val = event.target.value;
              if (val === '1' || val === '2' || val === '3' || val === '4') {
                editor?.chain().focus().setHeading({ level: Number(val) as 1 | 2 | 3 | 4 }).run();
              } else {
                editor?.chain().focus().setParagraph().run();
              }
            }}
          >
            <option value="paragraph">Đoạn văn</option>
            <option value="1">Tiêu đề 1 (H1)</option>
            <option value="2">Tiêu đề 2 (H2)</option>
            <option value="3">Tiêu đề 3 (H3)</option>
            <option value="4">Tiêu đề 4 (H4)</option>
          </select>

          <select
            aria-label="Phông chữ"
            className="rich-tool"
            disabled={!editor || busy}
            value={state?.format.font ?? ''}
            onChange={(event) => setFormat({ font: event.target.value || null })}
          >
            <option value="">Phông chữ</option>
            {Object.keys(documentFonts).map((font) => (
              <option key={font} value={font}>
                {FONT_LABELS[font] || font}
              </option>
            ))}
          </select>

          <select
            aria-label="Cỡ chữ"
            className="rich-tool"
            disabled={!editor || busy}
            value={state?.format.size ?? ''}
            onChange={(event) => setFormat({ size: event.target.value ? Number(event.target.value) : null })}
          >
            <option value="">Cỡ chữ</option>
            {[12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48, 56, 64, 72].map((size) => (
              <option key={size} value={size}>
                {size} px
              </option>
            ))}
          </select>

          {/* Text Color Picker + Quick Swatches */}
          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5">
            <input
              type="color"
              title="Chọn màu chữ tùy ý"
              aria-label="Màu chữ"
              className="rich-tool rich-color !border-0 !p-0"
              disabled={!editor || busy}
              value={state?.format.color ?? '#1e293b'}
              onChange={(event) => setFormat({ color: event.target.value })}
            />
            {QUICK_TEXT_COLORS.map((swatch) => (
              <button
                key={swatch.hex}
                type="button"
                title={`Màu chữ: ${swatch.label}`}
                aria-label={`Màu chữ ${swatch.label}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setFormat({ color: swatch.hex })}
                className="w-4 h-4 rounded-full border border-slate-300 shrink-0 hover:scale-110 transition-transform"
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
          </span>

          {/* Highlight Background Color Picker + Quick Swatches */}
          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5">
            <Highlighter size={14} className="text-slate-500" aria-hidden="true" />
            <input
              type="color"
              title="Màu tô nền chữ (Highlight)"
              aria-label="Màu tô nền chữ"
              className="rich-tool rich-color !border-0 !p-0"
              disabled={!editor || busy}
              value={state?.format.bg ?? '#fef08a'}
              onChange={(event) => setFormat({ bg: event.target.value })}
            />
            {QUICK_HIGHLIGHT_COLORS.map((swatch) => (
              <button
                key={swatch.hex}
                type="button"
                title={`Tô nền: ${swatch.label}`}
                aria-label={`Tô nền ${swatch.label}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setFormat({ bg: swatch.hex })}
                className="w-4 h-4 rounded border border-slate-300 shrink-0 hover:scale-110 transition-transform"
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
            <button
              type="button"
              title="Bỏ tô nền chữ"
              aria-label="Bỏ tô nền chữ"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setFormat({ bg: null })}
              className="p-0.5 text-slate-500 hover:text-slate-800"
            >
              <Eraser size={13} />
            </button>
          </span>

          {iconButton('Đậm (Ctrl+B)', <Bold size={16} />, () => editor?.chain().focus().toggleBold().run(), state?.bold)}
          {iconButton('Nghiêng (Ctrl+I)', <Italic size={16} />, () => editor?.chain().focus().toggleItalic().run(), state?.italic)}
          {iconButton('Gạch chân (Ctrl+U)', <Underline size={16} />, () => editor?.chain().focus().toggleUnderline().run(), state?.underline)}
          {iconButton('Gạch ngang', <Strikethrough size={16} />, () => editor?.chain().focus().toggleStrike().run(), state?.strike)}
          {iconButton('Xóa định dạng chữ', <RemoveFormatting size={16} />, () => editor?.chain().focus().unsetAllMarks().run())}

          {iconButton('Căn trái', <AlignLeft size={16} />, () => editor?.chain().focus().setTextAlign('left').run(), state?.alignLeft)}
          {iconButton('Căn giữa', <AlignCenter size={16} />, () => editor?.chain().focus().setTextAlign('center').run(), state?.alignCenter)}
          {iconButton('Căn phải', <AlignRight size={16} />, () => editor?.chain().focus().setTextAlign('right').run(), state?.alignRight)}
          {iconButton('Căn đều hai bên', <AlignJustify size={16} />, () => editor?.chain().focus().setTextAlign('justify').run(), state?.alignJustify)}

          {iconButton('Danh sách dấu chấm', <List size={16} />, () => editor?.chain().focus().toggleBulletList().run(), state?.bulletList)}
          {iconButton('Danh sách đánh số', <ListOrdered size={16} />, () => editor?.chain().focus().toggleOrderedList().run(), state?.orderedList)}
          {iconButton('Trích dẫn', <Quote size={16} />, () => editor?.chain().focus().toggleBlockquote().run(), state?.quote)}
          {iconButton('Đường kẻ ngang phân đoạn', <Minus size={16} />, () => editor?.chain().focus().setHorizontalRule().run())}
          {iconButton('Chèn liên kết', <Link2 size={16} />, editLink)}
          {iconButton('Hoàn tác (Ctrl+Z)', <Undo2 size={16} />, () => editor?.chain().focus().undo().run())}
          {iconButton('Làm lại (Ctrl+Y)', <Redo2 size={16} />, () => editor?.chain().focus().redo().run())}
          {iconButton('Chèn ảnh từ máy (hoặc dán / kéo thả)', <ImagePlus size={16} />, () => filePicker.current?.click())}
          {iconButton('Tải video từ máy (MP4, WebM, MOV)', <Film size={16} />, () => videoPicker.current?.click())}
          {iconButton(
            'Chèn link video (YouTube, Vimeo, MP4)',
            <Video size={16} />,
            () => setShowVideoUrlPanel((prev) => !prev),
            showVideoUrlPanel
          )}
          <input
            ref={filePicker}
            type="file"
            aria-label="Chọn ảnh trong nội dung"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) void insertImage(file);
            }}
          />
          <input
            ref={videoPicker}
            type="file"
            aria-label="Chọn video trong nội dung"
            accept="video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.ogg,.mov,.m4v"
            hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) void insertVideoFile(file);
            }}
          />
        </div>

        {/* Inline Insert Video by URL Panel (YouTube / Vimeo / Direct MP4) */}
        {showVideoUrlPanel && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0d2e63]">
                Chèn video bằng đường dẫn (YouTube, Vimeo hoặc link MP4 trực tiếp)
              </span>
              <button
                type="button"
                onClick={() => videoPicker.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-brand-primary/30 bg-white px-2.5 py-1 text-[11px] font-bold text-brand-primary hover:bg-blue-50"
              >
                <Film size={13} />
                <span>Hoặc tải file video từ máy</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="url"
                value={videoUrlInput}
                onChange={(e) => setVideoUrlInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... hoặc https://.../video.mp4"
                className="sm:col-span-6 h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              />
              <input
                type="text"
                value={videoCaptionInput}
                onChange={(e) => setVideoCaptionInput(e.target.value)}
                placeholder="Chú thích video (tùy chọn)..."
                className="sm:col-span-4 h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              />
              <div className="sm:col-span-2 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!videoUrlInput.trim()) {
                      setError('Vui lòng dán đường dẫn video.');
                      return;
                    }
                    insertVideoNode(videoUrlInput, null, videoCaptionInput);
                    setVideoUrlInput('');
                    setVideoCaptionInput('');
                    setShowVideoUrlPanel(false);
                  }}
                  className="flex-1 h-9 rounded-lg bg-[#0d4ea6] hover:bg-[#0a3c82] text-white text-xs font-bold px-3"
                >
                  Chèn
                </button>
                <button
                  type="button"
                  onClick={() => setShowVideoUrlPanel(false)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Interactive Image Resize & Alignment Bar (appears whenever an image is clicked) */}
        {state?.image && (
          <div className="rich-image-tools rounded-xl border border-blue-200 bg-blue-50/70 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-[#0d2e63]">Căn lề ảnh:</span>
                {([
                  ['left', 'Trái'],
                  ['center', 'Giữa'],
                  ['right', 'Phải'],
                  ['float-left', 'Trái (chữ bao)'],
                  ['float-right', 'Phải (chữ bao)'],
                ] as const).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => editor?.commands.updateAttributes('image', { placement: val })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                      currentImgPlacement === val
                        ? 'bg-[#0d4ea6] text-white border-[#0d4ea6]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {iconButton('Đưa ảnh lên', <ArrowUp size={15} />, () => moveImage(-1))}
                {iconButton('Đưa ảnh xuống', <ArrowDown size={15} />, () => moveImage(1))}
                <button
                  type="button"
                  onClick={deleteSelectedImage}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold"
                >
                  <Trash2 size={14} />
                  Xóa ảnh
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0d2e63]">
                <span>Kích thước ảnh ({currentImgWidth}%):</span>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={5}
                  value={currentImgWidth}
                  onChange={(event) =>
                    editor?.commands.updateAttributes('image', { widthPercent: Number(event.target.value) })
                  }
                  className="w-36 accent-[#ff6b19]"
                />
              </label>
              <div className="flex flex-wrap items-center gap-1">
                {[25, 40, 50, 75, 100].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => editor?.commands.updateAttributes('image', { widthPercent: w })}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                      currentImgWidth === w
                        ? 'bg-[#ff6b19] text-white border-[#ff6b19]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {w}%
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="text-xs font-semibold text-slate-700">
                Chú thích dưới ảnh
                <input
                  value={state.image.caption || ''}
                  placeholder="Nhập chú thích ảnh (tùy chọn)..."
                  onChange={(event) => editor?.commands.updateAttributes('image', { caption: event.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Mô tả SEO (Alt text)
                <input
                  value={state.image.alt || ''}
                  placeholder="Mô tả nội dung hình ảnh cho SEO..."
                  onChange={(event) => editor?.commands.updateAttributes('image', { alt: event.target.value })}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </label>
            </div>
          </div>
        )}

        {/* Interactive Video Resize & Alignment Bar (appears whenever a video is clicked) */}
        {state?.video && (
          <div className="rich-image-tools rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-[#0d2e63]">Căn lề video:</span>
                {([
                  ['left', 'Trái'],
                  ['center', 'Giữa'],
                  ['right', 'Phải'],
                ] as const).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => editor?.commands.updateAttributes('video', { placement: val })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                      currentVidPlacement === val
                        ? 'bg-[#0d4ea6] text-white border-[#0d4ea6]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {iconButton('Đưa video lên', <ArrowUp size={15} />, () => moveImage(-1))}
                {iconButton('Đưa video xuống', <ArrowDown size={15} />, () => moveImage(1))}
                <button
                  type="button"
                  onClick={deleteSelectedImage}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold"
                >
                  <Trash2 size={14} />
                  Xóa video
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0d2e63]">
                <span>Kích thước video ({currentVidWidth}%):</span>
                <input
                  type="range"
                  min={30}
                  max={100}
                  step={5}
                  value={currentVidWidth}
                  onChange={(event) =>
                    editor?.commands.updateAttributes('video', { widthPercent: Number(event.target.value) })
                  }
                  className="w-36 accent-[#ff6b19]"
                />
              </label>
              <div className="flex flex-wrap items-center gap-1">
                {[50, 75, 85, 100].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => editor?.commands.updateAttributes('video', { widthPercent: w })}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                      currentVidWidth === w
                        ? 'bg-[#ff6b19] text-white border-[#ff6b19]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {w}%
                  </button>
                ))}
              </div>
            </div>

            <label className="block text-xs font-semibold text-slate-700">
              Chú thích dưới video
              <input
                value={state.video.caption || ''}
                placeholder="Nhập chú thích video (tùy chọn)..."
                onChange={(event) => editor?.commands.updateAttributes('video', { caption: event.target.value })}
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
              />
            </label>
          </div>
        )}

        {busy && (
          <p role="status" className="rich-editor-status">
            {busyLabel}
          </p>
        )}
        {error && (
          <p role="alert" className="rich-editor-error">
            {error}
          </p>
        )}
        <EditorContent className="rich-editor-workspace" editor={editor} />
        {documentLayout && (
          <p className="rich-editor-word-count">
            {state?.wordCount ?? 0} từ · Mẹo: Bấm icon ảnh / video trên thanh công cụ để tải tệp hoặc chèn link YouTube/MP4; nhấp vào ảnh hoặc video để căn lề &amp; đổi kích thước.
          </p>
        )}
      </div>

      {mode !== 'edit' && (
        <div className="rich-preview">
          <div className={mode === 'mobile' ? 'rich-preview-mobile' : 'rich-preview-desktop !max-w-none !w-full !bg-white !border-0'}>
            <RichDocument value={value} className="solar-word-fullwidth" />
          </div>
        </div>
      )}
    </section>
  );
}
