import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import PhotoEditorStudioTool from '../tools/image/PhotoEditorStudioTool';
import { getToolBySlug } from '../registry/toolRegistry';

vi.mock('fabric', () => {
  class MockObject {
    type: string;
    left = 0;
    top = 0;
    width = 200;
    height = 160;
    scaleX = 1;
    scaleY = 1;
    angle = 0;
    skewX = 0;
    skewY = 0;
    opacity = 1;
    visible = true;
    selectable = true;
    flipX = false;
    flipY = false;
    fill: string | null = '#3b82f6';
    stroke: string | null = null;
    strokeWidth = 0;
    globalCompositeOperation = 'source-over';
    shadow: unknown = null;

    constructor(type: string, options: Record<string, unknown> = {}) {
      this.type = type;
      this.set(options);
    }

    set(key: string | Record<string, unknown>, value?: unknown) {
      if (typeof key === 'string') Object.assign(this, { [key]: value });
      else Object.assign(this, key);
      return this;
    }

    get(key: string) {
      return (this as unknown as Record<string, unknown>)[key];
    }

    setCoords() {}
  }

  class MockGroup extends MockObject {
    private children: MockObject[];
    constructor(objects: MockObject[] = []) {
      super('Group');
      this.children = [...objects];
    }

    getObjects() {
      return this.children;
    }

    removeAll() {
      const out = [...this.children];
      this.children = [];
      return out;
    }
  }

  class MockShadow {
    options: Record<string, unknown>;
    constructor(options: Record<string, unknown>) {
      this.options = options;
    }
  }

  class MockCanvas {
    width: number;
    height: number;
    backgroundColor: string;
    freeDrawingBrush: unknown;
    isDrawingMode = false;
    private objects: MockObject[] = [];
    private active: MockObject | null = null;
    private listeners = new Map<string, Array<() => void>>();

    constructor(_element: HTMLCanvasElement, options: Record<string, unknown>) {
      this.width = Number(options.width);
      this.height = Number(options.height);
      this.backgroundColor = String(options.backgroundColor);
    }

    on(name: string, callback: () => void) {
      this.listeners.set(name, [...(this.listeners.get(name) ?? []), callback]);
    }

    off() {
      this.listeners.clear();
    }

    private emit(name: string) {
      this.listeners.get(name)?.forEach((cb) => cb());
    }

    requestRenderAll() {}

    getObjects() {
      return this.objects;
    }

    getActiveObject() {
      return this.active ?? undefined;
    }

    add(object: MockObject) {
      this.objects.push(object);
      this.emit('object:added');
    }

    remove(...objects: MockObject[]) {
      this.objects = this.objects.filter((o) => !objects.includes(o));
      if (this.active && objects.includes(this.active)) {
        this.active = null;
      }
      this.emit('object:removed');
    }

    setActiveObject(object: MockObject) {
      this.active = object;
      this.emit('selection:created');
    }

    discardActiveObject() {
      this.active = null;
      this.emit('selection:cleared');
    }

    moveObjectTo(object: MockObject, index: number) {
      this.objects = this.objects.filter((item) => item !== object);
      this.objects.splice(index, 0, object);
      return true;
    }

    setDimensions(size: { width: number; height: number }) {
      this.width = size.width;
      this.height = size.height;
    }

    toJSON() {
      return { objects: this.objects.map((object) => ({ type: object.type })) };
    }

    toSVG() {
      return '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080"><rect width="200" height="160"/></svg>';
    }

    async loadFromJSON() {
      this.objects = [];
      return this;
    }

    toCanvasElement() {
      return document.createElement('canvas');
    }

    async dispose() {
      return true;
    }
  }

  class MockPencilBrush {
    color = '';
    width = 0;
    constructor(_canvas: MockCanvas) {}
  }

  class MockRect extends MockObject {
    constructor(options: Record<string, unknown> = {}) {
      super('Rect', options);
    }
  }

  class MockCircle extends MockObject {
    constructor(options: Record<string, unknown> = {}) {
      super('Circle', options);
    }
  }

  class MockLine extends MockObject {
    constructor(_points: number[], options: Record<string, unknown> = {}) {
      super('Line', options);
    }
  }

  class MockText extends MockObject {
    text: string;
    fontSize = 32;
    constructor(text: string, options: Record<string, unknown> = {}) {
      super('IText', options);
      this.text = text;
    }

    initDimensions() {}
  }

  class MockImage extends MockObject {
    constructor() {
      super('Image');
    }

    static async fromURL() {
      return new MockImage();
    }

    getElement() {
      return document.createElement('canvas');
    }

    setElement() {}
  }

  return {
    Canvas: MockCanvas,
    Circle: MockCircle,
    FabricImage: MockImage,
    Group: MockGroup,
    IText: MockText,
    Line: MockLine,
    PencilBrush: MockPencilBrush,
    Rect: MockRect,
    Shadow: MockShadow,
  };
});

