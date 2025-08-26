// src/services/eventService.ts

// 自定义事件类型
export const FILE_SELECTED_EVENT = 'file-selected';
// export const MODE_CHANGED_EVENT = 'mode-changed';

// 事件总线实现
export class EventService {
  private listeners: Map<string, Function[]> = new Map();
  
  // 添加事件监听器
  on(eventName: string, callback: Function) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, []);
    }
    this.listeners.get(eventName)!.push(callback);
  }
  
  // 触发事件
  emit(eventName: string, data?: any) {
    const callbacks = this.listeners.get(eventName);
    if (callbacks) {
      callbacks.forEach(callback => callback(data));
    }
  }
  
  // 移除事件监听器
  off(eventName: string, callback: Function) {
    const callbacks = this.listeners.get(eventName);
    if (callbacks) {
      this.listeners.set(eventName, callbacks.filter(cb => cb !== callback));
    }
  }
}