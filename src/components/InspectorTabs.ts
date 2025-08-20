// src/components/InspectorTabs.ts
import { PreviewMode } from "../types/documentTypes";

export class InspectorTabs {
  private container: HTMLElement;
  private currentMode: PreviewMode = 'preview';
  private changeCallback: (mode: PreviewMode) => void;
  
  constructor(containerId: string, onChange: (mode: PreviewMode) => void) {
    this.container = document.getElementById(containerId)!;
    this.changeCallback = onChange;
    this.render();
  }
  
  setMode(mode: PreviewMode) {
    this.currentMode = mode;
    this.render();
  }
  
  private render() {
    this.container.innerHTML = `
      <div class="tab ${this.currentMode === 'preview' ? 'active' : ''}" data-mode="preview">
        文档预览
      </div>
      <div class="tab ${this.currentMode === 'explorer' ? 'active' : ''}" data-mode="explorer">
        内部结构
      </div>
    `;
    
    this.container.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const mode = tab.getAttribute('data-mode') as PreviewMode;
        this.setMode(mode);
        this.changeCallback(mode);
      });
    });
  }
}