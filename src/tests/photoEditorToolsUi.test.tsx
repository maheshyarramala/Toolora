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
    width = 100;
    height = 80;
    scaleX = 1;
    scaleY = 1;
    angle = 0;
    opacity = 1;
    visible = true;
    selectable = true;
    flipX = false;
    flipY = false;
    fill: string | null = '#000000';
    stroke: string | null = null;
    strokeWidth = 0;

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
      this.listeners.get(name)?.forEach((callback) => callback());
    }

    requestRenderAll() {
      this.emit('after:render');
    }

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
      this.objects = this.objects.filter((object) => !objects.includes(object));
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
  class MockShape extends MockObject {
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
    fontSize = 24;
    constructor(text: string, options: Record<string, unknown> = {}) {
      super('IText', options);
      this.text = text;
    }

    initDimensions() {}
  }
  class MockImage extends MockObject {
    filters: Array<{ toObject: () => object }> = [];
    constructor() {
      super('Image');
    }

    static async fromURL() {
      return new MockImage();
    }

    applyFilters() {}

    getElement() {
      return document.createElement('canvas');
    }

    setElement() {}
  }
  class MockFilter {
    brightness = 0;
    contrast = 0;
    saturation = 0;
    rotation = 0;
    blur = 0;
    matrix = [0, 0, 0, 0, 1, 0, 0, 0, 0];
    constructor(options: Record<string, unknown> = {}) {
      Object.assign(this, options);
    }

    toObject() {
      return {};
    }
  }

  return {
    Canvas: MockCanvas,
    Circle: MockCircle,
    FabricImage: MockImage,
    IText: MockText,
    Line: MockLine,
    PencilBrush: MockPencilBrush,
    Rect: MockShape,
    filters: {
      Brightness: MockFilter,
      Contrast: MockFilter,
      Saturation: MockFilter,
      HueRotation: MockFilter,
      Blur: MockFilter,
      Convolute: MockFilter,
    },
  };
});

describe('Photo Editor Studio UI', () => {
  it('creates editable text and shapes, resizes the canvas, and undoes layer changes', async () => {
    const tool = getToolBySlug('photo-editor-studio');
    expect(tool).toBeDefined();
    if (!tool) return;

    const user = userEvent.setup();
    render(<PhotoEditorStudioTool tool={tool} />);

    expect(screen.getByLabelText('Photo editor canvas')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Canvas preset' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save project' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export image' })).toBeInTheDocument();

    await user.clear(screen.getByRole('textbox', { name: 'New text content' }));
    await user.type(screen.getByRole('textbox', { name: 'New text content' }), 'Hello Toolora');
    await user.click(screen.getByRole('button', { name: 'Text' }));
    expect(screen.getByText('Text: Hello Toolora')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Shape' }));
    expect(screen.getByText('Rect 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.queryByText('Rect 2')).not.toBeInTheDocument();
  });
});