describe('Photo Editor Studio Pro UI Upgrade', () => {
  it('supports adjustment layers, blend modes, layer renaming, grouping, and confirm-on-delete', async () => {
    const tool = getToolBySlug('photo-editor-studio');
    expect(tool).toBeDefined();
    if (!tool) return;

    const user = userEvent.setup();
    render(<PhotoEditorStudioTool tool={tool} />);

    // Add two shapes and group them
    await user.click(screen.getByRole('button', { name: 'Shape' }));
    await user.click(screen.getByRole('button', { name: 'Shape' }));
    expect(screen.getByText('Rect 1')).toBeInTheDocument();
    expect(screen.getByText('Rect 2')).toBeInTheDocument();

    // Change blend mode to Soft Light
    const blendSelect = screen.getByRole('combobox', { name: 'Layer blend mode' });
    await user.selectOptions(blendSelect, 'soft-light');
    expect((blendSelect as HTMLSelectElement).value).toBe('soft-light');

    // Multi-select both shapes and group them
    await user.click(screen.getByLabelText('Select Rect 1 for grouping'));
    await user.click(screen.getByLabelText('Select Rect 2 for grouping'));
    await user.click(screen.getByRole('button', { name: 'Group' }));
    expect(screen.getByText('Group 1')).toBeInTheDocument();

    // Add a non-destructive Adjustment Layer and verify Adjustments tab opens with numeric inputs
    await user.click(screen.getByRole('tab', { name: 'Layers' }));
    await user.click(screen.getByRole('button', { name: 'Adjustment' }));
    expect(screen.getByLabelText('Exposure value')).toBeInTheDocument();
    expect(screen.getByLabelText('Vibrance value')).toBeInTheDocument();
    expect(screen.getByLabelText('Clarity value')).toBeInTheDocument();
    expect(screen.getByLabelText('Noise Reduction value')).toBeInTheDocument();

    // Switch back to Layers and test confirm-on-delete
    await user.click(screen.getByRole('tab', { name: 'Layers' }));
    await user.click(screen.getByRole('button', { name: 'Delete Group 1' }));
    expect(screen.getByText('Delete layer?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(screen.queryByText('Group 1')).not.toBeInTheDocument();
  });

  it('opens the dedicated Export dialog with presets and switches cleanly to the Batch Editor tab', async () => {
    const tool = getToolBySlug('photo-editor-studio');
    expect(tool).toBeDefined();
    if (!tool) return;

    const user = userEvent.setup();
    render(<PhotoEditorStudioTool tool={tool} />);

    // Add a vector shape so vector SVG export is honestly eligible
    await user.click(screen.getByRole('button', { name: 'Shape' }));
    await user.click(screen.getByRole('button', { name: 'Export image' }));

    expect(screen.getByRole('dialog', { name: 'Export image panel' })).toBeInTheDocument();
    const presetSelect = screen.getByRole('combobox', { name: 'Export preset' });
    await user.selectOptions(presetSelect, 'youtube-thumbnail');
    expect((screen.getByLabelText('Export width') as HTMLInputElement).value).toBe('1280');
    expect((screen.getByLabelText('Export height') as HTMLInputElement).value).toBe('720');
    expect(screen.getByText('Vector-only ready')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close export panel' }));

    // Switch to Crop tab and apply a 16:9 crop
    await user.click(screen.getByRole('tab', { name: 'Crop' }));
    await user.click(screen.getByRole('button', { name: '16:9' }));
    await user.click(screen.getByRole('button', { name: 'Apply crop' }));
    expect(screen.getByText(/Canvas: 1080 × 608 px/)).toBeInTheDocument();

    // Switch to Batch Editor workspace
    await user.click(screen.getByRole('tab', { name: 'Batch Editor' }));
    expect(screen.getByText(/Drop multiple images here for local batch editing/i)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Batch aspect crop' })).toBeInTheDocument();
    expect(screen.getByLabelText('Batch rename pattern')).toBeInTheDocument();
  });
});
